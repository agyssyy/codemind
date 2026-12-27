import { NextRequest, NextResponse } from "next/server";
import { processManager } from "@/lib/server/process-manager";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

// SSE stream of a managed process's output (install/build/test).
export async function GET(_req: NextRequest, { params }: { params: Promise<{ procId: string }> }) {
  const { procId } = await params;
  const user = await getCurrentUser();
  if (!user) return new Response("Sign in required", { status: 401 });
  const proc = processManager.get(procId);
  if (!proc) return new Response("Process not found", { status: 404 });
  const owned = await prisma.project.findFirst({ where: { id: proc.projectId, ownerId: user.id }, select: { id: true } });
  if (!owned) return new Response("Process not found", { status: 404 });

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    start(controller) {
      const send = (event: string, data: string) => {
        try {
          controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
        } catch {}
      };
      if (proc.output) send("data", proc.output);
      const offOutput = processManager.onOutput((id, chunk) => {
        if (id === procId) send("data", chunk);
      });
      const offExit = processManager.onExit((id, code) => {
        if (id !== procId) return;
        offOutput();
        offExit();
        send("exit", String(code ?? ""));
        try {
          controller.close();
        } catch {}
      });
      _req.signal.addEventListener("abort", () => {
        offOutput();
        offExit();
        try {
          controller.close();
        } catch {}
      });
    },
  });

  return new Response(stream, {
    headers: {
      "content-type": "text/event-stream",
      "cache-control": "no-cache, no-transform",
      connection: "keep-alive",
      "x-accel-buffering": "no",
    },
  });
}
