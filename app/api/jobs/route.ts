import { NextResponse } from "next/server";
import { jobs, buildYtDlpJob, buildSldlJob } from "@/lib/jobs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ jobs: jobs.list() });
}

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }

  const b = body as Record<string, unknown>;
  const kind = b.kind as string | undefined;

  try {
    if (kind === "yt-dlp") {
      const url = String(b.url ?? "").trim();
      if (!url) return NextResponse.json({ error: "url required" }, { status: 400 });
      const format = (b.format as "mp3" | "m4a" | "opus" | "flac" | "best") ?? "mp3";
      const quality = String(b.quality ?? "0");
      const input = await buildYtDlpJob({ url, format, quality });
      const job = jobs.start(input);
      return NextResponse.json({ job });
    }

    if (kind === "sldl") {
      const query = String(b.input ?? "").trim();
      if (!query) return NextResponse.json({ error: "input required" }, { status: 400 });
      const extra = Array.isArray(b.extra) ? (b.extra as string[]) : undefined;
      const input = await buildSldlJob({ input: query, extra });
      const job = jobs.start(input);
      return NextResponse.json({ job });
    }

    return NextResponse.json({ error: `unknown kind: ${kind}` }, { status: 400 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
