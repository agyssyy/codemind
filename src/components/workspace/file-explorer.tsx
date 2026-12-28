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
              "group flex h-7 cursor-pointer select-none items-center gap-1.5 rounded-[6px] px-1.5 text-[13px] text-ink-2 transition-colors hover:bg-night-raised hover:text-ink",
              isActive && "bg-night-raised text-ink",
              dragOver === node.path && "ring-1 ring-accent",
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
      <div className="flex h-10 shrink-0 items-center justify-between border-b border-line bg-night-deep px-3">
        <span className="text-[13px] font-medium text-ink">Files</span>
        <div className="flex items-center gap-0.5">
          <button
            onClick={() => setCreating({ parent: "", kind: "file" })}
            className="rounded-[8px] p-1.5 text-ink-2 transition-colors hover:bg-night-raised hover:text-ink"
            title="New file"
          >
            <FilePlus2 size={16} strokeWidth={1.5} />
          </button>
          <button
            onClick={() => setCreating({ parent: "", kind: "directory" })}
            className="rounded-[8px] p-1.5 text-ink-2 transition-colors hover:bg-night-raised hover:text-ink"
            title="New folder"
          >
            <FolderPlus size={16} strokeWidth={1.5} />
          </button>
          <button
            onClick={refresh}
            className="rounded-[8px] p-1.5 text-ink-2 transition-colors hover:bg-night-raised hover:text-ink"
            title="Refresh"
          >
            <RefreshCw size={16} strokeWidth={1.5} className={cn(treeLoading && "animate-spin")} />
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
          <p className="px-2 py-6 text-center text-[13px] leading-[1.6] text-ink-3">
            This folder is empty. Create a file to start.
          </p>
        )}
        {renderNodes(tree, 0)}
        {renaming && (
          <p className="px-2 pt-2 text-[12px] text-ink-3">Renaming {renaming}…</p>
        )}
      </div>

      {error && (
        <div className="shrink-0 border-t border-line px-3 py-2 text-[13px] text-[#ff9c9c]">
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
            className="fixed z-50 w-44 overflow-hidden rounded-[10px] border border-line bg-panel py-1 text-[13px] shadow-[0_16px_40px_rgba(0,0,0,0.5)]"
            onClick={(e) => e.stopPropagation()}
          >
            {menu.entry?.type === "directory" && (
              <>
                <MenuItem icon={<FilePlus2 size={16} strokeWidth={1.5} />} onClick={() => { setCreating({ parent: menu.entry!.path, kind: "file" }); setExpanded((s) => new Set(s).add(menu.entry!.path)); setMenu(null); }}>
                  New file
                </MenuItem>
                <MenuItem icon={<FolderPlus size={16} strokeWidth={1.5} />} onClick={() => { setCreating({ parent: menu.entry!.path, kind: "directory" }); setExpanded((s) => new Set(s).add(menu.entry!.path)); setMenu(null); }}>
                  New folder
                </MenuItem>
              </>
            )}
            {menu.entry && (
              <>
                <MenuItem
                  icon={<PencilLine size={16} strokeWidth={1.5} />}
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
                  icon={<Copy size={16} strokeWidth={1.5} />}
                  onClick={() => {
                    navigator.clipboard?.writeText(menu.entry!.path);
                    setMenu(null);
                  }}
                >
                  Copy path
                </MenuItem>
                <MenuItem
                  icon={<Trash2 size={16} strokeWidth={1.5} />}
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
        "flex h-9 w-full items-center gap-2 px-3 text-left transition-colors hover:bg-night-raised",
        danger ? "text-[#ff8a8a]" : "text-ink",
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
        className="min-w-0 flex-1 rounded-[6px] border border-accent bg-night-deep px-1.5 py-0.5 font-mono text-[13px] text-ink"
        onKeyDown={(e) => {
          if (e.key === "Enter" && e.currentTarget.value.trim()) onSubmit(e.currentTarget.value.trim());
          if (e.key === "Escape") onCancel();
        }}
        onBlur={onCancel}
      />
    </div>
  );
}
