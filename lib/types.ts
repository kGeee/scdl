export type JobKind = "yt-dlp" | "sldl";
export type JobStatus = "running" | "completed" | "failed" | "cancelled";

export interface JobDTO {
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

export interface LogEntry {
  ts: number;
  stream: string;
  line: string;
}
