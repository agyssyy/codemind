import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/api";
import { processManager } from "@/lib/server/process-manager";
import { ensureWorkspace } from "@/lib/workspace";
import { jsonError, badRequest } from "@/lib/api";

// Run one-shot commands in the project workspace (used for install / build /
// test buttons). Commands run in the project directory, never on the app server.
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const user = await requireUser();
    const project = await prisma.project.findFirst({ where: { id, ownerId: user.id } });
    if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });
    return NextResponse.json({ processes: processManager.list(id) });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const user = await requireUser();
    const project = await prisma.project.findFirst({ where: { id, ownerId: user.id } });
    if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });
    const body = await req.json();
    const command = typeof body.command === "string" ? body.command.trim() : "";
    if (!command) return badRequest("command is required");
    if (command.length > 500) return badRequest("command is too long");
    await ensureWorkspace(id);
    const proc = processManager.start(id, command);
    return NextResponse.json({ process: { id: proc.id, command: proc.command } }, { status: 201 });
  } catch (err) {
    return jsonError(err);
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const user = await requireUser();
    const project = await prisma.project.findFirst({ where: { id, ownerId: user.id } });
    if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });
    const procId = req.nextUrl.searchParams.get("procId");
    if (procId) {
      const proc = processManager.get(procId);
      if (proc && proc.projectId === id) processManager.kill(procId);
    } else processManager.killProject(id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return jsonError(err);
  }
}
