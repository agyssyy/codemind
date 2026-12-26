import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getLocalUser } from "@/lib/auth";
import { devServerRegistry } from "@/lib/server/dev-server";
import { jsonError, badRequest } from "@/lib/api";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const server = devServerRegistry.get(id);
  return NextResponse.json({ server: server ?? null });
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const user = await getLocalUser();
    const project = await prisma.project.findFirst({ where: { id, ownerId: user.id } });
    if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });
    const body = await req.json().catch(() => ({}));
    const settings = JSON.parse(project.settings || "{}") as { devCommand?: string };
    const command = typeof body.command === "string" && body.command.trim() ? body.command.trim() : settings.devCommand;
    if (!command) return badRequest("No dev command configured");
    // Persist the command the user started with so a reload keeps it.
    if (typeof body.command === "string" && body.command.trim()) {
      await prisma.project.update({ where: { id }, data: { settings: JSON.stringify({ ...settings, devCommand: command }) } });
    }
    const server = await devServerRegistry.start(id, command);
    return NextResponse.json({ server }, { status: 201 });
  } catch (err) {
    return jsonError(err);
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  devServerRegistry.stop(id);
  return NextResponse.json({ ok: true });
}
