"use client";

import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  ExternalLink,
  Maximize2,
  Minimize2,
  Monitor,
  Play,
  RotateCw,
  Smartphone,
  Square,
  Tablet,
} from "lucide-react";
import { api, DevServerInfo } from "@/lib/client-api";
import { useWorkspace } from "@/lib/stores/workspace-store";
import { cn } from "@/lib/cn";

type Viewport = "desktop" | "tablet" | "mobile";

const viewportSize: Record<Viewport, { w: number | null; label: string }> = {
  desktop: { w: null, label: "Desktop" },
  tablet: { w: 820, label: "Tablet" },
  mobile: { w: 400, label: "Mobile" },
};

export function PreviewPanel({ projectId }: { projectId: string }) {
  const { preview, setPreview } = useWorkspace();
  const [viewport, setViewport] = useState<Viewport>("desktop");
  const [fullscreen, setFullscreen] = useState(false);
  const [nonce, setNonce] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [command, setCommand] = useState("");
  const [savingCmd, setSavingCmd] = useState(false);

  const refreshStatus = useCallback(async () => {
    try {
      const d = await api<{ server: DevServerInfo | null }>(`/api/projects/${projectId}/devserver`);
      setPreview(d.server);
    } catch {}
  }, [projectId, setPreview]);

  useEffect(() => {
    refreshStatus();
    api<{ project: { settings: string } }>(`/api/projects/${projectId}`)
      .then((d) => {
        try {
          const s = JSON.parse(d.project.settings || "{}") as { devCommand?: string };
          setCommand(s.devCommand ?? "");
        } catch {}
      })
      .catch(() => {});
  }, [projectId, refreshStatus]);

  async function saveCommand(value: string) {
    setCommand(value);
    setSavingCmd(true);
    try {
      await api(`/api/projects/${projectId}`, {
        method: "PATCH",
        body: JSON.stringify({ settings: { devCommand: value } }),
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save dev command");
    } finally {
      setSavingCmd(false);
    }
  }

  useEffect(() => {
    if (preview?.status !== "starting") return;
    const t = setInterval(refreshStatus, 1500);
    return () => clearInterval(t);
  }, [preview?.status, refreshStatus]);

  async function start() {
    setBusy(true);
    setError(null);
    try {
      // Use the dev command currently in the field (save it first if changed).
      const d = await api<{ server: DevServerInfo }>(`/api/projects/${projectId}/devserver`, {
        method: "POST",
        body: JSON.stringify(command.trim() ? { command: command.trim() } : {}),
      });
      setPreview(d.server);
      setNonce((n) => n + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not start dev server");
    } finally {
      setBusy(false);
    }
  }

  async function stop() {
    await api(`/api/projects/${projectId}/devserver`, { method: "DELETE" }).catch(() => {});
    await refreshStatus();
  }

  const running = preview && preview.status !== "stopped" && preview.status !== "error";
  // On Vercel/serverless the dev server's own port is not reachable from the
  // browser (no outbound/inbound networking), so serve the preview through the
  // same-origin proxy at /api/projects/[id]/preview. Locally (and when
  // self-hosted) go straight to the dev server's port so HMR websockets and
  // absolute asset paths work natively.
  const host = typeof window !== "undefined" ? window.location.hostname : "localhost";
  const previewUrl = process.env.VERCEL
    ? `/api/projects/${projectId}/preview/`
    : preview
      ? `http://${host}:${preview.port}/`
      : "#";
  const size = viewportSize[viewport];

  const body = (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex h-9 shrink-0 items-center gap-1.5 border-b border-line bg-bg-2 px-2">
        <span className="mr-1 hidden text-[10.5px] font-semibold uppercase tracking-[0.14em] text-ink-2 sm:block">
          Preview
        </span>
        <span
          className={cn(
            "flex items-center gap-1.5 rounded-full border border-line px-2 py-0.5 text-[10.5px]",
            preview?.status === "running"
              ? "text-accent-2"
              : preview?.status === "error"
                ? "text-red-400"
                : "text-ink-2",
          )}
          title={preview?.error ?? preview?.command}
        >
          <span
            className={cn(
              "size-1.5 rounded-full",
              preview?.status === "running"
                ? "bg-accent-2"
                : preview?.status === "starting"
                  ? "animate-pulse bg-yellow-300"
                  : preview?.status === "error"
                    ? "bg-red-400"
                    : "bg-ink-2/50",
            )}
          />
          {preview?.status ?? "stopped"}
          {preview && <span className="hidden font-mono md:inline">:{preview.port}</span>}
        </span>

        <div className="ml-auto flex items-center gap-0.5">
          <div className="mr-1 flex items-center rounded border border-line">
            {(Object.keys(viewportSize) as Viewport[]).map((v) => {
              const Icon = v === "desktop" ? Monitor : v === "tablet" ? Tablet : Smartphone;
              return (
                <button
                  key={v}
                  onClick={() => setViewport(v)}
                  className={cn("p-1 text-ink-2 hover:text-ink", viewport === v && "bg-panel text-accent")}
                  title={viewportSize[v].label}
                  aria-label={viewportSize[v].label}
                >
                  <Icon size={12} />
                </button>
              );
            })}
          </div>
          {running ? (
            <IconButton onClick={stop} title="Stop dev server">
              <Square size={12} />
            </IconButton>
          ) : (
            <IconButton onClick={start} title="Start dev server" disabled={busy}>
              <Play size={12} />
            </IconButton>
          )}
          <IconButton onClick={() => setNonce((n) => n + 1)} title="Reload preview">
            <RotateCw size={12} />
          </IconButton>
          <IconButton onClick={() => setFullscreen((f) => !f)} title="Toggle fullscreen">
            {fullscreen ? <Minimize2 size={12} /> : <Maximize2 size={12} />}
          </IconButton>
          <a
            href={running ? previewUrl : undefined}
            target="_blank"
            rel="noreferrer"
            aria-disabled={!running}
            className={cn("p-1 text-ink-2 hover:text-ink", !running && "pointer-events-none opacity-40")}
            title="Open preview in new tab"
          >
            <ExternalLink size={12} />
          </a>
        </div>
      </div>

      <div className="relative min-h-0 flex-1 overflow-hidden bg-bg-2 p-2">
        {running ? (
          <motion.div
            key={viewport}
            initial={{ opacity: 0.6, scale: 0.995 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.18 }}
            className="mx-auto h-full overflow-hidden rounded-md border border-line bg-white shadow-[0_16px_50px_-18px_rgba(30,80,160,0.3)]"
            style={{ maxWidth: size.w ?? "100%" }}
          >
            <iframe
              key={`${nonce}-${preview?.port}`}
              src={previewUrl}
              title="Application preview"
              className="h-full w-full border-0 bg-white"
              sandbox="allow-scripts allow-same-origin allow-forms allow-modals allow-popups"
            />
          </motion.div>
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
            <p className="text-[13px] font-medium text-ink-2">
              {preview?.status === "error" ? "Dev server crashed" : "Dev server is not running"}
            </p>
            {preview?.error && (
              <pre className="max-h-32 max-w-full overflow-auto rounded border border-red-400/30 bg-red-400/5 p-2 text-left text-[10.5px] text-red-300">
                {preview.error}
              </pre>
            )}
            <p className="max-w-[260px] text-[11.5px] leading-relaxed text-ink-2/70">
              Start the dev server to see your app live. Make sure dependencies are installed first.
            </p>
            <button
              onClick={start}
              disabled={busy}
              className="glass-button mt-1 flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-semibold"
            >
              <Play size={12} /> {busy ? "Starting…" : "Start dev server"}
            </button>
            {error && <p className="text-[11.5px] text-red-400">{error}</p>}
          </div>
        )}
      </div>
    </div>
  );

  if (fullscreen) {
    return <div className="fixed inset-0 z-50 bg-bg">{body}</div>;
  }
  return <div className="h-full min-h-0">{body}</div>;
}

function IconButton({
  children,
  onClick,
  title,
  disabled,
}: {
  children: React.ReactNode;
  onClick: () => void;
  title: string;
  disabled?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      title={title}
      aria-label={title}
      disabled={disabled}
      className="rounded p-1 text-ink-2 hover:bg-panel hover:text-ink disabled:opacity-40"
    >
      {children}
    </button>
  );
}
