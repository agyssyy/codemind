import { NextRequest, NextResponse } from "next/server";
import { terminalManager } from "@/lib/server/terminal-manager";
import { badRequest, requireUser } from "@/lib/api";
import { prisma } from "@/lib/db";

async function ownsSession(userId: string, sessionId: string): Promise<boolean> {
  const session = terminalManager.get(sessionId);
  if (!session) return false;
  const project = await prisma.project.findFirst({ where: { id: session.projectId, ownerId: userId }, select: { id: true } });
  return Boolean(project);
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ sessionId: string }> }) {
  try {
    const { sessionId } = await params;
    const user = await requireUser();
    if (!(await ownsSession(user.id, sessionId))) {
      return NextResponse.json({ error: "Terminal session not found" }, { status: 404 });
    }
    const body = await req.json().catch(() => null);
    if (!body || typeof body.data !== "string") return badRequest("data is required");
    if (body.data.length > 64_000) return badRequest("input too large");
    const ok = terminalManager.write(sessionId, body.data);
    if (!ok) return NextResponse.json({ error: "Terminal session not found" }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Error" }, { status: (err as { status?: number }).status ?? 400 });
  }
}

// Resize the session's pseudo-terminal so TUI apps (opencode, claude, codex)
// re-layout for the actual screen size.
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ sessionId: string }> }) {
  try {
    const { sessionId } = await params;
    const user = await requireUser();
    if (!(await ownsSession(user.id, sessionId))) {
      return NextResponse.json({ error: "Terminal session not found" }, { status: 404 });
    }
    const body = await req.json().catch(() => null);
    if (!body) return badRequest("cols and rows are required");
    const ok = terminalManager.resize(sessionId, body.cols, body.rows);
    if (!ok) return NextResponse.json({ error: "Terminal session not found" }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Error" }, { status: (err as { status?: number }).status ?? 400 });
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ sessionId: string }> }) {
  try {
    const { sessionId } = await params;
    const user = await requireUser();
    if (!(await ownsSession(user.id, sessionId))) {
      return NextResponse.json({ error: "Terminal session not found" }, { status: 404 });
    }
    terminalManager.kill(sessionId);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Error" }, { status: (err as { status?: number }).status ?? 400 });
  }
}
