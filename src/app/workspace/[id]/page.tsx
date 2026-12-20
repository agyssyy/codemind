"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import Link from "next/link";
import { Bot, ChevronLeft, FolderTree, MonitorPlay, PanelRight, TerminalSquare } from "lucide-react";
import { api, Project } from "@/lib/client-api";
import { useWorkspace } from "@/lib/stores/workspace-store";
import { FileExplorer } from "@/components/workspace/file-explorer";
import { CodeEditor } from "@/components/workspace/code-editor";
import { AiPanel } from "@/components/workspace/ai-panel";
// xterm touches `self` at import time, so the terminal is client-only.
const TerminalPanel = dynamic(() => import("@/components/workspace/terminal-panel").then((m) => m.TerminalPanel), {
  ssr: false,
  loading: () => <div className="flex h-full items-center justify-center bg-bg text-[12px] text-ink-2">Loading terminal…</div>,
});
import { PreviewPanel } from "@/components/workspace/preview-panel";
import { cn } from "@/lib/cn";

function useDrag(onDelta: (dx: number) => void) {
  const [dragging, setDragging] = useState(false);
  const start = useRef(0);
  const onMouseDown = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      start.current = e.clientX;
      setDragging(true);
      const move = (ev: MouseEvent) => onDelta(ev.clientX - start.current);
      const up = () => {
        setDragging(false);
        window.removeEventListener("mousemove", move);
        window.removeEventListener("mouseup", up);
      };
      window.addEventListener("mousemove", move);
      window.addEventListener("mouseup", up);
    },
    [onDelta],
  );
  return { dragging, onMouseDown };
}

type SideTab = "preview" | "ai";

export default function WorkspacePage() {
  const params = useParams<{ id: string }>();
  const projectId = params.id;
  const [project, setProjectData] = useState<Project | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [sideTab, setSideTab] = useState<SideTab>("preview");
  const [termFullscreen, setTermFullscreen] = useState(false);
  const { terminalVisible, previewVisible, toggleTerminal, togglePreview, reset, setProject } = useWorkspace();

  const [terminalHeight, setTerminalHeight] = useState(220);
  const [previewWidth, setPreviewWidth] = useState(420);
  const [explorerWidth, setExplorerWidth] = useState(240);

  useEffect(() => {
    reset();
    setProject(projectId);
    api<{ project: Project }>(`/api/projects/${projectId}`)
      .then((d) => setProjectData(d.project))
      .catch(() => setNotFound(true));
  }, [projectId, reset, setProject]);

  useEffect(() => {
    const mq = window.matchMedia("(orientation: landscape) and (max-height: 520px)");
    const apply = () => setTermFullscreen(mq.matches);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  const termDrag = useDrag((dy) => setTerminalHeight((h) => Math.min(Math.max(h - dy, 100), window.innerHeight - 200)));
  const previewDrag = useDrag((dx) => setPreviewWidth((w) => Math.min(Math.max(w - dx, 260), window.innerWidth - 480)));
  const explorerDrag = useDrag((dx) => setExplorerWidth((w) => Math.min(Math.max(w + dx, 180), 400)));

  if (notFound) {
    return (
      <div className="grid h-dvh place-items-center">
        <div className="text-center">
          <p className="text-[15px] font-medium">Project not found</p>
          <Link href="/projects" className="mt-2 inline-block text-[12px] text-accent hover:underline">
            Back to projects
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-bg">
      <header className="flex h-11 shrink-0 items-center gap-3 border-b border-line bg-white/80 px-3 backdrop-blur-xl">
        <Link href="/projects" className="flex items-center gap-1 rounded-full px-2 py-1 text-[12px] text-ink-2 hover:bg-bg-2 hover:text-ink">
          <ChevronLeft size={14} /> Projects
        </Link>
        <span className="text-[13px] font-semibold">{project?.name ?? "…"}</span>
        <span className="chip">workspace</span>

        <div className="ml-auto flex items-center gap-1">
          <ToolbarToggle active={terminalVisible} onClick={toggleTerminal} label="Terminal">
            <TerminalSquare size={13} />
          </ToolbarToggle>
          <ToolbarToggle active={previewVisible} onClick={togglePreview} label="Side panel">
            <PanelRight size={13} />
          </ToolbarToggle>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        <div style={{ width: explorerWidth }} className="hidden shrink-0 md:block">
          <FileExplorer projectId={projectId} />
        </div>
        <div
          onMouseDown={explorerDrag.onMouseDown}
          className={cn("hidden w-1 shrink-0 cursor-col-resize bg-line/60 hover:bg-accent/60 md:block", explorerDrag.dragging && "bg-accent")}
          role="separator"
          aria-orientation="vertical"
        />

        <div className="flex min-w-0 flex-1 flex-col">
          <div className="min-h-0 flex-1">
            <CodeEditor projectId={projectId} />
          </div>
          {terminalVisible && (
            <div
              className={cn(
                "flex shrink-0 flex-col",
                // Fullscreen only restyles this container: the terminal is never
                // unmounted, so its xterm instance, sessions and scrollback stay.
                termFullscreen ? "fixed inset-0 z-50 bg-bg" : "",
              )}
              style={termFullscreen ? undefined : { height: terminalHeight + 4 }}
            >
              {!termFullscreen && (
                <div
                  onMouseDown={termDrag.onMouseDown}
                  className={cn("h-1 shrink-0 cursor-row-resize bg-line/60 hover:bg-accent/60", termDrag.dragging && "bg-accent")}
                  role="separator"
                  aria-orientation="horizontal"
                />
              )}
              <div className="min-h-0 flex-1">
                <TerminalPanel
                  projectId={projectId}
                  fullscreen={termFullscreen}
                  onToggleFullscreen={() => setTermFullscreen((v) => !v)}
                />
              </div>
            </div>
          )}
        </div>

        <AnimatePresence initial={false}>
          {previewVisible && (
            <motion.div
              key="side"
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: previewWidth + 4, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={{ type: "spring", stiffness: 380, damping: 40 }}
              className="hidden shrink-0 overflow-hidden lg:flex"
            >
              <div
                onMouseDown={previewDrag.onMouseDown}
                className={cn("w-1 shrink-0 cursor-col-resize bg-line/60 hover:bg-accent/60", previewDrag.dragging && "bg-accent")}
                role="separator"
                aria-orientation="vertical"
              />
              <div style={{ width: previewWidth }} className="flex shrink-0 flex-col">
                <div className="flex h-9 shrink-0 items-center gap-1 border-b border-line bg-white/70 px-2 backdrop-blur-xl">
                  <SideTabButton active={sideTab === "preview"} onClick={() => setSideTab("preview")} icon={<MonitorPlay size={12} />}>
                    Preview
                  </SideTabButton>
                  <SideTabButton active={sideTab === "ai"} onClick={() => setSideTab("ai")} icon={<Bot size={12} />}>
                    AI
                  </SideTabButton>
                </div>
                <div className="min-h-0 flex-1">{sideTab === "preview" ? <PreviewPanel projectId={projectId} /> : <AiPanel />}</div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <footer className="flex h-6 shrink-0 items-center gap-3 border-t border-line bg-white/80 px-3 font-mono text-[10.5px] text-ink-2">
        <span className="flex items-center gap-1">
          <FolderTree size={10} /> {projectId.slice(0, 12)}
        </span>
        <span className="ml-auto">CodeMind workspace</span>
      </footer>
    </div>
  );
}

function SideTabButton({
  active,
  onClick,
  icon,
  children,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] transition",
        active ? "bg-accent/10 text-accent-2" : "text-ink-2 hover:bg-bg-2 hover:text-ink",
      )}
    >
      {icon}
      {children}
    </button>
  );
}

function ToolbarToggle({
  active,
  onClick,
  label,
  children,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] transition",
        active ? "bg-accent/10 text-accent-2" : "text-ink-2 hover:bg-bg-2 hover:text-ink",
      )}
    >
      {children}
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}
