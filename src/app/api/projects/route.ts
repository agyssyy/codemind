import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { logActivity } from "@/lib/auth";
import { ensureWorkspace } from "@/lib/workspace";
import { jsonError, badRequest, requireUser } from "@/lib/api";

export async function GET() {
  let user;
  try { user = await requireUser(); } catch (err) { return jsonError(err); }
  const projects = await prisma.project.findMany({
    where: { ownerId: user.id },
    orderBy: { updatedAt: "desc" },
    include: { _count: { select: { activities: true } } },
  });
  return NextResponse.json({ projects });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const name = String(body.name ?? "").trim();
    if (!name) return badRequest("Project name is required");
    if (name.length > 80) return badRequest("Project name is too long");

    const user = await requireUser();
    const project = await prisma.project.create({
      data: {
        name,
        template: "blank",
        ownerId: user.id,
        settings: JSON.stringify({}),
      },
    });

    await ensureWorkspace(project.id);
    await logActivity("project.created", `Created project “${name}”`, project.id);
    return NextResponse.json({ project }, { status: 201 });
  } catch (err) {
    return jsonError(err);
  }
}
