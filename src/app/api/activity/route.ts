import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/api";
import { jsonError } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireUser();
    const activities = await prisma.activity.findMany({
      where: {
        OR: [{ project: { ownerId: user.id } }, { userId: user.id }],
      },
      orderBy: { createdAt: "desc" },
      take: 40,
      include: { project: { select: { id: true, name: true } } },
    });
    return NextResponse.json({ activities });
  } catch (err) {
    return jsonError(err);
  }
}
