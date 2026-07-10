import { spawn, ChildProcess } from "node:child_process";
import { EventEmitter } from "node:events";
import { randomUUID } from "node:crypto";
import { getConfig } from "./config";
import { db } from "./db";

export type JobKind = "yt-dlp" | "sldl";
export type JobStatus = "running" | "completed" | "failed" | "cancelled";

export interface JobInput {
  kind: JobKind;
  label: string;
  cmd: string;
  args: string[];
  cwd?: string;
  env?: Record<string, string>;
  outputDir: string;
}

export interface Job {
  id: string;
  kind: JobKind;
  label: string;
  cmd: string;
  args: string[];
  outputDir: string;
  status: JobStatus;
  exitCode: number | null;
  startedAt: number;
  endedAt: number | null;
}

interface JobRow {
  id: string;
  kind: JobKind;
  label: string;
  cmd: string;
  args_json: string;
  output_dir: string;
  status: JobStatus;
  exit_code: number | null;
  started_at: number;
  ended_at: number | null;
}

interface LogRow {
  ts: number;
  stream: string;
  line: string;
}

function rowToJob(r: JobRow): Job {
  return {
    id: r.id,
    kind: r.kind,
    label: r.label,
    cmd: r.cmd,
    args: JSON.parse(r.args_json),
    outputDir: r.output_dir,
    status: r.status,
    exitCode: r.exit_code,
    startedAt: r.started_at,
    endedAt: r.ended_at,
  };
}

const insertJob = db.prepare(`
  INSERT INTO jobs (id, kind, label, cmd, args_json, output_dir, status, exit_code, started_at, ended_at)
  VALUES (@id, @kind, @label, @cmd, @args_json, @output_dir, @status, @exit_code, @started_at, @ended_at)
`);
const updateJobStatus = db.prepare(`
  UPDATE jobs SET status = ?, exit_code = ?, ended_at = ? WHERE id = ?
`);
const insertLog = db.prepare(`
  INSERT INTO job_logs (job_id, ts, stream, line) VALUES (?, ?, ?, ?)
`);
const selectJob = db.prepare(`SELECT * FROM jobs WHERE id = ?`);
const selectJobs = db.prepare(`SELECT * FROM jobs ORDER BY started_at DESC LIMIT 200`);
const selectJobLogs = db.prepare(`
  SELECT ts, stream, line FROM job_logs WHERE job_id = ? ORDER BY id ASC
`);
const deleteJob = db.prepare(`DELETE FROM jobs WHERE id = ?`);
const markRunningStale = db.prepare(`
  UPDATE jobs SET status = 'failed', ended_at = ?, exit_code = -1
  WHERE status = 'running'
`);

markRunningStale.run(Date.now());

class JobManager extends EventEmitter {
  private procs = new Map<string, ChildProcess>();

  list(): Job[] {
    return (selectJobs.all() as JobRow[]).map(rowToJob);
  }

  get(id: string): Job | undefined {
    const row = selectJob.get(id) as JobRow | undefined;
    return row ? rowToJob(row) : undefined;
  }

  logs(id: string): { ts: number; stream: string; line: string }[] {
    return selectJobLogs.all(id) as LogRow[];
  }

  remove(id: string): boolean {
    if (this.procs.has(id)) this.cancel(id);
    const result = deleteJob.run(id);
    return result.changes > 0;
  }

  cancel(id: string): boolean {
    const proc = this.procs.get(id);
    if (!proc) return false;
    proc.kill("SIGTERM");
    setTimeout(() => {
      if (this.procs.has(id)) proc.kill("SIGKILL");
    }, 3000);
    return true;
  }

  start(input: JobInput): Job {
    const id = randomUUID();
    const startedAt = Date.now();
    insertJob.run({
      id,
      kind: input.kind,
      label: input.label,
      cmd: input.cmd,
      args_json: JSON.stringify(input.args),
      output_dir: input.outputDir,
      status: "running",
      exit_code: null,
      started_at: startedAt,
      ended_at: null,
    });

    const job: Job = {
      id,
      kind: input.kind,
      label: input.label,
      cmd: input.cmd,
      args: input.args,
      outputDir: input.outputDir,
      status: "running",
      exitCode: null,
      startedAt,
      endedAt: null,
    };

    const proc = spawn(input.cmd, input.args, {
      cwd: input.cwd ?? input.outputDir,
      env: { ...process.env, ...(input.env ?? {}) },
      stdio: ["ignore", "pipe", "pipe"],
    });
    this.procs.set(id, proc);

    const onChunk = (stream: "stdout" | "stderr") => (buf: Buffer) => {
      const text = buf.toString("utf8");
      for (const rawLine of text.split(/\r?\n|\r/)) {
        if (rawLine === "") continue;
        const ts = Date.now();
        insertLog.run(id, ts, stream, rawLine);
        this.emit(`log:${id}`, { ts, stream, line: rawLine });
      }
    };

    proc.stdout?.on("data", onChunk("stdout"));
    proc.stderr?.on("data", onChunk("stderr"));

    proc.on("error", (err) => {
      const ts = Date.now();
      insertLog.run(id, ts, "error", err.message);
      this.emit(`log:${id}`, { ts, stream: "error", line: err.message });
    });

    proc.on("close", (code, signal) => {
      const endedAt = Date.now();
      let status: JobStatus;
      if (signal === "SIGTERM" || signal === "SIGKILL") status = "cancelled";
      else if (code === 0) status = "completed";
      else status = "failed";
      updateJobStatus.run(status, code, endedAt, id);
      this.procs.delete(id);
      this.emit(`status:${id}`, status);
      this.emit(`done:${id}`);
    });

    return job;
  }
}

declare global {
  // eslint-disable-next-line no-var
  var __scdlJobs: JobManager | undefined;
}

export const jobs: JobManager =
  globalThis.__scdlJobs ?? (globalThis.__scdlJobs = new JobManager());

export async function buildYtDlpJob(opts: {
  url: string;
  format: "mp3" | "m4a" | "opus" | "flac" | "best";
  quality: string;
}): Promise<JobInput> {
  const cfg = await getConfig();
  const args: string[] = [opts.url];
  if (opts.format === "best") {
    args.push("-f", "bestaudio/best");
  } else {
    args.push("-x", "--audio-format", opts.format);
    if (opts.quality) args.push("--audio-quality", opts.quality);
  }
  args.push(
    "--ffmpeg-location",
    cfg.ffmpegPath,
    "--no-playlist-reverse",
    "--embed-metadata",
    "--embed-thumbnail",
    "--newline",
    "-o",
    "%(title).200B [%(id)s].%(ext)s",
    "-P",
    cfg.downloadDir
  );
  if (cfg.cookiesFromBrowser) {
    args.push("--cookies-from-browser", cfg.cookiesFromBrowser);
  } else if (cfg.cookiesFile) {
    args.push("--cookies", cfg.cookiesFile);
  }
  if (cfg.soundcloudOAuthToken && /soundcloud\.com/i.test(opts.url)) {
    const token = cfg.soundcloudOAuthToken.replace(/^OAuth\s+/i, "").trim();
    args.push("--add-header", `Authorization:OAuth ${token}`);
  }
  return {
    kind: "yt-dlp",
    label: `yt-dlp · ${opts.url}`,
    cmd: cfg.ytDlpPath,
    args,
    outputDir: cfg.downloadDir,
  };
}

export async function buildSldlJob(opts: {
  input: string;
  extra?: string[];
}): Promise<JobInput> {
  const cfg = await getConfig();
  const args: string[] = [opts.input, "-p", cfg.downloadDir];
  if (cfg.sldlConfig) args.push("-c", cfg.sldlConfig);
  if (cfg.soulseekUser) args.push("--user", cfg.soulseekUser);
  if (cfg.soulseekPass) args.push("--pass", cfg.soulseekPass);
  if (cfg.spotifyId) args.push("--spotify-id", cfg.spotifyId);
  if (cfg.spotifySecret) args.push("--spotify-secret", cfg.spotifySecret);
  if (cfg.spotifyToken) args.push("--spotify-token", cfg.spotifyToken);
  if (cfg.youtubeKey) args.push("--youtube-key", cfg.youtubeKey);
  if (opts.extra?.length) args.push(...opts.extra);
  return {
    kind: "sldl",
    label: `sldl · ${opts.input}`,
    cmd: cfg.sldlPath,
    args,
    outputDir: cfg.downloadDir,
  };
}
