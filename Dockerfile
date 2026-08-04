# syntax=docker/dockerfile:1

# ---------- build the Next.js app ----------
FROM node:22-bookworm-slim AS build
WORKDIR /app

# io_uring in libuv crashes under qemu emulation (cross-platform builds);
# disabling it costs nothing for this workload.
ENV UV_USE_IO_URING=0

RUN corepack enable pnpm

COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

COPY . .
ENV SKIP_TYPECHECK=1 \
    NEXT_BUILD_CPUS=1 \
    NEXT_TELEMETRY_DISABLED=1 \
    NODE_OPTIONS=--max-old-space-size=2048
RUN pnpm build

# ---------- runtime ----------
FROM node:22-bookworm-slim AS runtime

# ffmpeg for yt-dlp post-processing; libicu + openssl for the
# self-contained .NET sldl binary; curl/unzip only to fetch tools.
RUN apt-get update \
  && apt-get install -y --no-install-recommends ffmpeg libicu72 libssl3 ca-certificates curl unzip \
  && rm -rf /var/lib/apt/lists/*

# sldl (slsk-batchdl, now "sockseek") — pinned to v2.6.0: the 3.x rename
# changed the CLI, and this app builds 2.x-style arguments.
ARG SLDL_VERSION=v2.6.0
RUN curl -fsSL -o /tmp/sldl.zip \
    https://github.com/fiso64/sockseek/releases/download/${SLDL_VERSION}/sldl_linux-x64.zip \
  && unzip /tmp/sldl.zip sldl -d /usr/local/bin \
  && chmod +x /usr/local/bin/sldl \
  && rm /tmp/sldl.zip

# yt-dlp standalone binary (no Python needed)
RUN curl -fsSL -o /usr/local/bin/yt-dlp \
    https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_linux \
  && chmod +x /usr/local/bin/yt-dlp

WORKDIR /app
ENV NODE_ENV=production \
    UV_USE_IO_URING=0 \
    SCDL_DATA_DIR=/data \
    SCDL_DOWNLOAD_DIR=/downloads \
    PORT=3030 \
    HOSTNAME=0.0.0.0

COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public

RUN mkdir -p /data /downloads
VOLUME ["/data", "/downloads"]

EXPOSE 3030
CMD ["node", "server.js"]
