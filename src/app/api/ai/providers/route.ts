import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/api";
import { encryptSecret, maskSecret, decryptSecret } from "@/lib/crypto";
import { PROVIDER_CATALOG } from "@/lib/ai/providers";
import { jsonError, badRequest } from "@/lib/api";

// API keys are encrypted with AES-256-GCM before storage and are never sent
// back to the browser - only a masked hint is returned.
export async function GET() {
  let user;
  try { user = await requireUser(); } catch (err) { return jsonError(err); }
  const providers = await prisma.aiProvider.findMany({ where: { userId: user.id }, orderBy: { createdAt: "asc" } });
  return NextResponse.json({
    providers: providers.map((p) => ({
      id: p.id,
      provider: p.provider,
      label: p.label,
      baseUrl: p.baseUrl,
      model: p.model,
      maskedKey: (() => {
        try {
          return maskSecret(decryptSecret(p.apiKey));
        } catch {
          return "••••••••";
        }
      })(),
    })),
    catalog: PROVIDER_CATALOG,
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const provider = String(body.provider ?? "");
    const entry = PROVIDER_CATALOG.find((p) => p.id === provider);
    if (!entry) return badRequest("Unknown provider");
    const apiKey = String(body.apiKey ?? "").trim();
    if (!apiKey) return badRequest("API key is required");
    const label = String(body.label ?? entry.name).slice(0, 60);
    const model = body.model ? String(body.model).slice(0, 120) : null;
    const baseUrl = body.baseUrl ? String(body.baseUrl).trim() : entry.baseUrl ?? null;
    if (baseUrl && !/^https?:\/\//.test(baseUrl)) return badRequest("Base URL must be http(s)");

    const user = await requireUser();
    const record = await prisma.aiProvider.upsert({
      where: { userId_label: { userId: user.id, label } },
      update: { provider, apiKey: encryptSecret(apiKey), model, baseUrl },
      create: { userId: user.id, provider, label, apiKey: encryptSecret(apiKey), model, baseUrl },
    });
    return NextResponse.json({ provider: { id: record.id, label: record.label, provider: record.provider } }, { status: 201 });
  } catch (err) {
    return jsonError(err);
  }
}
