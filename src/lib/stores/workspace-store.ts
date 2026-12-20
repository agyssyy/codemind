"use client";

import { create } from "zustand";
import type { DevServerInfo, FileEntry } from "@/lib/client-api";

export interface OpenFile {
  path: string;
  content: string;
  saved: string;
  language?: string;
}

interface WorkspaceState {
  projectId: string | null;
  tree: FileEntry[];
  treeLoading: boolean;
  activePath: string | null;
  openFiles: OpenFile[];
  preview: DevServerInfo | null;
  terminalVisible: boolean;
  explorerVisible: boolean;
  previewVisible: boolean;

  setProject(id: string): void;
  setTree(tree: FileEntry[]): void;
  setTreeLoading(v: boolean): void;
  openFile(path: string, content: string): void;
  setActive(path: string): void;
  closeFile(path: string): void;
  updateContent(path: string, content: string): void;
  markSaved(path: string): void;
  renamePath(from: string, to: string): void;
  removePath(path: string): void;
  setPreview(server: DevServerInfo | null): void;
  toggleTerminal(): void;
  toggleExplorer(): void;
  togglePreview(): void;
  reset(): void;
}

const initial = {
  projectId: null,
  tree: [] as FileEntry[],
  treeLoading: false,
  activePath: null,
  openFiles: [] as OpenFile[],
  preview: null,
  terminalVisible: true,
  explorerVisible: true,
  previewVisible: true,
};

export const useWorkspace = create<WorkspaceState>((set) => ({
  ...initial,
  setProject: (id) => set({ projectId: id }),
  setTree: (tree) => set({ tree }),
  setTreeLoading: (treeLoading) => set({ treeLoading }),
  openFile: (path, content) =>
    set((s) => {
      const exists = s.openFiles.find((f) => f.path === path);
      if (exists) return { activePath: path };
      return { openFiles: [...s.openFiles, { path, content, saved: content }], activePath: path };
    }),
  setActive: (activePath) => set({ activePath }),
  closeFile: (path) =>
    set((s) => {
      const idx = s.openFiles.findIndex((f) => f.path === path);
      const openFiles = s.openFiles.filter((f) => f.path !== path);
      let activePath = s.activePath;
      if (activePath === path) activePath = openFiles[Math.max(0, idx - 1)]?.path ?? null;
      return { openFiles, activePath };
    }),
  updateContent: (path, content) =>
    set((s) => ({
      openFiles: s.openFiles.map((f) => (f.path === path ? { ...f, content } : f)),
    })),
  markSaved: (path) =>
    set((s) => ({
      openFiles: s.openFiles.map((f) => (f.path === path ? { ...f, saved: f.content } : f)),
    })),
  renamePath: (from, to) =>
    set((s) => ({
      openFiles: s.openFiles.map((f) =>
        f.path === from || f.path.startsWith(from + "/")
          ? { ...f, path: to + f.path.slice(from.length) }
          : f,
      ),
      activePath: s.activePath?.startsWith(from) ? to + s.activePath.slice(from.length) : s.activePath,
    })),
  removePath: (path) =>
    set((s) => ({
      openFiles: s.openFiles.filter((f) => f.path !== path && !f.path.startsWith(path + "/")),
      activePath:
        s.activePath && (s.activePath === path || s.activePath.startsWith(path + "/")) ? null : s.activePath,
    })),
  setPreview: (preview) => set({ preview }),
  toggleTerminal: () => set((s) => ({ terminalVisible: !s.terminalVisible })),
  toggleExplorer: () => set((s) => ({ explorerVisible: !s.explorerVisible })),
  togglePreview: () => set((s) => ({ previewVisible: !s.previewVisible })),
  reset: () => set(initial),
}));

export function isDirty(file: OpenFile | undefined): boolean {
  return !!file && file.content !== file.saved;
}
