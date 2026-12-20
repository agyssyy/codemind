import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getLocalUser } from "@/lib/auth";
import { decryptSecret } from "@/lib/crypto";
import { getProviderAdapter } from "@/lib/ai/providers";
import { jsonError, badRequest } from "@/lib/api";

const MAX_CONTEXT_CHARS = 60_000;

// Streams a chat completion from the selected provider. The API key is decrypted
// on the server and never leaves it.
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const providerId = String(body.providerId ?? "");
    const messages = Array.isArray(body.messages) ? body.messages : null;
    if (!providerId || !messages) return badRequest("providerId and messages are required");
    if (messages.length > 100) return badRequest("Too many messages");
    for (const m of messages) {
      if (typeof m?.content !== "string" || !["user", "assistant", "system"].includes(m?.role)) {
        return badRequest("Malformed message");
      }
      if (m.content.length > MAX_CONTEXT_CHARS) return badRequest("Message too large");
    }

    const user = await getLocalUser();
    const record = await prisma.aiProvider.findFirst({ where: { id: providerId, userId: user.id } });
    if (!record) return NextResponse.json({ error: "Provider not found" }, { status: 404 });
    const adapter = getProviderAdapter(record.provider);
    if (!adapter) return NextResponse.json({ error: "No adapter for this provider" }, { status: 400 });

    const model = String(body.model || record.model || adapter.models[0] || "");
    if (!model) return badRequest("No model selected");

    const base = (record.baseUrl || adapter.baseUrl || "").replace(/\/$/, "");
    const key = decryptSecret(record.apiKey);

    const upstream = await fetch(`${base}/chat/completions`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model,
        messages: messages.map((m: { role: string; content: string }) => ({ role: m.role, content: m.content })),
        stream: true,
      }),
      signal: req.signal,
    }).catch(() => null);

    if (!upstream) return new NextResponse("Could not reach the provider", { status: 502 });
    if (!upstream.ok || !upstream.body) {
      const detail = (await upstream.text().catch(() => "")).slice(0, 500);
      return new NextResponse(detail || `Provider error ${upstream.status}`, { status: upstream.status || 502 });
    }

    // Repackage the OpenAI-style SSE stream as plain text chunks.
    const reader = upstream.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    const stream = new ReadableStream({
      async pull(controller) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) {
            controller.close();
            return;
          }
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";
          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed.startsWith("data:")) continue;
            const data = trimmed.slice(5).trim();
            if (data === "[DONE]") {
              controller.close();
              return;
            }
            try {
              const parsed = JSON.parse(data) as { choices?: { delta?: { content?: string } }[] };
              const text = parsed.choices?.[0]?.delta?.content;
              if (text) {
                controller.enqueue(new TextEncoder().encode(text));
                return;
              }
            } catch {}
          }
        }
      },
      cancel() {
        reader.cancel().catch(() => {});
      },
    });

    return new Response(stream, {
      headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-cache" },
    });
  } catch (err) {
    return jsonError(err);
  }
}
