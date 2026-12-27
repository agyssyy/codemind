import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/api";
import { decryptSecret } from "@/lib/crypto";
import { getProviderAdapter } from "@/lib/ai/providers";
import { jsonError } from "@/lib/api";

// Tests a stored provider by asking the provider itself for its model list.
// The key never leaves the server.
export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const user = await requireUser();
    const record = await prisma.aiProvider.findFirst({ where: { id, userId: user.id } });
    if (!record) return NextResponse.json({ error: "Provider not found" }, { status: 404 });
    const adapter = getProviderAdapter(record.provider);
    if (!adapter) return NextResponse.json({ error: "No adapter for this provider" }, { status: 400 });
    const result = await adapter.testConnection({
      apiKey: decryptSecret(record.apiKey),
      baseUrl: record.baseUrl,
      model: record.model,
    });
    return NextResponse.json(result);
  } catch (err) {
    return jsonError(err);
  }
}
