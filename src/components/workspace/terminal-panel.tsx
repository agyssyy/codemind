"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Terminal as XTerm } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import { WebLinksAddon } from "@xterm/addon-web-links";
import { ChevronDown, Maximize2, Minimize2, Plus, SendHorizonal, Trash2, X } from "lucide-react";
import { api } from "@/lib/client-api";
import { cn } from "@/lib/cn";

type CliId = "bash" | "opencode" | "claude" | "codex";

interface Session {
  id: string;
  cli: CliId;
}

const CLI_CHOICES: { id: CliId; label: string; hint: string }[] = [
  { id: "bash", label: "Shell", hint: "plain bash" },
  { id: "opencode", label: "opencode", hint: "installed" },
  { id: "claude", label: "Claude Code", hint: "installs on first use" },
  { id: "codex", label: "Codex", hint: "installs on first use" },
];

interface TermEntry {
  term: XTerm;
  fit: FitAddon;
  stream?: EventSource;
  retries?: number;
  // Input is queued and sent strictly one request at a time. Firing one POST
  // per keystroke lets them arrive out of order and scramble what you type.
  pending?: string;
  sending?: boolean;
}

// Terminals live outside React so a session keeps its screen and history when
// the panel is hidden, re-shown or another session is selected.
const terminals = new Map<string, TermEntry>();

interface ProjectTerminals {
  sessions: Session[];
  activeId: string | null;
  booted: boolean;
}
const projectTerminals = new Map<string, ProjectTerminals>();

export function TerminalPanel({
  projectId,
  fullscreen = false,
  onToggleFullscreen,
}: {
  projectId: string;
  fullscreen?: boolean;
  onToggleFullscreen?: () => void;
}) {
  if (!projectTerminals.has(projectId)) {
    projectTerminals.set(projectId, { sessions: [], activeId: null, booted: false });
  }
  const store = projectTerminals.get(projectId)!;
  const [sessions, setSessionsState] = useState<Session[]>(store.sessions);
  const [activeId, setActiveIdState] = useState<string | null>(store.activeId);
  const setSessions = useCallback(
    (updater: (prev: Session[]) => Session[]) => {
      setSessionsState((prev) => {
        const next = updater(prev);
        store.sessions = next;
        return next;
      });
    },
    [store],
  );
  const setActiveId = useCallback(
    (updater: string | null | ((cur: string | null) => string | null)) => {
      setActiveIdState((cur) => {
        const next = typeof updater === "function" ? updater(cur) : updater;
        store.activeId = next;
        return next;
      });
    },
    [store],
  );
  const [menuOpen, setMenuOpen] = useState(false);
  const [serverless, setServerless] = useState<boolean | null>(null);
  const [isMobile, setIsMobile] = useState(false);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api<{ serverless: boolean }>("/api/runtime")
      .then((d) => setServerless(d.serverless))
      .catch(() => setServerless(false));
  }, []);

  useEffect(() => {
    const mq = window.matchMedia("(pointer: coarse)");
    const apply = () => setIsMobile(mq.matches);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);


  const getTerminal = useCallback((id: string): TermEntry => {
    let entry = terminals.get(id);
    if (!entry) {
      const term = new XTerm({
        fontSize: window.innerWidth < 640 ? 12 : 13,
        fontFamily: "'Geist Mono', ui-monospace, Menlo, monospace",
        cursorBlink: true,
        scrollback: 5000,
        convertEol: true,
        // Mobile: let the browser scroll the page and keep taps reliable.
        smoothScrollDuration: 0,
        scrollOnUserInput: true,
        rightClickSelectsWord: true,
        theme: {
          background: "#07080d",
          foreground: "#eef0f5",
          cursor: "#eef0f5",
          cursorAccent: "#07080d",
          selectionBackground: "#3d7bff55",
          black: "#0b0d14",
          red: "#f07272",
          green: "#4cc38a",
          yellow: "#e2b04a",
          blue: "#6f9bff",
          magenta: "#c39bf5",
          cyan: "#5fc7d6",
          white: "#eef0f5",
          brightBlack: "#7a8296",
          brightRed: "#ff8a8a",
          brightGreen: "#62d49c",
          brightYellow: "#f0c56a",
          brightBlue: "#8fb3ff",
          brightMagenta: "#d4b3ff",
          brightCyan: "#7fd8e6",
          brightWhite: "#ffffff",
        },
      });
      const fit = new FitAddon();
      term.loadAddon(fit);
      term.loadAddon(new WebLinksAddon());
      entry = { term, fit };
      terminals.set(id, entry);
    }
    return entry;
  }, []);

  const flushInput = useCallback(async (id: string) => {
    const entry = terminals.get(id);
    if (!entry) return;
    if (entry.sending) return;
    if (!entry.pending) return;
    entry.sending = true;
    while (entry.pending) {
      const data = entry.pending;
      entry.pending = "";
      try {
        await fetch(`/api/terminal/${id}`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ data }),
        });
      } catch {
        // dropped: the next keystroke will retry the queue
      }
    }
    entry.sending = false;
  }, []);

  const sendInput = useCallback(
    (id: string, data: string) => {
      const entry = terminals.get(id);
      if (!entry) return;
      entry.pending = (entry.pending ?? "") + data;
      void flushInput(id);
    },
    [flushInput],
  );

  const attachStream = useCallback((id: string) => {
    const entry = terminals.get(id);
    if (!entry || entry.stream) return;
    const es = new EventSource(`/api/terminal/${id}/stream`);
    entry.stream = es;
    es.addEventListener("data", (ev) => {
      entry.term.write(JSON.parse((ev as MessageEvent).data) as string);
    });
    es.addEventListener("exit", () => {
      entry.term.write("\r\n\x1b[38;5;203m[process exited]\x1b[0m\r\n");
      es.close();
      entry.stream = undefined;
    });
  }, []);

  const spawn = useCallback(
    async (cli: CliId) => {
      try {
        const host = hostRef.current;
        // Rough character grid for the current screen; the exact size is
        // reported by xterm right after attach.
        const cols = host ? Math.max(20, Math.floor((host.clientWidth - 16) / 7.6)) : 80;
        const rows = host ? Math.max(5, Math.floor((host.parentElement?.clientHeight ?? 300) / 17)) : 24;
        const d = await api<{ session: { id: string } }>(`/api/projects/${projectId}/terminal`, {
          method: "POST",
          body: JSON.stringify({ cli, cols, rows }),
        });
        setSessions((prev) => [...prev, { id: d.session.id, cli }]);
        setActiveId(d.session.id);
        setMenuOpen(false);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Could not start terminal");
      }
    },
    [projectId],
  );

  useEffect(() => {
    if (serverless === null) return; // wait for the runtime check
    if (serverless) return; // serverless hosts cannot keep a shell alive
    if (store.booted || store.sessions.length > 0) {
      // Reattaching after a remount: keep the existing shells.
      setActiveId(store.activeId ?? store.sessions[0]?.id ?? null);
      return;
    }
    store.booted = true;
    spawn("bash");
  }, [spawn, store, setActiveId, serverless]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host || !activeId) return;
    const entry = getTerminal(activeId);
    // Reopen if the instance was never opened or its element was detached.
    if (!entry.term.element) {
      entry.term.open(host);
    } else {
      host.appendChild(entry.term.element);
    }
    // Streams reconnect themselves after the SSE server drops them.
    attachStream(activeId);
    const reportSize = () => {
      const { cols, rows } = entry.term;
      if (cols && rows) {
        fetch(`/api/terminal/${activeId}`, {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ cols, rows }),
        }).catch(() => {});
      }
    };
    requestAnimationFrame(() => {
      try {
        entry.fit.fit();
      } catch {}
      reportSize();
      entry.term.focus();
    });

    const input = entry.term.onData((data) => sendInput(activeId, data));
    let resizeTimer: ReturnType<typeof setTimeout> | undefined;
    const resize = () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        try {
          entry.fit.fit();
        } catch {}
        reportSize();
      }, 120);
    };
    const ro = new ResizeObserver(resize);
    ro.observe(host);

    return () => {
      clearTimeout(resizeTimer);
      ro.disconnect();
      input.dispose();
      // Detach only, and only if the element still belongs to this host:
      // the instance (and its scrollback) stays in the map.
      if (entry.term.element?.parentElement === host) entry.term.element.remove();
    };
  }, [activeId, attachStream, getTerminal, sendInput]);

  // Mobile sends messages through a plain input instead of the soft keyboard
  // fighting with xterm's key handling.
  function sendDraft() {
    if (!activeId || !draft) return;
    sendInput(activeId, draft + "\r");
    setDraft("");
  }

  async function killSession(id: string) {
    await fetch(`/api/terminal/${id}`, { method: "DELETE" }).catch(() => {});
    const entry = terminals.get(id);
    entry?.stream?.close();
    entry?.term.dispose();
    terminals.delete(id);
    setSessions((prev) => {
      const next = prev.filter((s) => s.id !== id);
      setActiveId((cur) => (cur === id ? next[0]?.id ?? null : cur));
      return next;
    });
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-night-deep">
      <div className="relative z-20 flex h-10 shrink-0 items-center gap-1 border-b border-line bg-night-deep px-2">
        <span className="mr-1 text-[13px] font-medium text-ink">Terminal</span>
        <div className="flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto">
          {sessions.map((s, i) => (
            <button
              key={s.id}
              onClick={() => setActiveId(s.id)}
              className={cn(
                "group flex h-7 shrink-0 items-center gap-1.5 rounded-[8px] px-2 text-[13px] text-ink-2 transition-colors hover:bg-night-raised hover:text-ink",
                activeId === s.id && "bg-night-raised text-ink",
              )}
            >
              {s.cli === "bash" ? `bash ${i + 1}` : s.cli}
              <span
                role="button"
                aria-label="Close terminal"
                onClick={(e) => {
                  e.stopPropagation();
                  killSession(s.id);
                }}
                className="rounded p-0.5 opacity-0 hover:bg-night-line group-hover:opacity-100"
              >
                <X size={16} strokeWidth={1.5} />
              </span>
            </button>
          ))}
        </div>

        {!serverless && (
          <div className="relative">
            <button
              onClick={() => setMenuOpen((v) => !v)}
              className="flex h-7 items-center gap-1 rounded-[8px] px-2 text-[13px] text-ink-2 transition-colors hover:bg-night-raised hover:text-ink"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
            >
              <Plus size={16} strokeWidth={1.5} /> New <ChevronDown size={16} strokeWidth={1.5} />
            </button>
            {menuOpen && (
              <div
                role="menu"
                className="absolute right-0 top-9 z-50 w-56 overflow-hidden rounded-[10px] border border-line bg-panel py-1 text-[13px] shadow-[0_16px_40px_rgba(0,0,0,0.5)]"
              >
                {CLI_CHOICES.map((c) => (
                  <button
                    key={c.id}
                    role="menuitem"
                    onClick={() => spawn(c.id)}
                    className="flex h-9 w-full items-center justify-between px-3 text-left text-ink-2 transition-colors hover:bg-night-raised hover:text-ink"
                  >
                    <span className="font-medium">{c.label}</span>
                    <span className="text-[12px] text-ink-3">{c.hint}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {onToggleFullscreen && (
          <button
            onClick={onToggleFullscreen}
            className="rounded-[8px] p-1.5 text-ink-2 transition-colors hover:bg-night-raised hover:text-ink"
            title={fullscreen ? "Restore layout" : "Maximize terminal"}
            aria-label={fullscreen ? "Restore layout" : "Maximize terminal"}
          >
            {fullscreen ? <Minimize2 size={16} strokeWidth={1.5} /> : <Maximize2 size={16} strokeWidth={1.5} />}
          </button>
        )}
        <button
          onClick={() => activeId && terminals.get(activeId)?.term.scrollPages(1)}
          className="rounded-[8px] p-1.5 text-ink-2 transition-colors hover:bg-night-raised hover:text-ink"
          title="Scroll up"
          aria-label="Scroll up"
        >
          <ChevronDown size={16} strokeWidth={1.5} className="rotate-180" />
        </button>
        <button
          onClick={() => activeId && terminals.get(activeId)?.term.scrollToBottom()}
          className="rounded-[8px] p-1.5 text-ink-2 transition-colors hover:bg-night-raised hover:text-ink"
          title="Scroll to bottom"
          aria-label="Scroll to bottom"
        >
          <ChevronDown size={16} strokeWidth={1.5} />
        </button>
        <button
          onClick={() => activeId && terminals.get(activeId)?.term.clear()}
          className="rounded-[8px] p-1.5 text-ink-2 transition-colors hover:bg-night-raised hover:text-ink"
          title="Clear"
          aria-label="Clear terminal"
        >
          <Trash2 size={16} strokeWidth={1.5} />
        </button>
      </div>

      <div className="relative min-h-0 flex-1">
        {serverless ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center">
            <p className="text-[14px] font-medium text-ink">The terminal needs the local CodeMind server</p>
            <p className="max-w-[360px] text-[13px] leading-[1.6] text-ink-2">
              This hosted copy runs serverless, so a shell cannot stay alive between requests. Run CodeMind on your
              own machine (<code className="font-mono text-[12px]">node server.mjs</code>) for the terminal,
              opencode, Claude Code and Codex.
            </p>
          </div>
        ) : (
          <div
            ref={hostRef}
            className="absolute inset-0 px-2 pb-1 pt-1"
            onClick={() => terminals.get(activeId ?? "")?.term.focus()}
          />
        )}
        {error && (
          <div className="absolute inset-x-3 bottom-3 rounded-[10px] border border-bad/30 bg-night-raised px-3 py-2 text-[13px] text-[#ff9c9c]">
            {error}
            <button onClick={() => setError(null)} className="ml-2 underline">
              Dismiss
            </button>
          </div>
        )}
      </div>

      {isMobile && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendDraft();
          }}
          className="flex shrink-0 items-center gap-1.5 border-t border-line bg-night-deep p-2"
        >
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Message the terminal…"
            enterKeyHint="send"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            className="field h-9 min-w-0 flex-1 text-[14px]"
          />
          <button
            type="submit"
            disabled={!draft}
            className="btn btn-primary h-9 w-9 shrink-0 px-0"
            aria-label="Send"
          >
            <SendHorizonal size={16} strokeWidth={1.5} />
          </button>
        </form>
      )}
    </div>
  );
}
