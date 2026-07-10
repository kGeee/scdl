"use client";

import { useEffect, useState } from "react";

interface Probe {
  ok: boolean;
  version?: string;
  error?: string;
  path: string;
}

interface Health {
  ytDlp: Probe;
  ffmpeg: Probe;
  sldl: Probe;
  downloadDir: { ok: boolean; path: string };
}

export default function HealthBar() {
  const [health, setHealth] = useState<Health | null>(null);

  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then(setHealth)
      .catch(() => setHealth(null));
  }, []);

  if (!health) return null;

  const items: { name: string; ok: boolean; detail: string }[] = [
    {
      name: "sldl",
      ok: health.sldl.ok,
      detail: health.sldl.ok ? health.sldl.path : health.sldl.error ?? "missing",
    },
    {
      name: "yt-dlp",
      ok: health.ytDlp.ok,
      detail: health.ytDlp.ok ? health.ytDlp.version ?? "" : health.ytDlp.error ?? "missing",
    },
    {
      name: "ffmpeg",
      ok: health.ffmpeg.ok,
      detail: health.ffmpeg.ok ? health.ffmpeg.version ?? "" : health.ffmpeg.error ?? "missing",
    },
    {
      name: "downloads",
      ok: health.downloadDir.ok,
      detail: health.downloadDir.path,
    },
  ];

  return (
    <div className="flex flex-wrap gap-2">
      {items.map((it) => (
        <div
          key={it.name}
          className={`text-[11px] font-mono px-2 py-1 rounded border flex items-center gap-2 ${
            it.ok
              ? "border-emerald-900 bg-emerald-950/30 text-emerald-300"
              : "border-red-900 bg-red-950/30 text-red-300"
          }`}
          title={it.detail}
        >
          <span
            className={`inline-block w-1.5 h-1.5 rounded-full ${
              it.ok ? "bg-emerald-400" : "bg-red-400"
            }`}
          />
          {it.name}
        </div>
      ))}
    </div>
  );
}
