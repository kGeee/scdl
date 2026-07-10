"use client";

import { useEffect, useRef, useState } from "react";
import type { JobDTO, JobStatus, LogEntry } from "@/lib/types";

const STATUS_COLOR: Record<JobStatus, string> = {
  running: "bg-amber-400/20 text-amber-300 border-amber-700",
  completed: "bg-emerald-500/15 text-emerald-300 border-emerald-700",
  failed: "bg-red-500/15 text-red-300 border-red-800",
  cancelled: "bg-neutral-500/15 text-neutral-300 border-neutral-700",
};

function formatTime(ms: number) {
  return new Date(ms).toLocaleTimeString();
}

function formatDuration(start: number, end: number | null) {
  const dur = (end ?? Date.now()) - start;
  const s = Math.round(dur / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}m${r.toString().padStart(2, "0")}s`;
}

interface Props {
  initial: JobDTO;
  onChange: () => void;
}

export default function JobItem({ initial, onChange }: Props) {
  const [job, setJob] = useState<JobDTO>(initial);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [open, setOpen] = useState(initial.status === "running");
  const [tick, setTick] = useState(0);
  const logRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setJob(initial);
  }, [initial]);

  useEffect(() => {
    if (job.status !== "running") return;
    const t = setInterval(() => setTick((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, [job.status]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const ctrl = new AbortController();

    async function load() {
      const res = await fetch(`/api/jobs/${initial.id}`, { signal: ctrl.signal });
      if (!res.ok || cancelled) return;
      const data = await res.json();
      setJob(data.job);
      setLogs(data.logs);
    }

    let es: EventSource | null = null;
    if (initial.status === "running") {
      es = new EventSource(`/api/jobs/${initial.id}/stream`);
      es.addEventListener("snapshot", (e) => {
        const data = JSON.parse((e as MessageEvent).data);
        setJob(data.job);
        setLogs(data.logs);
      });
      es.addEventListener("log", (e) => {
        const entry = JSON.parse((e as MessageEvent).data) as LogEntry;
        setLogs((prev) => [...prev, entry]);
      });
      es.addEventListener("status", (e) => {
        const { status } = JSON.parse((e as MessageEvent).data);
        setJob((j) => ({ ...j, status }));
      });
      es.addEventListener("done", () => {
        es?.close();
        load().then(onChange);
      });
      es.onerror = () => {
        es?.close();
      };
    } else {
      load();
    }

    return () => {
      cancelled = true;
      ctrl.abort();
      es?.close();
    };
  }, [initial.id, initial.status, open, onChange]);

  useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [logs.length, open]);

  async function cancel() {
    await fetch(`/api/jobs/${job.id}`, { method: "DELETE" });
    onChange();
  }
  async function purge() {
    await fetch(`/api/jobs/${job.id}?purge=1`, { method: "DELETE" });
    onChange();
  }

  void tick;

  return (
    <div className="rounded-lg border border-neutral-800 bg-neutral-900/40 overflow-hidden">
      <div className="flex items-center gap-3 px-4 py-3">
        <span
          className={`text-[10px] uppercase tracking-wider font-semibold px-2 py-0.5 rounded border ${STATUS_COLOR[job.status]}`}
        >
          {job.status}
        </span>
        <span className="text-xs text-neutral-500 font-mono">{job.kind}</span>
        <span className="text-sm truncate flex-1" title={job.label}>
          {job.label.replace(/^(yt-dlp|sldl) · /, "")}
        </span>
        <span className="text-xs text-neutral-500 tabular-nums">
          {formatDuration(job.startedAt, job.endedAt)}
        </span>
        <button
          onClick={() => setOpen((o) => !o)}
          className="text-xs px-2 py-1 rounded border border-neutral-800 hover:bg-neutral-800"
        >
          {open ? "Hide" : "Logs"}
        </button>
        {job.status === "running" ? (
          <button
            onClick={cancel}
            className="text-xs px-2 py-1 rounded border border-red-900 text-red-300 hover:bg-red-950"
          >
            Cancel
          </button>
        ) : (
          <button
            onClick={purge}
            className="text-xs px-2 py-1 rounded border border-neutral-800 text-neutral-500 hover:text-neutral-200 hover:bg-neutral-800"
          >
            Remove
          </button>
        )}
      </div>
      {open && (
        <div className="border-t border-neutral-800 bg-black">
          <div className="px-4 py-2 text-[11px] text-neutral-500 font-mono">
            <span>started {formatTime(job.startedAt)}</span>
            {job.endedAt && (
              <span> · ended {formatTime(job.endedAt)}</span>
            )}
            {job.exitCode != null && <span> · exit {job.exitCode}</span>}
            <span> · {job.outputDir}</span>
          </div>
          <div
            ref={logRef}
            className="max-h-72 overflow-y-auto px-4 pb-3 font-mono text-[11px] leading-relaxed"
          >
            {logs.length === 0 ? (
              <div className="text-neutral-600">No output yet…</div>
            ) : (
              logs.map((l, i) => (
                <div
                  key={i}
                  className={
                    l.stream === "stderr"
                      ? "text-rose-300"
                      : l.stream === "error"
                      ? "text-red-400"
                      : "text-neutral-300"
                  }
                >
                  {l.line}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
