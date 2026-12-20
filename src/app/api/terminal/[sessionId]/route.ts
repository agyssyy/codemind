import { NextRequest, NextResponse } from "next/server";
import { terminalManager } from "@/lib/server/terminal-manager";
import { badRequest } from "@/lib/api";

export async function POST(req: NextRequest, { params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params;
  const body = await req.json().catch(() => null);
  if (!body || typeof body.data !== "string") return badRequest("data is required");
  if (body.data.length > 64_000) return badRequest("input too large");
  const ok = terminalManager.write(sessionId, body.data);
  if (!ok) return NextResponse.json({ error: "Terminal session not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}

// Resize the session's pseudo-terminal so TUI apps (opencode, claude, codex)
// re-layout for the actual screen size.
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params;
  const body = await req.json().catch(() => null);
  if (!body) return badRequest("cols and rows are required");
  const ok = terminalManager.resize(sessionId, body.cols, body.rows);
  if (!ok) return NextResponse.json({ error: "Terminal session not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params;
  terminalManager.kill(sessionId);
  return NextResponse.json({ ok: true });
}
