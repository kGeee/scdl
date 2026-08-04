import { NextResponse } from "next/server";
import { promises as fs } from "node:fs";
import { spawn } from "node:child_process";
import { getConfig } from "@/lib/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function probe(cmd: string, args: string[], timeoutMs = 10000): Promise<{ ok: boolean; version?: string; error?: string }> {
  return new Promise((resolve) => {
    let out = "";
    let err = "";
    let done = false;
    const finish = (res: { ok: boolean; version?: string; error?: string }) => {
      if (done) return;
      done = true;
      resolve(res);
    };
    try {
      const proc = spawn(cmd, args, { stdio: ["ignore", "pipe", "pipe"] });
      proc.stdout.on("data", (d) => (out += d.toString()));
      proc.stderr.on("data", (d) => (err += d.toString()));
      proc.on("error", (e) => finish({ ok: false, error: e.message }));
      proc.on("close", (code) => {
        const text = (out + err).trim().split(/\r?\n/)[0] ?? "";
        if (code === 0) finish({ ok: true, version: text });
        else finish({ ok: false, error: text || `exit ${code}` });
      });
      setTimeout(() => {
        if (!done) {
          proc.kill("SIGKILL");
          finish({ ok: false, error: "timeout" });
        }
      }, timeoutMs);
    } catch (e) {
      finish({ ok: false, error: e instanceof Error ? e.message : String(e) });
    }
  });
}

export async function GET() {
  const cfg = await getConfig();
  const [ytDlp, ffmpeg, sldl, dirOk] = await Promise.all([
    probe(cfg.ytDlpPath, ["--version"]),
    probe(cfg.ffmpegPath, ["-version"]),
    probe(cfg.sldlPath, ["--help"]),
    fs
      .stat(cfg.downloadDir)
      .then((s) => ({ ok: s.isDirectory() }))
      .catch(() => ({ ok: false })),
  ]);
  return NextResponse.json({
    ytDlp: { ...ytDlp, path: cfg.ytDlpPath },
    ffmpeg: { ...ffmpeg, path: cfg.ffmpegPath },
    sldl: { ...sldl, path: cfg.sldlPath },
    downloadDir: { ...dirOk, path: cfg.downloadDir },
  });
}
