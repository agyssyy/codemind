import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { logActivity } from "@/lib/auth";
import { requireUser } from "@/lib/api";
import {
  readFileSafe,
  writeFileSafe,
  deleteSafe,
  mkdirSafe,
  renameSafe,
} from "@/lib/workspace";
import { jsonError, badRequest } from "@/lib/api";
import { publish } from "@/lib/server/events";

async function ownedProject(id: string) {
  const user = await requireUser();
  return prisma.project.findFirst({ where: { id, ownerId: user.id } });
}

function requirePath(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  if (value.includes("\0")) return null;
  return value;
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    if (!(await ownedProject(id))) return NextResponse.json({ error: "Project not found" }, { status: 404 });
    const filePath = requirePath(req.nextUrl.searchParams.get("path"));
    if (!filePath) return badRequest("path query parameter is required");
    const content = await readFileSafe(id, filePath);
    return NextResponse.json({ path: filePath, content });
  } catch (err) {
    return jsonError(err);
  }
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    if (!(await ownedProject(id))) return NextResponse.json({ error: "Project not found" }, { status: 404 });
    const body = await req.json();
    const filePath = requirePath(body.path);
    if (!filePath || typeof body.content !== "string") return badRequest("path and content are required");
    await writeFileSafe(id, filePath, body.content);
    await prisma.project.update({ where: { id }, data: { updatedAt: new Date() } });
    publish(id, "file-changed", { path: filePath });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    if (!(await ownedProject(id))) return NextResponse.json({ error: "Project not found" }, { status: 404 });
    const body = await req.json();
    const action = body.action as string;
    const target = requirePath(body.path);
    if (!target) return badRequest("path is required");

    if (action === "mkdir") {
      await mkdirSafe(id, target);
    } else if (action === "rename") {
      const to = requirePath(body.to);
      if (!to) return badRequest("new path is required");
      await renameSafe(id, target, to);
    } else if (action === "delete") {
      await deleteSafe(id, target);
    } else if (action === "create") {
      await writeFileSafe(id, target, typeof body.content === "string" ? body.content : "");
    } else {
      return badRequest("Unknown action");
    }
    await logActivity(`file.${action}`, `${action} ${target}`, id);
    publish(id, "file-changed", { path: target, action });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return jsonError(err);
  }
}
