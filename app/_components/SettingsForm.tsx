"use client";

import { useEffect, useState } from "react";

interface AppConfig {
  sldlPath: string;
  ytDlpPath: string;
  ffmpegPath: string;
  downloadDir: string;
  sldlConfig: string;
  soulseekUser: string;
  soulseekPass: string;
  spotifyId: string;
  spotifySecret: string;
  spotifyToken: string;
  youtubeKey: string;
  cookiesFromBrowser: string;
  cookiesFile: string;
  soundcloudOAuthToken: string;
}

interface FieldDef {
  key: keyof AppConfig;
  label: string;
  group: string;
  type?: string;
  hint?: string;
  options?: { value: string; label: string }[];
}

const FIELDS: FieldDef[] = [
  { key: "sldlPath", label: "sldl binary path", group: "Binaries" },
  { key: "ytDlpPath", label: "yt-dlp binary path", group: "Binaries" },
  { key: "ffmpegPath", label: "ffmpeg binary path", group: "Binaries" },
  { key: "downloadDir", label: "Download directory", group: "Output" },
  { key: "sldlConfig", label: "sldl.conf path (optional)", group: "Output" },
  {
    key: "soundcloudOAuthToken",
    label: "SoundCloud OAuth token (Go+)",
    group: "yt-dlp auth (SoundCloud Go+, YouTube Premium, etc.)",
    type: "password",
    hint:
      "Paste only the token (we'll prefix 'OAuth ' for you). Get it in Safari/Chrome DevTools → Network → any api-v2.soundcloud.com request → Headers → Authorization: 'OAuth 2-XXXXX-...'. Or DevTools → Application → Cookies → soundcloud.com → 'oauth_token' value. Sent only on soundcloud.com URLs.",
  },
  {
    key: "cookiesFromBrowser",
    label: "Cookies from browser (alternative)",
    group: "yt-dlp auth (SoundCloud Go+, YouTube Premium, etc.)",
    hint:
      "Pulls cookies live from a browser profile so logged-in features work for any site. Be logged into the site in that browser. Safari on macOS needs Full Disk Access for the terminal — Chrome/Brave/Firefox work without it.",
    options: [
      { value: "", label: "— off —" },
      { value: "safari", label: "Safari" },
      { value: "chrome", label: "Chrome" },
      { value: "brave", label: "Brave" },
      { value: "edge", label: "Edge" },
      { value: "firefox", label: "Firefox" },
      { value: "chromium", label: "Chromium" },
      { value: "opera", label: "Opera" },
      { value: "vivaldi", label: "Vivaldi" },
      { value: "whale", label: "Whale" },
    ],
  },
  {
    key: "cookiesFile",
    label: "Cookies file (Netscape format, fallback)",
    group: "yt-dlp auth (SoundCloud Go+, YouTube Premium, etc.)",
    hint: "Used only if 'Cookies from browser' is off. Export with the 'Get cookies.txt' extension.",
  },
  { key: "soulseekUser", label: "Soulseek username", group: "Soulseek" },
  { key: "soulseekPass", label: "Soulseek password", group: "Soulseek", type: "password" },
  { key: "spotifyId", label: "Spotify client ID", group: "Spotify" },
  { key: "spotifySecret", label: "Spotify client secret", group: "Spotify", type: "password" },
  { key: "spotifyToken", label: "Spotify access token", group: "Spotify", type: "password" },
  { key: "youtubeKey", label: "YouTube Data API key", group: "YouTube", type: "password" },
];

export default function SettingsForm() {
  const [cfg, setCfg] = useState<AppConfig | null>(null);
  const [path, setPath] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/config")
      .then((r) => r.json())
      .then((d) => {
        setCfg(d.config);
        setPath(d.path);
      });
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!cfg) return;
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      const res = await fetch("/api/config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cfg),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? `HTTP ${res.status}`);
      setCfg(data.config);
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  }

  if (!cfg) return <div className="text-sm text-neutral-500">Loading…</div>;

  const groups = Array.from(new Set(FIELDS.map((f) => f.group)));

  return (
    <form onSubmit={save} className="space-y-6">
      {groups.map((group) => (
        <div
          key={group}
          className="rounded-xl border border-neutral-800 bg-neutral-900/40 p-5 space-y-4"
        >
          <h2 className="text-sm uppercase tracking-wider text-neutral-500">{group}</h2>
          {FIELDS.filter((f) => f.group === group).map((f) => (
            <div key={f.key} className="flex flex-col gap-1">
              <label className="text-xs text-neutral-400">{f.label}</label>
              {f.options ? (
                <select
                  value={cfg[f.key]}
                  onChange={(e) => setCfg({ ...cfg, [f.key]: e.target.value })}
                  className="rounded-md bg-neutral-950 border border-neutral-800 px-3 py-2 text-sm font-mono focus:outline-none focus:border-neutral-600"
                >
                  {f.options.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type={f.type ?? "text"}
                  value={cfg[f.key]}
                  onChange={(e) => setCfg({ ...cfg, [f.key]: e.target.value })}
                  className="rounded-md bg-neutral-950 border border-neutral-800 px-3 py-2 text-sm font-mono focus:outline-none focus:border-neutral-600"
                  spellCheck={false}
                  autoComplete="off"
                />
              )}
              {f.hint && (
                <p className="text-[11px] text-neutral-500 leading-relaxed">{f.hint}</p>
              )}
            </div>
          ))}
        </div>
      ))}

      {error && (
        <div className="rounded-md border border-red-900 bg-red-950/40 px-3 py-2 text-xs text-red-300">
          {error}
        </div>
      )}

      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={saving}
          className="px-4 py-2 rounded-md bg-emerald-500 text-neutral-950 text-sm font-semibold hover:bg-emerald-400 disabled:opacity-40"
        >
          {saving ? "Saving…" : "Save"}
        </button>
        {saved && <span className="text-xs text-emerald-400">Saved</span>}
        <span className="ml-auto text-[11px] text-neutral-500 font-mono">{path}</span>
      </div>
    </form>
  );
}
