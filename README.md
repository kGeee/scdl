# scdl

A self-hosted web front end for downloading music. Wraps two backends behind a
single job queue with live log streaming:

- **[sldl](https://github.com/fiso64/sockseek)** (slsk-batchdl v2.x) — Soulseek
  downloads, including whole Spotify/YouTube playlists resolved to Soulseek
  searches.
- **[yt-dlp](https://github.com/yt-dlp/yt-dlp)** — direct downloads from
  SoundCloud, YouTube, Bandcamp, etc., with ffmpeg post-processing and
  metadata/thumbnail embedding.

Built with Next.js 16, React 19, and SQLite (better-sqlite3). Jobs survive
restarts; logs are stored per-job and streamed to the browser over SSE.

## Deploying on a server (Docker Compose)

Everything — the app, `sldl`, `yt-dlp`, and `ffmpeg` — is baked into one image.

```bash
git clone https://github.com/kGeee/scdl.git
cd scdl
docker compose up -d --build
```

Then open `http://<server>:3030`.

Two host directories are created next to the compose file:

| Path | Mounted at | Contents |
|---|---|---|
| `./data` | `/data` | `config.json` (settings), `scdl.db` (job history), optional `sldl.conf` |
| `./downloads` | `/downloads` | finished downloads |

Point `./downloads` at your music library location by editing the volume in
`docker-compose.yml`.

### Configuration

First-run defaults work out of the box. Set credentials either in the
**Settings** page of the UI (persisted to `/data/config.json`), or by dropping
an `sldl.conf` into `./data/` — it's picked up automatically. Example:

```ini
username = your-soulseek-user
password = your-soulseek-pass
pref-format = flac
fast-search = true
```

Do **not** commit `sldl.conf` or `config.json` — they contain credentials.

Environment variable overrides (all optional, defaults shown are the
in-container values):

| Variable | Default | Purpose |
|---|---|---|
| `SCDL_DATA_DIR` | `/data` (bare: `~/.scdl`) | config + job DB location |
| `SCDL_DOWNLOAD_DIR` | `/downloads` | where downloads land |
| `SCDL_SLDL_PATH` | `sldl` | sldl binary |
| `SCDL_YTDLP_PATH` | `yt-dlp` | yt-dlp binary |
| `SCDL_FFMPEG_PATH` | `ffmpeg` | ffmpeg binary |
| `SCDL_SLDL_CONFIG` | `$SCDL_DATA_DIR/sldl.conf` if present | sldl config file |
| `PORT` | `3030` | HTTP port |

### Reverse proxy note

The job log stream (`/api/jobs/[id]/stream`) is Server-Sent Events — disable
response buffering in your proxy or logs won't appear live. Caddy example:

```caddy
scdl.example.com {
    reverse_proxy localhost:3030 {
        flush_interval -1
    }
}
```

For nginx: `proxy_buffering off;` on that location.

### Updating

```bash
git pull
docker compose up -d --build
```

The sldl version is pinned in the `Dockerfile` (`SLDL_VERSION=v2.6.0`). The
project renamed itself to "sockseek" at v3.0 with a different CLI — don't bump
past 2.x without updating the argument building in `lib/jobs.ts`.

## Local development (macOS)

```bash
pnpm install
pnpm dev
```

Local settings live in `~/.scdl/config.json`; paths to the `sldl`/`yt-dlp`/
`ffmpeg` binaries are configurable in the Settings UI. The repo's `Caddyfile`
serves the dev instance at `https://scdl.dev` (add `127.0.0.1 scdl.dev` to
`/etc/hosts` and generate certs with `mkcert scdl.dev`).

## Architecture

- `app/api/jobs` — create/list jobs; `POST` with `{kind: "yt-dlp" | "sldl", ...}`
- `app/api/jobs/[id]` — job detail + logs, `DELETE` cancels/removes
- `app/api/jobs/[id]/stream` — SSE live log stream
- `app/api/config` — read/write settings
- `lib/jobs.ts` — process spawning, job state machine, arg building
- `lib/db.ts` — SQLite schema (jobs, job_logs)
- `lib/config.ts` — env-aware config with `/data/config.json` persistence
