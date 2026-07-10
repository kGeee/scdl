import { NextResponse } from "next/server";
import { jobs } from "@/lib/jobs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const job = jobs.get(id);
  if (!job) return NextResponse.json({ error: "not found" }, { status: 404 });
  const logs = jobs.logs(id);
  return NextResponse.json({ job, logs });
}

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const url = new URL(req.url);
  const purge = url.searchParams.get("purge") === "1";
  if (purge) {
    const ok = jobs.remove(id);
    return NextResponse.json({ ok });
  }
  const ok = jobs.cancel(id);
  return NextResponse.json({ ok });
}
