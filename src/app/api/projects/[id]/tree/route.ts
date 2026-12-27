import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { ensureWorkspace, listTree } from "@/lib/workspace";
import { jsonError, requireUser } from "@/lib/api";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const user = await requireUser();
    const project = await prisma.project.findFirst({ where: { id, ownerId: user.id } });
    if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });
    await ensureWorkspace(id);
    const tree = await listTree(id);
    return NextResponse.json({ tree });
  } catch (err) {
    return jsonError(err);
  }
}
