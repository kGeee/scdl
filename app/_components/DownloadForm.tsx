"use client";

import { useState } from "react";

type Source = "yt-dlp" | "sldl";

interface Props {
  onCreated: () => void;
}

export default function DownloadForm({ onCreated }: Props) {
  const [source, setSource] = useState<Source>("yt-dlp");
  const [input, setInput] = useState("");
  const [format, setFormat] = useState<"mp3" | "m4a" | "opus" | "flac" | "best">("mp3");
  const [quality, setQuality] = useState("0");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      const body =
        source === "yt-dlp"
          ? { kind: "yt-dlp", url: input.trim(), format, quality }
          : { kind: "sldl", input: input.trim() };
      const res = await fetch("/api/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? `HTTP ${res.status}`);
      setInput("");
      onCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSubmitting(false);
    }
  }

  const placeholder =
    source === "yt-dlp"
      ? "Paste a YouTube or SoundCloud URL…"
      : "Search query, Spotify/YouTube/Bandcamp URL, or path to CSV…";

  return (
    <form
      onSubmit={submit}
      className="rounded-xl border border-neutral-800 bg-neutral-900/60 p-5 space-y-4"
    >
      <div className="flex gap-2">
        {(["yt-dlp", "sldl"] as Source[]).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setSource(s)}
            className={`px-3 py-1.5 rounded-md text-sm font-medium transition ${
              source === s
                ? "bg-neutral-100 text-neutral-900"
                : "bg-neutral-800 text-neutral-300 hover:bg-neutral-700"
            }`}
          >
            {s === "yt-dlp" ? "yt-dlp (YouTube / SoundCloud)" : "sldl (Soulseek / Spotify)"}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-2">
        <label className="text-xs uppercase tracking-wider text-neutral-500">
          {source === "yt-dlp" ? "URL" : "Query / URL"}
        </label>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={placeholder}
          className="w-full rounded-md bg-neutral-950 border border-neutral-800 px-3 py-2 text-sm focus:outline-none focus:border-neutral-600"
          autoFocus
        />
      </div>

      {source === "yt-dlp" && (
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1">
            <label className="text-xs uppercase tracking-wider text-neutral-500">
              Format
            </label>
            <select
              value={format}
              onChange={(e) =>
                setFormat(e.target.value as "mp3" | "m4a" | "opus" | "flac" | "best")
              }
              className="rounded-md bg-neutral-950 border border-neutral-800 px-3 py-2 text-sm"
            >
              <option value="mp3">mp3</option>
              <option value="m4a">m4a</option>
              <option value="opus">opus</option>
              <option value="flac">flac</option>
              <option value="best">best (no convert)</option>
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs uppercase tracking-wider text-neutral-500">
              Quality (0=best, 9=worst)
            </label>
            <input
              value={quality}
              onChange={(e) => setQuality(e.target.value)}
              disabled={format === "best"}
              className="rounded-md bg-neutral-950 border border-neutral-800 px-3 py-2 text-sm disabled:opacity-40"
            />
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-md border border-red-900 bg-red-950/40 px-3 py-2 text-xs text-red-300">
          {error}
        </div>
      )}

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={submitting || !input.trim()}
          className="px-4 py-2 rounded-md bg-emerald-500 text-neutral-950 text-sm font-semibold hover:bg-emerald-400 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {submitting ? "Starting…" : "Start download"}
        </button>
      </div>
    </form>
  );
}
