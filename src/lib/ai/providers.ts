export interface ProviderConfig {
  apiKey: string;
  baseUrl?: string | null;
  model?: string | null;
}

export interface ProviderAdapter {
  id: string;
  name: string;
  baseUrl?: string;
  models: string[];
  testConnection(config: ProviderConfig): Promise<{ ok: boolean; message: string; models?: string[] }>;
}

// Every provider here speaks the OpenAI-compatible /chat/completions API.
// Providers that don't are simply not listed until an adapter for their
// real API shape is implemented - no invented compatibility.
async function openAiCompatibleTest(config: ProviderConfig, baseUrl: string) {
  const res = await fetch(`${baseUrl.replace(/\/$/, "")}/models`, {
    headers: { authorization: `Bearer ${config.apiKey}` },
    signal: AbortSignal.timeout(15000),
  }).catch(() => null);
  if (!res) return { ok: false, message: "Could not reach the provider endpoint" };
  if (res.status === 401 || res.status === 403) return { ok: false, message: "Invalid API key (401/403)" };
  if (!res.ok) return { ok: false, message: `Provider responded with HTTP ${res.status}` };
  const data = (await res.json().catch(() => ({}))) as { data?: { id: string }[] };
  const models = data.data?.map((m) => m.id).slice(0, 50) ?? [];
  return { ok: true, message: "Connection OK", models };
}

const openai: ProviderAdapter = {
  id: "openai",
  name: "OpenAI",
  baseUrl: "https://api.openai.com/v1",
  models: ["gpt-4o", "gpt-4o-mini", "o3-mini"],
  testConnection: (c) => openAiCompatibleTest(c, c.baseUrl || "https://api.openai.com/v1"),
};

const anthropic: ProviderAdapter = {
  id: "anthropic",
  name: "Anthropic",
  baseUrl: "https://api.anthropic.com/v1",
  models: ["claude-sonnet-4-5", "claude-opus-4-1", "claude-haiku-4-5"],
  async testConnection(c) {
    // Anthropic uses x-api-key + anthropic-version, not Bearer auth.
    const res = await fetch(`${(c.baseUrl || "https://api.anthropic.com/v1").replace(/\/$/, "")}/models`, {
      headers: { "x-api-key": c.apiKey, "anthropic-version": "2023-06-01" },
      signal: AbortSignal.timeout(15000),
    }).catch(() => null);
    if (!res) return { ok: false, message: "Could not reach api.anthropic.com" };
    if (res.status === 401) return { ok: false, message: "Invalid API key (401)" };
    if (!res.ok) return { ok: false, message: `Anthropic responded with HTTP ${res.status}` };
    const data = (await res.json().catch(() => ({}))) as { data?: { id: string }[] };
    return { ok: true, message: "Connection OK", models: data.data?.map((m) => m.id) };
  },
};

const gemini: ProviderAdapter = {
  id: "gemini",
  name: "Google Gemini",
  baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
  models: ["gemini-2.0-flash", "gemini-2.5-pro"],
  testConnection: (c) =>
    openAiCompatibleTest(c, c.baseUrl || "https://generativelanguage.googleapis.com/v1beta/openai"),
};

const deepseek: ProviderAdapter = {
  id: "deepseek",
  name: "DeepSeek",
  baseUrl: "https://api.deepseek.com/v1",
  models: ["deepseek-chat", "deepseek-reasoner"],
  testConnection: (c) => openAiCompatibleTest(c, c.baseUrl || "https://api.deepseek.com/v1"),
};

const qwen: ProviderAdapter = {
  id: "qwen",
  name: "Qwen (DashScope)",
  baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1",
  models: ["qwen-max", "qwen-plus", "qwen-coder-plus"],
  testConnection: (c) =>
    openAiCompatibleTest(c, c.baseUrl || "https://dashscope.aliyuncs.com/compatible-mode/v1"),
};

// HAROUTER (https://api.harouter.my.id) - OpenAI-compatible multi-model gateway.
const harouter: ProviderAdapter = {
  id: "harouter",
  name: "HAROUTER",
  baseUrl: "https://api.harouter.my.id/v1",
  models: [
    "beam-1.0-contributor",
    "crux-alpha",
    "deepseek-v4.1-flash-1017",
    "deepseek-v4.1-flash-1214",
    "flint-1.1",
    "glyph-cluster",
    "Mercury-3",
    "nemotron-3.5-super-vl",
    "sensenova-6.8-flash",
    "solar-mini-4.5",
    "subq-savant-1.4",
    "nemotron-3.5-lightning",
  ],
  testConnection: (c) => openAiCompatibleTest(c, c.baseUrl || "https://api.harouter.my.id/v1"),
};

const custom: ProviderAdapter = {
  id: "openai-compatible",
  name: "OpenAI-compatible endpoint",
  models: [],
  async testConnection(c) {
    if (!c.baseUrl) return { ok: false, message: "Base URL is required for a custom endpoint" };
    return openAiCompatibleTest(c, c.baseUrl);
  },
};

const adapters = new Map<string, ProviderAdapter>(
  [openai, anthropic, gemini, deepseek, qwen, harouter, custom].map((a) => [a.id, a]),
);

export function getProviderAdapter(id: string): ProviderAdapter | undefined {
  return adapters.get(id);
}

export const PROVIDER_CATALOG = [...adapters.values()].map(({ id, name, baseUrl, models }) => ({
  id,
  name,
  baseUrl,
  models,
}));
