import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET() {
  const activities = await prisma.activity.findMany({
    orderBy: { createdAt: "desc" },
    take: 40,
    include: { project: { select: { id: true, name: true } } },
  });
  return NextResponse.json({ activities });
}
