import { NextRequest } from "next/server";
import { terminalManager } from "@/lib/server/terminal-manager";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

// Server-Sent Events stream of a terminal session's output. Input comes back
// through POST /api/terminal/[sessionId].
export async function GET(_req: NextRequest, { params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params;
  const user = await getCurrentUser();
  if (!user) return new Response("Sign in required", { status: 401 });
  const session = terminalManager.get(sessionId);
  if (!session) {
    return new Response("Terminal session not found", { status: 404 });
  }
  const owned = await prisma.project.findFirst({ where: { id: session.projectId, ownerId: user.id }, select: { id: true } });
  if (!owned) return new Response("Terminal session not found", { status: 404 });

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    start(controller) {
      const send = (event: string, data: string) => {
        controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
      };
      if (session.buffer) send("data", session.buffer);
      const offData = terminalManager.onData((id, data) => {
        if (id === sessionId) send("data", data);
      });
      const offExit = terminalManager.onExit((id) => {
        if (id !== sessionId) return;
        send("exit", "");
        cleanup();
        try {
          controller.close();
        } catch {}
      });
      const cleanup = () => {
        offData();
        offExit();
      };
      (_req as unknown as { signal?: AbortSignal }).signal?.addEventListener("abort", () => {
        cleanup();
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
