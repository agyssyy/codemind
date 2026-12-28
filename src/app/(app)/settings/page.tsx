"use client";

import { useEffect, useState } from "react";
import { Check, KeyRound, Loader2, Trash2 } from "lucide-react";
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
      setNotice({ kind: "ok", text: "Saved. The key is encrypted at rest and never sent back to the browser." });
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
        [id]: res.ok ? `${res.message}${res.models?.length ? `, ${res.models.length} models` : ""}` : res.message,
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
    <div className="mx-auto max-w-3xl px-4 pb-28 pt-10 sm:px-6 sm:pb-16">
      <h1 className="text-[32px] font-medium leading-tight tracking-[-0.03em] text-ink">Settings</h1>
      <p className="mt-2 max-w-[32rem] text-[16px] leading-[1.6] text-ink-2">
        AI providers and the terminal toolchain. Keys are stored encrypted on the machine running CodeMind.
      </p>

      <section className="panel mt-8">
        <header className="border-b border-line px-6 py-4">
          <h2 className="text-[16px] font-medium text-ink">AI providers</h2>
          <p className="mt-1 text-[13px] text-ink-3">Used by the assistant panel in the workspace and by opencode in the terminal.</p>
        </header>

        <div className="grid gap-x-6 gap-y-4 p-6 md:grid-cols-2">
          <Field label="Provider">
            <select
              value={provider}
              onChange={(e) => {
                setProvider(e.target.value);
                setModel("");
                setBaseUrl("");
              }}
              className="field"
            >
              {catalog.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Label (optional)">
            <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder={selected?.name ?? "My provider"} className="field" />
          </Field>
          <Field label="API key">
            <div className="relative">
              <KeyRound size={16} strokeWidth={1.5} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" />
              <input
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="sk-…"
                autoComplete="off"
                className="field pl-9"
              />
            </div>
          </Field>
          <Field label="Default model (optional)">
            <input
              list="model-suggestions"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              placeholder={selected?.models[0] ?? "model id"}
              className="field"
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
              className="field"
            />
          </Field>
          <div className="flex items-end">
            <button onClick={save} disabled={!apiKey.trim() || busy} className="btn btn-primary w-full">
              {busy ? "Saving…" : "Save provider"}
            </button>
          </div>
        </div>

        {notice && (
          <p className={cn("px-6 pb-4 text-[13px]", notice.kind === "ok" ? "text-good" : "text-bad")}>{notice.text}</p>
        )}

        {stored.length > 0 && (
          <ul className="border-t border-line px-6">
            {stored.map((p) => (
              <li key={p.id} className="border-b border-line py-3 last:border-0">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="text-[14px] font-medium text-ink">{p.label}</span>
                  <span className="text-[13px] text-ink-3">{p.provider}</span>
                  <code className="font-mono text-[12px] text-ink-3">{p.maskedKey}</code>
                  {p.model && <code className="font-mono text-[12px] text-ink-2">{p.model}</code>}
                  <div className="ml-auto flex items-center gap-2">
                    <button onClick={() => test(p.id)} disabled={testing === p.id} className="btn btn-secondary btn-sm">
                      {testing === p.id ? <Loader2 size={16} strokeWidth={1.5} className="animate-spin" /> : <Check size={16} strokeWidth={1.5} />} Test
                    </button>
                    <button
                      onClick={() => remove(p.id)}
                      className="btn btn-quiet btn-sm"
                      aria-label={`Delete ${p.label}`}
                      title="Delete provider"
                    >
                      <Trash2 size={16} strokeWidth={1.5} />
                    </button>
                  </div>
                </div>
                {testResult[p.id] && <p className="mt-1 text-[13px] text-ink-2">{testResult[p.id]}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>

      <TerminalToolsSection />

      <section className="panel mt-4 p-6">
        <h2 className="text-[16px] font-medium text-ink">Security</h2>
        <ul className="mt-3 space-y-2 text-[14px] leading-[1.6] text-ink-2">
          <li>API keys are encrypted with AES-256-GCM before being stored and are never returned to the browser.</li>
          <li>Every project, file, terminal, process and preview route checks that the project belongs to the signed-in account.</li>
          <li>Commands run only inside each project&apos;s own workspace directory.</li>
        </ul>
      </section>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13px] text-ink-2">{label}</span>
      {children}
    </label>
  );
}

interface ToolInfo {
  name: string;
  ok: boolean;
  version: string | null;
}

// Terminal toolchain (~800 MB): node, npm, tsc, opencode, python, pip, tree, git.
function TerminalToolsSection() {
  const [tools, setTools] = useState<ToolInfo[] | null>(null);
  const [serverless, setServerless] = useState(false);
  const [busy, setBusy] = useState(false);
  const [log, setLog] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    try {
      const d = await api<{ tools: ToolInfo[]; serverless: boolean }>("/api/tools");
      setTools(d.tools);
      setServerless(d.serverless);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not check terminal tools");
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function install() {
    setBusy(true);
    setError(null);
    setLog([]);
    try {
      const d = await api<{ ok: boolean; log: string[] }>("/api/tools", { method: "POST" });
      setLog(d.log);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Install failed");
    } finally {
      setBusy(false);
    }
  }

  const missing = tools?.filter((t) => !t.ok) ?? [];
  const present = tools?.filter((t) => t.ok).length ?? 0;

  return (
    <section className="panel mt-4">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-6 py-4">
        <div>
          <h2 className="text-[16px] font-medium text-ink">Terminal tools</h2>
          <p className="mt-1 text-[13px] text-ink-3">
            Node, npm, tsc, opencode, python3, pip, tree and git, about 800 MB, installed into the CodeMind folder.
          </p>
        </div>
        <button
          onClick={install}
          disabled={busy || serverless}
          className="btn btn-secondary btn-sm"
          title={serverless ? "Not available on serverless" : "Install or repair the terminal toolchain"}
        >
          {busy ? "Installing…" : missing.length ? "Install missing" : "Reinstall or repair"}
        </button>
      </header>
      <div className="p-6">
        {tools === null ? (
          <p className="text-[13px] text-ink-3">Checking…</p>
        ) : (
          <>
            <p className="mb-3 text-[13px] text-ink-2">
              {present} of {tools.length} installed
            </p>
            <ul className="grid grid-cols-1 gap-x-6 sm:grid-cols-2">
              {tools.map((t) => (
                <li key={t.name} className="flex h-9 min-w-0 items-center gap-2.5 border-b border-line text-[13px]">
                  <span
                    className={cn("size-1.5 shrink-0 rounded-full", t.ok ? "bg-good" : "bg-bad")}
                    aria-label={t.ok ? "installed" : "missing"}
                  />
                  <span className="w-20 shrink-0 font-mono text-ink">{t.name}</span>
                  <span className="min-w-0 flex-1 truncate font-mono text-[12px] text-ink-3">{t.version ?? "missing"}</span>
                </li>
              ))}
            </ul>
          </>
        )}
        {serverless && (
          <p className="mt-4 text-[13px] leading-[1.6] text-ink-2">
            On serverless hosting the terminal tools cannot run. Use the local CodeMind server for the full toolchain.
          </p>
        )}
        {error && <p className="mt-3 text-[13px] text-bad">{error}</p>}
        {log.length > 0 && (
          <pre className="mt-3 max-h-40 overflow-auto rounded-[10px] border border-line bg-bg-2 p-3 font-mono text-[12px] leading-[1.6] text-ink-2">
            {log.join("\n")}
          </pre>
        )}
      </div>
    </section>
  );
}
