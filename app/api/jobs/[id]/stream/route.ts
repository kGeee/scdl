import { jobs } from "@/lib/jobs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const job = jobs.get(id);
  if (!job) {
    return new Response("not found", { status: 404 });
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    start(controller) {
      let closed = false;
      const send = (event: string, data: unknown) => {
        if (closed) return;
        try {
          const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
          controller.enqueue(encoder.encode(payload));
        } catch {
          closed = true;
        }
      };

      send("snapshot", { job, logs: jobs.logs(id) });

      if (job.status !== "running") {
        send("done", { status: job.status });
        controller.close();
        return;
      }

      const onLog = (entry: { ts: number; stream: string; line: string }) => send("log", entry);
      const onStatus = (status: string) => send("status", { status });
      const onDone = () => {
        const final = jobs.get(id);
        send("done", { status: final?.status ?? "completed" });
        cleanup();
        controller.close();
      };

      const cleanup = () => {
        closed = true;
        jobs.off(`log:${id}`, onLog);
        jobs.off(`status:${id}`, onStatus);
        jobs.off(`done:${id}`, onDone);
        clearInterval(heartbeat);
      };

      jobs.on(`log:${id}`, onLog);
      jobs.on(`status:${id}`, onStatus);
      jobs.on(`done:${id}`, onDone);

      const heartbeat = setInterval(() => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(`: ping\n\n`));
        } catch {
          cleanup();
        }
      }, 15000);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
