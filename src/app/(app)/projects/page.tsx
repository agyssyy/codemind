"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, FolderCode, Pencil, Plus, Trash2 } from "lucide-react";
import { api, Project } from "@/lib/client-api";
import { NewProjectDialog } from "@/components/new-project-dialog";

function fmt(iso: string) {
  return new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export default function ProjectsPage() {
  const [projects, setProjects] = useState<Project[] | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    try {
      const d = await api<{ projects: Project[] }>("/api/projects");
      setProjects(d.projects);
    } catch {
      setProjects([]);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function rename(p: Project) {
    const name = window.prompt("Rename project", p.name);
    if (!name?.trim()) return;
    await api(`/api/projects/${p.id}`, { method: "PATCH", body: JSON.stringify({ name: name.trim() }) }).catch((e) =>
      setError(e.message),
    );
    setMenuFor(null);
    load();
  }

  async function remove(p: Project) {
    if (!window.confirm(`Delete “${p.name}” and all of its files?`)) return;
    await api(`/api/projects/${p.id}`, { method: "DELETE" }).catch((e) => setError(e.message));
    setMenuFor(null);
    load();
  }

  return (
    <div className="mx-auto max-w-6xl px-4 pb-28 pt-10 sm:px-6 sm:pb-16">
      <div className="flex flex-wrap items-end justify-between gap-6 pb-8">
        <div>
          <h1 className="text-[32px] font-medium leading-tight tracking-[-0.03em] text-ink">Projects</h1>
          <p className="mt-2 max-w-[32rem] text-[16px] leading-[1.6] text-ink-2">
            Each project is a directory on disk with its own shell, preview and files. Only your account can open
            them.
          </p>
        </div>
        <button onClick={() => setDialogOpen(true)} className="btn btn-primary">
          <Plus size={16} strokeWidth={1.5} /> New project
        </button>
      </div>

      {error && <p className="mb-4 text-[13px] text-bad">{error}</p>}

      {projects === null ? (
        <div className="border-t border-line">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-16 border-b border-line" />
          ))}
        </div>
      ) : projects.length === 0 ? (
        <div className="flex flex-col items-start gap-4 border-t border-line py-12">
          <span className="grid size-10 place-items-center rounded-[10px] bg-bg-2 text-ink-2">
            <FolderCode size={16} strokeWidth={1.5} />
          </span>
          <div>
            <p className="text-[16px] font-medium text-ink">No projects yet</p>
            <p className="mt-1 max-w-[28rem] text-[14px] leading-[1.6] text-ink-2">
              Create one and you get an empty workspace, a terminal and a preview waiting for your first file.
            </p>
          </div>
          <button onClick={() => setDialogOpen(true)} className="btn btn-primary btn-sm">
            New project
          </button>
        </div>
      ) : (
        <>
          <div className="grid h-9 grid-cols-[36px_1fr_auto] items-center gap-4 border-y border-line px-1 text-[12px] text-ink-3 sm:grid-cols-[36px_1fr_160px_170px_64px]">
            <span className="hidden sm:block">#</span>
            <span>Name</span>
            <span className="hidden sm:block">Type</span>
            <span className="hidden sm:block">Updated</span>
            <span className="hidden text-right sm:block">Open</span>
          </div>
          <ol>
            {projects.map((p, i) => (
              <li key={p.id} className="relative grid h-16 grid-cols-[36px_1fr_auto] items-center gap-4 border-b border-line px-1 transition-colors hover:bg-panel sm:grid-cols-[36px_1fr_160px_170px_64px]">
                <Link href={`/workspace/${p.id}`} className="absolute inset-0" aria-label={`Open ${p.name}`} />
                <span className="font-mono text-[12px] text-ink-3 tabular-nums">{String(i + 1).padStart(2, "0")}</span>
                <span className="min-w-0 truncate text-[16px] font-medium tracking-[-0.01em] text-ink">{p.name}</span>
                <span className="hidden text-[13px] text-ink-3 sm:block">workspace</span>
                <span className="hidden text-[13px] text-ink-3 tabular-nums sm:block">{fmt(p.updatedAt)}</span>
                <span className="hidden justify-end sm:flex">
                  <ArrowUpRight size={16} strokeWidth={1.5} className="text-ink-3" />
                </span>

                <div className="relative z-10 flex justify-end">
                  <button
                    onClick={() => setMenuFor(menuFor === p.id ? null : p.id)}
                    className="rounded-md px-2 py-1 text-[13px] text-ink-3 transition-colors hover:bg-bg-2 hover:text-ink"
                    aria-label={`Actions for ${p.name}`}
                    aria-haspopup="menu"
                    aria-expanded={menuFor === p.id}
                  >
                    ⋯
                  </button>
                  {menuFor === p.id && (
                    <div
                      role="menu"
                      className="absolute right-0 top-9 z-20 w-40 overflow-hidden rounded-[10px] border border-line bg-panel py-1 text-[13px] shadow-[0_8px_24px_rgba(0,0,0,0.06)]"
                    >
                      <button onClick={() => rename(p)} role="menuitem" className="flex w-full items-center gap-2 px-3 py-2 text-left text-ink-2 transition-colors hover:bg-bg-2 hover:text-ink">
                        <Pencil size={16} strokeWidth={1.5} /> Rename
                      </button>
                      <button onClick={() => remove(p)} role="menuitem" className="flex w-full items-center gap-2 px-3 py-2 text-left text-bad transition-colors hover:bg-bg-2">
                        <Trash2 size={16} strokeWidth={1.5} /> Delete
                      </button>
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </>
      )}

      <NewProjectDialog open={dialogOpen} onClose={() => setDialogOpen(false)} />
    </div>
  );
}
