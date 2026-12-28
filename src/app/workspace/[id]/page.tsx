"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useParams } from "next/navigation";
import Link from "next/link";
import { motion } from "framer-motion";
import { Bot, ChevronLeft, Cloud, Files, FolderTree, MonitorPlay, PanelRight, TerminalSquare, X } from "lucide-react";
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

function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const apply = () => setMatches(mq.matches);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [query]);
  return matches;
}

type SideTab = "preview" | "ai";
type MobileOverlay = "files" | "side" | null;

export default function WorkspacePage() {
  const params = useParams<{ id: string }>();
  const projectId = params.id;
  const [project, setProjectData] = useState<Project | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [sideTab, setSideTab] = useState<SideTab>("preview");
  const [termFullscreen, setTermFullscreen] = useState(false);
  const [overlay, setOverlay] = useState<MobileOverlay>(null);
  const { terminalVisible, previewVisible, toggleTerminal, togglePreview, reset, setProject } = useWorkspace();

  const isNarrowExplorer = useMediaQuery("(max-width: 767px)");
  const isNarrowSide = useMediaQuery("(max-width: 1023px)");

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

  // Landscape phone: the terminal takes the whole screen automatically.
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

  const sidePanel = (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex h-10 shrink-0 items-center gap-1 border-b border-line bg-night-deep px-2">
        <SideTabButton active={sideTab === "preview"} onClick={() => setSideTab("preview")} icon={<MonitorPlay size={16} strokeWidth={1.5} />}>
          Preview
        </SideTabButton>
        <SideTabButton active={sideTab === "ai"} onClick={() => setSideTab("ai")} icon={<Bot size={16} strokeWidth={1.5} />}>
          Assistant
        </SideTabButton>
        {isNarrowSide && (
          <button
            onClick={() => setOverlay(null)}
            className="ml-auto rounded-full p-1.5 text-ink-2 hover:bg-bg-2 hover:text-ink"
            aria-label="Close panel"
          >
            <X size={14} />
          </button>
        )}
      </div>
      <div className="min-h-0 flex-1">{sideTab === "preview" ? <PreviewPanel projectId={projectId} /> : <AiPanel />}</div>
    </div>
  );

  return (
    <div className="night flex h-dvh flex-col overflow-hidden">
      <header className="flex h-12 shrink-0 items-center gap-1.5 border-b border-line bg-night-deep px-3 text-night-ink sm:gap-3">
        <Link
          href="/projects"
          className="flex h-8 items-center gap-1 rounded-[8px] px-2 text-[13px] text-ink-2 transition-colors hover:bg-night-raised hover:text-ink"
        >
          <ChevronLeft size={16} strokeWidth={1.5} />
          <span className="hidden sm:inline">Projects</span>
        </Link>
        <span className="hidden items-center gap-2 sm:flex">
          <span className="grid size-6 place-items-center rounded-[6px] bg-night-ink text-night-deep">
            <Cloud size={14} strokeWidth={2} />
          </span>
        </span>
        <span className="min-w-0 truncate text-[13px] font-semibold text-white">{project?.name ?? "…"}</span>
        <span className="hidden text-[13px] text-ink-3 sm:inline">workspace</span>

        <div className="ml-auto flex items-center gap-1">
          <ToolbarToggle
            active={overlay === "files"}
            onClick={() => setOverlay(overlay === "files" ? null : "files")}
            label="Files"
            mobileOnly
          >
            <Files size={16} strokeWidth={1.5} />
          </ToolbarToggle>
          <ToolbarToggle active={terminalVisible} onClick={toggleTerminal} label="Terminal">
            <TerminalSquare size={16} strokeWidth={1.5} />
          </ToolbarToggle>
          {isNarrowSide ? (
            <ToolbarToggle
              active={overlay === "side"}
              onClick={() => setOverlay(overlay === "side" ? null : "side")}
              label="Preview"
            >
              <PanelRight size={16} strokeWidth={1.5} />
            </ToolbarToggle>
          ) : (
            <ToolbarToggle active={previewVisible} onClick={togglePreview} label="Side panel">
              <PanelRight size={16} strokeWidth={1.5} />
            </ToolbarToggle>
          )}
        </div>
      </header>

      <div className="relative flex min-h-0 flex-1">
        {!isNarrowExplorer && (
          <>
            <div style={{ width: explorerWidth }} className="shrink-0">
              <FileExplorer projectId={projectId} />
            </div>
            <div
              onMouseDown={explorerDrag.onMouseDown}
              className={cn("w-1 shrink-0 cursor-col-resize bg-line hover:bg-accent/60", explorerDrag.dragging && "bg-accent")}
              role="separator"
              aria-orientation="vertical"
            />
          </>
        )}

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
                  className={cn("h-1 shrink-0 cursor-row-resize bg-line hover:bg-accent/60", termDrag.dragging && "bg-accent")}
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

        {!isNarrowSide && previewVisible && (
          <motion.div
            key="side"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.15 }}
            className="flex shrink-0 overflow-hidden"
          >
            <div
              onMouseDown={previewDrag.onMouseDown}
              className={cn("w-1 shrink-0 cursor-col-resize bg-line hover:bg-accent/60", previewDrag.dragging && "bg-accent")}
              role="separator"
              aria-orientation="vertical"
            />
            <div style={{ width: previewWidth }} className="flex shrink-0 flex-col">
              {sidePanel}
            </div>
          </motion.div>
        )}
      </div>

      {/* Phone: file explorer as a left drawer */}
      {isNarrowExplorer && overlay === "files" && (
        <div className="fixed inset-0 z-40 flex">
          <div className="flex w-[78vw] max-w-[300px] flex-col border-r border-line bg-bg">
            <div className="flex h-10 shrink-0 items-center justify-between border-b border-line bg-night-deep px-3">
              <span className="text-[13px] font-medium text-ink">Files</span>
              <button
                onClick={() => setOverlay(null)}
                className="rounded-md p-1.5 text-ink-2 transition-colors hover:bg-night-raised hover:text-ink"
                aria-label="Close files"
              >
                <X size={16} strokeWidth={1.5} />
              </button>
            </div>
            <div className="min-h-0 flex-1">
              <FileExplorer projectId={projectId} />
            </div>
          </div>
          <button className="flex-1 bg-[#07080d]/55" aria-label="Close files" onClick={() => setOverlay(null)} />
        </div>
      )}

      {/* Phone / tablet: preview + AI as a full-screen overlay */}
      {isNarrowSide && overlay === "side" && (
        <div className="fixed inset-0 z-40 flex flex-col bg-bg">{sidePanel}</div>
      )}

      <footer className="flex h-7 shrink-0 items-center gap-3 border-t border-line bg-night-deep px-3 font-mono text-[11px] text-ink-3">
        <span className="flex items-center gap-1.5">
          <FolderTree size={16} strokeWidth={1.5} /> {projectId.slice(0, 12)}
        </span>
        <span className="ml-auto">CodeMind</span>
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
        "flex h-8 items-center gap-1.5 rounded-[8px] px-2.5 text-[13px] transition-colors",
        active ? "bg-night-raised text-ink" : "text-ink-2 hover:bg-night-raised hover:text-ink",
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
  mobileOnly,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  children: React.ReactNode;
  mobileOnly?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "flex h-8 items-center gap-1.5 rounded-[8px] px-2.5 text-[13px] transition-colors",
        active ? "bg-night-raised text-ink" : "text-ink-2 hover:bg-night-raised hover:text-ink",
        mobileOnly && "md:hidden",
      )}
    >
      {children}
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}
