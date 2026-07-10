import { NextResponse } from "next/server";
import { getConfig, saveConfig, configPath } from "@/lib/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const cfg = await getConfig();
  return NextResponse.json({ config: cfg, path: configPath() });
}

export async function PUT(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }
  const cfg = await saveConfig(body as Record<string, string>);
  return NextResponse.json({ config: cfg });
}
