"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Check, KeyRound, Plug, Trash2, Loader2 } from "lucide-react";
import { api } from "@/lib/client-api";
import { cn } from "@/lib/cn";

interface CatalogEntry {
  id: string;
  name: string;
  baseUrl?: string;
  models: string[];
}

interface StoredProvider {
  id: string;
  provider: string;
  label: string;
  baseUrl: string | null;
  model: string | null;
  maskedKey: string;
}

export default function SettingsPage() {
  const [catalog, setCatalog] = useState<CatalogEntry[]>([]);
  const [stored, setStored] = useState<StoredProvider[]>([]);
  const [provider, setProvider] = useState("openai");
  const [label, setLabel] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [model, setModel] = useState("");
  const [baseUrl, setBaseUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [testing, setTesting] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<Record<string, string>>({});

  async function load() {
    const d = await api<{ providers: StoredProvider[]; catalog: CatalogEntry[] }>("/api/ai/providers");
    setStored(d.providers);
    setCatalog(d.catalog);
  }

  useEffect(() => {
    load().catch(() => setNotice({ kind: "err", text: "Could not load providers" }));
  }, []);

  const selected = catalog.find((c) => c.id === provider);

  async function save() {
    if (!apiKey.trim() || busy) return;
    setBusy(true);
    setNotice(null);
    try {
      await api("/api/ai/providers", {
        method: "POST",
        body: JSON.stringify({ provider, label: label.trim() || undefined, apiKey, model: model || undefined, baseUrl: baseUrl || undefined }),
      });
      setApiKey("");
      setLabel("");
      setModel("");
      setBaseUrl("");
      setNotice({ kind: "ok", text: "Provider saved. The key is encrypted at rest and never sent back to the browser." });
      await load();
    } catch (e) {
      setNotice({ kind: "err", text: e instanceof Error ? e.message : "Could not save provider" });
    } finally {
      setBusy(false);
    }
  }

  async function test(id: string) {
    setTesting(id);
    try {
      const res = await api<{ ok: boolean; message: string; models?: string[] }>(`/api/ai/providers/${id}/test`, {
        method: "POST",
      });
      setTestResult((prev) => ({
        ...prev,
        [id]: res.ok ? `${res.message}${res.models?.length ? ` · ${res.models.length} models` : ""}` : res.message,
      }));
    } catch (e) {
      setTestResult((prev) => ({ ...prev, [id]: e instanceof Error ? e.message : "Test failed" }));
    } finally {
      setTesting(null);
    }
  }

  async function remove(id: string) {
    await api(`/api/ai/providers/${id}`, { method: "DELETE" });
    await load();
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
      <p className="eyebrow mb-3">Configuration</p>
      <h1 className="text-[30px] font-semibold tracking-tight">Settings</h1>
      <p className="mt-1.5 text-[13px] text-ink-2">Configure AI coding providers for CodeMind.</p>

      <section className="card mt-8">
        <header className="border-b border-line px-6 py-4">
          <h2 className="flex items-center gap-2 text-[14px] font-semibold">
            <Plug size={14} className="text-accent" /> AI providers
          </h2>
        </header>

        <div className="grid gap-5 p-6 md:grid-cols-2">
          <div className="space-y-3">
            <Field label="Provider">
              <select
                value={provider}
                onChange={(e) => {
                  setProvider(e.target.value);
                  setModel("");
                  setBaseUrl("");
                }}
                className="w-full rounded-xl border border-line bg-white px-3 py-2 text-[13px] transition focus:border-accent focus:ring-4 focus:ring-accent/10"
              >
                {catalog.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Label (optional)">
              <input
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder={selected?.name ?? "My provider"}
                className="w-full rounded-xl border border-line bg-white px-3 py-2 text-[13px] placeholder:text-ink-2/40 transition focus:border-accent focus:ring-4 focus:ring-accent/10"
              />
            </Field>
            <Field label="API key">
              <div className="relative">
                <KeyRound size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-2" />
                <input
                  type="password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="sk-…"
                  autoComplete="off"
                  className="w-full rounded-xl border border-line bg-white py-2 pl-8 pr-3 text-[13px] placeholder:text-ink-2/40 transition focus:border-accent focus:ring-4 focus:ring-accent/10"
                />
              </div>
            </Field>
          </div>

          <div className="space-y-3">
            <Field label="Default model (optional)">
              <input
                list="model-suggestions"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                placeholder={selected?.models[0] ?? "model id"}
                className="w-full rounded-xl border border-line bg-white px-3 py-2 text-[13px] placeholder:text-ink-2/40 transition focus:border-accent focus:ring-4 focus:ring-accent/10"
              />
              <datalist id="model-suggestions">
                {(selected?.models ?? []).map((m) => (
                  <option key={m} value={m} />
                ))}
              </datalist>
            </Field>
            <Field label="Base URL (optional)">
              <input
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                placeholder={selected?.baseUrl ?? "https://api.example.com/v1"}
                className="w-full rounded-xl border border-line bg-white px-3 py-2 text-[13px] placeholder:text-ink-2/40 transition focus:border-accent focus:ring-4 focus:ring-accent/10"
              />
            </Field>
            <button
              onClick={save}
              disabled={!apiKey.trim() || busy}
              className="glass-button w-full px-4 py-2 text-[13px] font-semibold"
            >
              {busy ? "Saving…" : "Save provider"}
            </button>
          </div>
        </div>

        {notice && (
          <p className={cn("px-5 pb-4 text-[12px]", notice.kind === "ok" ? "text-accent-2" : "text-red-400")}>
            {notice.text}
          </p>
        )}

        {stored.length > 0 && (
          <ul className="border-t border-line px-5 py-3">
            {stored.map((p) => (
              <motion.li
                key={p.id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line/60 py-2.5 last:border-0"
              >
                <span className="text-[13px] font-medium">{p.label}</span>
                <span className="rounded border border-line px-1.5 py-0.5 text-[10.5px] text-ink-2">{p.provider}</span>
                <code className="text-[11.5px] text-ink-2">{p.maskedKey}</code>
                {p.model && <code className="text-[11.5px] text-accent-2">{p.model}</code>}
                {testResult[p.id] && <span className="text-[11.5px] text-ink-2">{testResult[p.id]}</span>}
                <div className="ml-auto flex items-center gap-1.5">
                  <button
                    onClick={() => test(p.id)}
                    disabled={testing === p.id}
                    className="flex items-center gap-1 rounded-md border border-line px-2 py-1 text-[11.5px] hover:border-accent/60"
                  >
                    {testing === p.id ? <Loader2 size={11} className="animate-spin" /> : <Check size={11} />} Test
                  </button>
                  <button
                    onClick={() => remove(p.id)}
                    className="rounded-md border border-line p-1 text-ink-2 hover:border-red-400/60 hover:text-red-400"
                    aria-label="Delete provider"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </motion.li>
            ))}
          </ul>
        )}
      </section>

      <section className="card mt-4 p-6">
        <h2 className="text-[14px] font-semibold">Security notes</h2>
        <ul className="mt-2 list-disc space-y-1 pl-4 text-[12px] leading-relaxed text-ink-2">
          <li>API keys are encrypted with AES-256-GCM before being stored and are never returned to the browser.</li>
          <li>Commands run only inside each project&apos;s own workspace directory.</li>
          <li>Multi-user access needs an authentication layer before deployment - the data model is ready for it.</li>
        </ul>
      </section>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[12px] font-medium text-ink-2">{label}</span>
      {children}
    </label>
  );
}

