import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getLocalUser } from "@/lib/auth";

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getLocalUser();
  await prisma.aiProvider.deleteMany({ where: { id, userId: user.id } });
  return NextResponse.json({ ok: true });
}
