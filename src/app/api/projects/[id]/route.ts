import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { logActivity } from "@/lib/auth";
import { removeWorkspace } from "@/lib/workspace";
import { requireUser } from "@/lib/api";
import { devServerRegistry } from "@/lib/server/dev-server";
import { processManager } from "@/lib/server/process-manager";
import { jsonError, badRequest } from "@/lib/api";

async function ownedProject(id: string) {
  const user = await requireUser();
  return prisma.project.findFirst({ where: { id, ownerId: user.id } });
}

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const project = await ownedProject(id);
    if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });
    return NextResponse.json({ project });
  } catch (err) {
    return jsonError(err);
  }
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const project = await ownedProject(id);
    if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });
    const body = await req.json();
    const data: { name?: string; settings?: string } = {};
    if (typeof body.name === "string") {
      const name = body.name.trim();
      if (!name) return badRequest("Project name is required");
      data.name = name;
    }
    if (body.settings && typeof body.settings === "object") {
      // Merge with existing settings so saving one field cannot wipe the rest.
      let current: Record<string, unknown> = {};
      try {
        current = JSON.parse(project.settings || "{}");
      } catch {}
      data.settings = JSON.stringify({ ...current, ...body.settings });
    }
    const updated = await prisma.project.update({ where: { id }, data });
    return NextResponse.json({ project: updated });
  } catch (err) {
    return jsonError(err);
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const project = await ownedProject(id);
    if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });
    devServerRegistry.stop(id);
    processManager.killProject(id);
    await removeWorkspace(id);
    await prisma.project.delete({ where: { id } });
    await logActivity("project.deleted", `Deleted project “${project.name}”`);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return jsonError(err);
  }
}
