"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowUp, Bot, FileCode2, Loader2, Square } from "lucide-react";
import { api } from "@/lib/client-api";
import { useWorkspace } from "@/lib/stores/workspace-store";
import { cn } from "@/lib/cn";

interface StoredProvider {
  id: string;
  provider: string;
  label: string;
  model: string | null;
}
interface CatalogEntry {
  id: string;
  name: string;
  models: string[];
}
interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

const SYSTEM = "You are CodeMind's coding assistant. Be concise, give working code, and explain only what matters.";

export function AiPanel() {
  const { activePath, openFiles } = useWorkspace();
  const [providers, setProviders] = useState<StoredProvider[]>([]);
  const [catalog, setCatalog] = useState<CatalogEntry[]>([]);
  const [providerId, setProviderId] = useState("");
  const [model, setModel] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const active = openFiles.find((f) => f.path === activePath);

  useEffect(() => {
    api<{ providers: StoredProvider[]; catalog: CatalogEntry[] }>("/api/ai/providers")
      .then((d) => {
        setProviders(d.providers);
        setCatalog(d.catalog);
        if (d.providers[0]) setProviderId(d.providers[0].id);
      })
      .catch(() => setError("Could not load AI providers"));
  }, []);

  const currentProvider = providers.find((p) => p.id === providerId);
  const models = useMemo(() => {
    if (!currentProvider) return [];
    return catalog.find((c) => c.id === currentProvider.provider)?.models ?? [];
  }, [catalog, currentProvider]);

  // Reset the model only when the provider actually changes, not on every
  // render (the models array is rebuilt each time), so a manual choice sticks.
  const providerKey = currentProvider ? `${currentProvider.id}:${currentProvider.model ?? ""}` : "";
  useEffect(() => {
    if (!currentProvider) return;
    const list = catalog.find((c) => c.id === currentProvider.provider)?.models ?? [];
    setModel(currentProvider.model && list.includes(currentProvider.model) ? currentProvider.model : currentProvider.model || list[0] || "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [providerKey]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [messages, streaming]);

  async function send() {
    const text = input.trim();
    if (!text || streaming || !providerId) return;
    setInput("");
    setError(null);

    let context = "";
    if (active) {
      context = `\n\nActive file (${active.path}):\n\`\`\`\n${active.content.slice(0, 20000)}\n\`\`\``;
    }

    const next: ChatMessage[] = [...messages, { role: "user", content: text + context }];
    setMessages(next);
    setStreaming(true);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          providerId,
          model,
          messages: [{ role: "system", content: SYSTEM }, ...next],
        }),
        signal: controller.signal,
      });
      if (!res.ok || !res.body) {
        const detail = await res.text().catch(() => "");
        throw new Error(detail || `Request failed (${res.status})`);
      }
      setMessages((m) => [...m, { role: "assistant", content: "" }]);
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        setMessages((m) => {
          const copy = [...m];
          copy[copy.length - 1] = { ...copy[copy.length - 1], content: copy[copy.length - 1].content + chunk };
          return copy;
        });
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") setError(e instanceof Error ? e.message : "Request failed");
    } finally {
      setStreaming(false);
      abortRef.current = null;
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-night-deep">
      <div className="flex h-10 shrink-0 items-center gap-2 border-b border-line bg-night-deep px-3">
        <span className="text-[13px] font-medium text-ink">Assistant</span>
        {providers.length > 0 && (
          <div className="ml-auto flex min-w-0 items-center gap-1.5">
            <select
              value={providerId}
              onChange={(e) => setProviderId(e.target.value)}
              aria-label="Provider"
              className="field h-7 w-auto max-w-[110px] truncate px-2 text-[12px]"
            >
              {providers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
            <select
              value={model}
              onChange={(e) => setModel(e.target.value)}
              aria-label="Model"
              className="field h-7 w-auto max-w-[150px] truncate px-2 font-mono text-[12px]"
            >
              {models.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <div ref={scrollRef} className="min-h-0 flex-1 space-y-3 overflow-auto p-3">
        {providers.length === 0 && (
          <div className="flex h-full flex-col items-center justify-center gap-2 px-4 text-center">
            <Bot size={20} strokeWidth={1.5} className="text-ink-3" />
            <p className="text-[14px] font-medium text-ink">No AI provider yet</p>
            <p className="max-w-[260px] text-[13px] leading-[1.6] text-ink-2">
              Add a key in Settings to chat with HAROUTER or another provider. Your open file is sent as context.
            </p>
          </div>
        )}
        {messages.map((m, i) => (
          <div
            key={i}
            className={cn(
              "max-w-[92%] whitespace-pre-wrap rounded-[10px] px-3 py-2 text-[13px] leading-[1.6]",
              m.role === "user" ? "ml-auto bg-night-raised text-ink" : "border border-line bg-night text-ink",
            )}
          >
            {m.content || (streaming && i === messages.length - 1 ? "…" : "")}
          </div>
        ))}
        {streaming && messages[messages.length - 1]?.role !== "assistant" && (
          <div className="flex items-center gap-2 text-[13px] text-ink-3">
            <Loader2 size={16} strokeWidth={1.5} className="animate-spin" /> Thinking…
          </div>
        )}
        {error && <p className="text-[13px] text-[#ff9c9c]">{error}</p>}
      </div>

      <div className="shrink-0 border-t border-line p-2">
        {active && (
          <p className="mb-2 flex items-center gap-1.5 truncate px-1 font-mono text-[12px] text-ink-3">
            <FileCode2 size={16} strokeWidth={1.5} /> context: {active.path}
          </p>
        )}
        <div className="flex items-end gap-2 rounded-[10px] border border-line-2 bg-night p-1.5 transition-colors focus-within:border-accent">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            rows={2}
            placeholder={providers.length ? "Ask about your code…" : "Configure a provider in Settings first"}
            disabled={providers.length === 0}
            className="min-h-9 flex-1 resize-none bg-transparent px-2 py-1.5 text-[14px] leading-[1.5] text-ink placeholder:text-ink-3 disabled:opacity-50"
          />
          {streaming ? (
            <button
              onClick={() => abortRef.current?.abort()}
              className="btn btn-primary h-8 w-8 shrink-0 px-0"
              aria-label="Stop"
            >
              <Square size={16} strokeWidth={1.5} />
            </button>
          ) : (
            <button
              onClick={send}
              disabled={!input.trim() || providers.length === 0}
              className="btn btn-primary h-8 w-8 shrink-0 px-0"
              aria-label="Send"
            >
              <ArrowUp size={16} strokeWidth={1.5} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
