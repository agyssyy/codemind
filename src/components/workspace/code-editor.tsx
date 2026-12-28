"use client";

import { useCallback, useEffect, useMemo, useRef } from "react";
import dynamic from "next/dynamic";
import { AnimatePresence, motion } from "framer-motion";
import { X, Circle } from "lucide-react";
import type { editor as MonacoEditor } from "monaco-editor";
import { api } from "@/lib/client-api";
import { useWorkspace, isDirty } from "@/lib/stores/workspace-store";
import { fileIcon, languageOf } from "@/lib/file-icons";
import { cn } from "@/lib/cn";

// Monaco is heavy: load it only when the editor actually renders.
const Monaco = dynamic(() => import("@monaco-editor/react"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center text-[12px] text-ink-2">Loading editor…</div>
  ),
});

export function CodeEditor({ projectId }: { projectId: string }) {
  const { openFiles, activePath, setActive, closeFile, updateContent, markSaved, setPreview } = useWorkspace();
  const active = openFiles.find((f) => f.path === activePath);
  const editorRef = useRef<MonacoEditor.IStandaloneCodeEditor | null>(null);

  const save = useCallback(
    async (path: string) => {
      const file = useWorkspace.getState().openFiles.find((f) => f.path === path);
      if (!file) return;
      try {
        await api(`/api/projects/${projectId}/files`, {
          method: "PUT",
          body: JSON.stringify({ path, content: file.content }),
        });
        markSaved(path);
      } catch {
        // Surfaced in the status bar via the unsaved dot staying visible.
      }
    },
    [projectId, markSaved],
  );

  const saveActive = useCallback(() => {
    if (activePath) save(activePath);
  }, [activePath, save]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        saveActive();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [saveActive]);

  const handleMount = useCallback(
    (editor: MonacoEditor.IStandaloneCodeEditor) => {
      editorRef.current = editor;
      editor.addCommand(2048 | 49, () => saveActive()); // CtrlCmd + S
    },
    [saveActive],
  );

  const path = active?.path;
  const content = active?.content ?? "";

  const onChange = useCallback(
    (value: string | undefined) => {
      if (!path) return;
      updateContent(path, value ?? "");
    },
    [path, updateContent],
  );

  const options = useMemo(
    () => ({
      fontSize: 13,
      fontFamily: "'Geist Mono', ui-monospace, Menlo, monospace",
      minimap: { enabled: false },
      smoothScrolling: true,
      cursorSmoothCaretAnimation: "on" as const,
      cursorBlinking: "smooth" as const,
      scrollBeyondLastLine: false,
      padding: { top: 12, bottom: 12 },
      renderLineHighlight: "line" as const,
      tabSize: 2,
      automaticLayout: true,
      wordWrap: "on" as const,
      bracketPairColorization: { enabled: true },
      guides: { bracketPairs: true },
    }),
    [],
  );

  return (
    <div className="flex h-full min-h-0 flex-col bg-night-deep">
      <div className="flex h-10 shrink-0 items-stretch overflow-x-auto border-b border-line bg-night-deep" role="tablist">
        <AnimatePresence initial={false}>
          {openFiles.map((f) => {
            const dirty = isDirty(f);
            const isActive = f.path === activePath;
            return (
              <motion.div
                key={f.path}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.12 }}
                role="tab"
                aria-selected={isActive}
                className={cn(
                  "group relative flex min-w-0 shrink-0 cursor-pointer items-center gap-1.5 border-r border-line px-3 text-[13px] text-ink-3 transition-colors hover:text-ink",
                  isActive && "bg-night text-ink",
                )}
                onClick={() => setActive(f.path)}
              >
                {isActive && <span className="absolute inset-x-0 top-0 h-[2px] bg-accent" />}
                {fileIcon(f.path.split("/").pop()!, 16)}
                <span className="max-w-[150px] truncate">{f.path.split("/").pop()}</span>
                {dirty && <Circle size={6} className="fill-accent text-accent" aria-label="Unsaved changes" />}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    if (dirty && !window.confirm(`Discard unsaved changes in ${f.path}?`)) return;
                    closeFile(f.path);
                  }}
                  className="rounded p-0.5 opacity-0 hover:bg-night-raised group-hover:opacity-100"
                  aria-label={`Close ${f.path}`}
                >
                  <X size={16} strokeWidth={1.5} />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
        <div className="ml-auto flex shrink-0 items-center gap-2 px-3">
          {active && (
            <span className="hidden text-[13px] text-ink-3 sm:block">
              {isDirty(active) ? "Unsaved · Ctrl+S" : "Saved"}
            </span>
          )}
        </div>
      </div>

      <div className="min-h-0 flex-1">
        {active ? (
          <Monaco
            height="100%"
            path={active.path}
            language={languageOf(active.path)}
            value={content}
            onChange={onChange}
            onMount={handleMount}
            options={options}
            beforeMount={(monaco) => {
              monaco.editor.defineTheme("codemind", {
                base: "vs-dark",
                inherit: true,
                rules: [
                  { token: "keyword", foreground: "7ea6ff" },
                  { token: "string", foreground: "7ee0b0" },
                  { token: "number", foreground: "e2b04a" },
                  { token: "comment", foreground: "6b7487" },
                  { token: "tag", foreground: "8fb8ff" },
                  { token: "attribute.name", foreground: "c39bf5" },
                  { token: "type.identifier", foreground: "ffd98a" },
                ],
                colors: {
                  "editor.background": "#07080d",
                  "editor.foreground": "#dfe6f3",
                  "editor.lineHighlightBackground": "#11141c",
                  "editorLineNumber.foreground": "#3a4256",
                  "editorLineNumber.activeForeground": "#a3a9b8",
                  "editorIndentGuide.background1": "#1d2230",
                  "editorCursor.foreground": "#eef0f5",
                  "editor.selectionBackground": "#3d7bff44",
                },
              });
            }}
            theme="codemind"
          />
        ) : (
          <EmptyEditor />
        )}
      </div>
    </div>
  );
}

function EmptyEditor() {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-1.5 px-6 text-center">
      <p className="text-[16px] font-medium text-ink-2">No file open</p>
      <p className="text-[14px] text-ink-3">Pick a file from the explorer to start editing.</p>
      <div className="mt-4 flex items-center gap-4 font-mono text-[12px] text-ink-3">
        <span>
          <kbd className="rounded-[6px] border border-line px-1.5 py-0.5 text-ink-2">Ctrl+S</kbd> save
        </span>
        <span>
          <kbd className="rounded-[6px] border border-line px-1.5 py-0.5 text-ink-2">Ctrl+P</kbd> search files
        </span>
      </div>
    </div>
  );
}
