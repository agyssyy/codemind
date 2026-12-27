import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { hashPassword, setSessionCookie } from "@/lib/auth";
import { badRequest, jsonError } from "@/lib/api";

const LEGACY_EMAIL = "local@codemind.app";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    const name = String(body.name ?? "").trim() || null;

    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return badRequest("Enter a valid email address");
    if (password.length < 8) return badRequest("Password must be at least 8 characters");
    if (name && name.length > 60) return badRequest("Name is too long");

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) return NextResponse.json({ error: "An account with this email already exists" }, { status: 409 });

    const user = await prisma.user.create({
      data: { email, name, password: await hashPassword(password) },
      select: { id: true, email: true, name: true },
    });

    // First real account inherits anything created before accounts existed
    // (the old shared "local" user), so existing projects stay private to
    // its owner instead of being visible to everyone.
    // First real account inherits projects created before accounts existed
    // (the old shared "local" user), only once and only if nothing claimed yet.
    const legacy = await prisma.user.findUnique({ where: { email: LEGACY_EMAIL } });
    if (legacy && legacy.id !== user.id) {
      const legacyProjects = await prisma.project.count({ where: { ownerId: legacy.id } });
      if (legacyProjects > 0) {
        await prisma.project.updateMany({ where: { ownerId: legacy.id }, data: { ownerId: user.id } });
        await prisma.aiProvider.updateMany({ where: { userId: legacy.id }, data: { userId: user.id } });
        await prisma.setting.updateMany({ where: { userId: legacy.id }, data: { userId: user.id } });
        await prisma.activity.updateMany({ where: { userId: null, projectId: { not: null } }, data: { userId: user.id } });
      }
    }

    await setSessionCookie(user.id);
    return NextResponse.json({ user }, { status: 201 });
  } catch (err) {
    return jsonError(err);
  }
}
