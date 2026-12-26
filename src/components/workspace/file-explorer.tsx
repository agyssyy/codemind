"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ChevronRight,
  FilePlus2,
  FolderPlus,
  RefreshCw,
  Trash2,
  PencilLine,
  Copy,
} from "lucide-react";
import { api, FileEntry } from "@/lib/client-api";
import { useWorkspace } from "@/lib/stores/workspace-store";
import { fileIcon, folderIcon } from "@/lib/file-icons";
import { cn } from "@/lib/cn";

interface MenuState {
  x: number;
  y: number;
  entry: FileEntry | null;
}

export function FileExplorer({ projectId }: { projectId: string }) {
  const { tree, treeLoading, activePath, openFiles, setTree, setTreeLoading, openFile, removePath, renamePath } =
    useWorkspace();
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [menu, setMenu] = useState<MenuState | null>(null);
  const [creating, setCreating] = useState<{ parent: string; kind: "file" | "directory" } | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const dirtyPaths = useMemo(
    () => new Set(openFiles.filter((f) => f.content !== f.saved).map((f) => f.path)),
    [openFiles],
  );

  const refresh = useCallback(async () => {
    setTreeLoading(true);
    try {
      const d = await api<{ tree: FileEntry[] }>(`/api/projects/${projectId}/tree`);
      setTree(d.tree);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load files");
    } finally {
      setTreeLoading(false);
    }
  }, [projectId, setTree, setTreeLoading]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    const close = () => setMenu(null);
    window.addEventListener("click", close);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("click", close);
      window.removeEventListener("resize", close);
    };
  }, []);

  async function openEntry(entry: FileEntry) {
    if (entry.type === "directory") {
      setExpanded((prev) => {
        const next = new Set(prev);
        next.has(entry.path) ? next.delete(entry.path) : next.add(entry.path);
        return next;
      });
      return;
    }
    try {
      const d = await api<{ content: string }>(
        `/api/projects/${projectId}/files?path=${encodeURIComponent(entry.path)}`,
      );
      openFile(entry.path, d.content);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not open file");
    }
  }

  async function act(action: string, path: string, extra: Record<string, unknown> = {}) {
    try {
      await api(`/api/projects/${projectId}/files`, {
        method: "POST",
        body: JSON.stringify({ action, path, ...extra }),
      });
      if (action === "rename") renamePath(path, String(extra.to));
      if (action === "delete") removePath(path);
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "File operation failed");
    }
  }

  function onDrop(e: React.DragEvent, targetDir: FileEntry | null) {
    e.preventDefault();
    setDragOver(null);
    const from = e.dataTransfer.getData("text/codemind-path");
    if (!from) return;
    const dir = targetDir ? (targetDir.type === "directory" ? targetDir.path : targetDir.path.split("/").slice(0, -1).join("/")) : "";
    const name = from.split("/").pop()!;
    const to = dir ? `${dir}/${name}` : name;
    if (to !== from && !to.startsWith(from + "/")) act("rename", from, { to });
  }

  const renderNodes = (nodes: FileEntry[], depth: number): React.ReactNode =>
    nodes.map((node) => {
      const isOpen = expanded.has(node.path);
      const isActive = activePath === node.path;
      return (
        <div key={node.path}>
          <div
            role="treeitem"
            aria-expanded={node.type === "directory" ? isOpen : undefined}
            tabIndex={0}
            draggable
            onDragStart={(e) => e.dataTransfer.setData("text/codemind-path", node.path)}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(node.path);
            }}
            onDragLeave={() => setDragOver((d) => (d === node.path ? null : d))}
            onDrop={(e) => onDrop(e, node)}
            onClick={() => openEntry(node)}
            onKeyDown={(e) => e.key === "Enter" && openEntry(node)}
            onContextMenu={(e) => {
              e.preventDefault();
              setMenu({ x: e.clientX, y: e.clientY, entry: node });
            }}
            className={cn(
              "group flex h-[26px] cursor-pointer select-none items-center gap-1.5 rounded px-1.5 text-[12.5px] text-ink-2 hover:bg-panel hover:text-ink",
              isActive && "bg-accent/10 text-ink",
              dragOver === node.path && "ring-1 ring-accent/60",
            )}
            title={node.path}
          >
            <span style={{ width: depth * 12 }} />
            {node.type === "directory" ? (
              <>
                <ChevronRight size={12} className={cn("shrink-0 transition-transform", isOpen && "rotate-90")} />
                {folderIcon(isOpen)}
              </>
            ) : (
              <span className="w-3" />
            )}
            {node.type === "file" && fileIcon(node.name)}
            <span className="truncate">{node.name}</span>
            {dirtyPaths.has(node.path) && <span className="ml-auto size-1.5 shrink-0 rounded-full bg-accent" />}
          </div>
          {isOpen && node.children && <div>{renderNodes(node.children, depth + 1)}</div>}
        </div>
      );
    });

  return (
    <aside className="flex h-full min-h-0 w-full flex-col border-r border-line bg-bg-2">
      <div className="flex h-9 shrink-0 items-center justify-between border-b border-line px-3">
        <span className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-ink-2">Explorer</span>
        <div className="flex items-center gap-0.5">
          <button
            onClick={() => setCreating({ parent: "", kind: "file" })}
            className="rounded p-1 text-ink-2 hover:bg-panel hover:text-ink"
            title="New file"
          >
            <FilePlus2 size={13} />
          </button>
          <button
            onClick={() => setCreating({ parent: "", kind: "directory" })}
            className="rounded p-1 text-ink-2 hover:bg-panel hover:text-ink"
            title="New folder"
          >
            <FolderPlus size={13} />
          </button>
          <button
            onClick={refresh}
            className="rounded p-1 text-ink-2 hover:bg-panel hover:text-ink"
            title="Refresh"
          >
            <RefreshCw size={13} className={cn(treeLoading && "animate-spin")} />
          </button>
        </div>
      </div>

      <div
        className="min-h-0 flex-1 overflow-auto p-1.5"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => onDrop(e, null)}
        role="tree"
        aria-label="Project files"
      >
        {creating && (
          <InlineInput
            depth={0}
            placeholder={creating.kind === "file" ? "file name (e.g. src/app.ts)" : "folder name"}
            onCancel={() => setCreating(null)}
            onSubmit={async (value) => {
              const target = creating.parent ? `${creating.parent}/${value}` : value;
              await act(creating.kind === "file" ? "create" : "mkdir", target);
              setCreating(null);
            }}
          />
        )}
        {tree.length === 0 && !treeLoading && !creating && (
          <p className="px-2 py-6 text-center text-[11.5px] leading-relaxed text-ink-2">
            Workspace is empty.
            <br />
            Create a file to get started.
          </p>
        )}
        {renderNodes(tree, 0)}
        {renaming && (
          <p className="px-2 pt-2 text-[11px] text-ink-2">Renaming {renaming} via context menu…</p>
        )}
      </div>

      {error && (
        <div className="shrink-0 border-t border-line px-3 py-2 text-[11px] text-red-400">
          {error}
          <button onClick={() => setError(null)} className="ml-2 underline">
            dismiss
          </button>
        </div>
      )}

      <AnimatePresence>
        {menu && (
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.08 }}
            style={{ left: menu.x, top: menu.y }}
            className="fixed z-50 w-44 overflow-hidden rounded-lg border border-white/80 bg-white/85 py-1 text-[12px] shadow-[0_20px_50px_-15px_rgba(30,80,160,0.35)] backdrop-blur-xl"
            onClick={(e) => e.stopPropagation()}
          >
            {menu.entry?.type === "directory" && (
              <>
                <MenuItem icon={<FilePlus2 size={12} />} onClick={() => { setCreating({ parent: menu.entry!.path, kind: "file" }); setExpanded((s) => new Set(s).add(menu.entry!.path)); setMenu(null); }}>
                  New file
                </MenuItem>
                <MenuItem icon={<FolderPlus size={12} />} onClick={() => { setCreating({ parent: menu.entry!.path, kind: "directory" }); setExpanded((s) => new Set(s).add(menu.entry!.path)); setMenu(null); }}>
                  New folder
                </MenuItem>
              </>
            )}
            {menu.entry && (
              <>
                <MenuItem
                  icon={<PencilLine size={12} />}
                  onClick={async () => {
                    const entry = menu.entry!;
                    const to = window.prompt("Rename to", entry.path);
                    setMenu(null);
                    if (to?.trim() && to !== entry.path) await act("rename", entry.path, { to: to.trim() });
                  }}
                >
                  Rename
                </MenuItem>
                <MenuItem
                  icon={<Copy size={12} />}
                  onClick={() => {
                    navigator.clipboard?.writeText(menu.entry!.path);
                    setMenu(null);
                  }}
                >
                  Copy path
                </MenuItem>
                <MenuItem
                  icon={<Trash2 size={12} />}
                  danger
                  onClick={async () => {
                    const entry = menu.entry!;
                    setMenu(null);
                    if (window.confirm(`Delete ${entry.name}?`)) await act("delete", entry.path);
                  }}
                >
                  Delete
                </MenuItem>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </aside>
  );
}

function MenuItem({
  icon,
  children,
  onClick,
  danger,
}: {
  icon: React.ReactNode;
  children: React.ReactNode;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-2 px-3 py-1.5 text-left hover:bg-panel",
        danger ? "text-red-400" : "text-ink",
      )}
    >
      {icon}
      {children}
    </button>
  );
}

function InlineInput({
  depth,
  placeholder,
  onSubmit,
  onCancel,
}: {
  depth: number;
  placeholder: string;
  onSubmit: (value: string) => void | Promise<void>;
  onCancel: () => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    ref.current?.focus();
  }, []);
  return (
    <div className="flex h-[26px] items-center gap-1.5 px-1.5" style={{ marginLeft: depth * 12 }}>
      <input
        ref={ref}
        placeholder={placeholder}
        className="min-w-0 flex-1 rounded border border-accent bg-bg px-1.5 py-0.5 font-mono text-[11.5px] text-ink"
        onKeyDown={(e) => {
          if (e.key === "Enter" && e.currentTarget.value.trim()) onSubmit(e.currentTarget.value.trim());
          if (e.key === "Escape") onCancel();
        }}
        onBlur={onCancel}
      />
    </div>
  );
}
