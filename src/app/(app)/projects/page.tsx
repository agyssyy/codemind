"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowUpRight, Ellipsis, FolderCode, Pencil, Plus, Trash2 } from "lucide-react";
import { api, Project } from "@/lib/client-api";
import { NewProjectDialog } from "@/components/new-project-dialog";

function fmt(iso: string) {
  return new Date(iso)
    .toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })
    .toUpperCase();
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

  const total = projects?.length ?? 0;

  return (
    <div className="mx-auto max-w-6xl px-4 pb-28 pt-12 sm:px-6 sm:pb-16 sm:pt-16">
      {/* Masthead */}
      <div className="flex flex-wrap items-end justify-between gap-6 border-b border-ink/15 pb-8">
        <div>
          <p className="mono-label mb-4 flex items-center gap-3 text-accent-2">
            <span className="inline-block h-px w-8 bg-accent-2/60" />
            Index · {projects === null ? "—" : String(total).padStart(2, "0")} workspaces
          </p>
          <h1 className="text-[44px] font-semibold leading-[0.98] tracking-[-0.035em] sm:text-[60px]">
            Your <span className="serif text-accent">projects.</span>
          </h1>
          <p className="mt-4 max-w-md text-[14px] leading-relaxed text-ink-2">
            Every project is a real folder on disk with its own shell, preview and files. Private to your account.
          </p>
        </div>
        <button
          onClick={() => setDialogOpen(true)}
          className="ink-button flex items-center gap-2 px-5 py-3 text-[13.5px] font-semibold"
        >
          <Plus size={15} strokeWidth={2.5} /> New project
        </button>
      </div>

      {error && <p className="mt-4 text-[12px] text-red-500">{error}</p>}

      {projects === null ? (
        <div className="mt-6 space-y-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-16 animate-pulse rounded-lg border border-line bg-white/60" />
          ))}
        </div>
      ) : projects.length === 0 ? (
        <div className="mt-10 flex flex-col items-start gap-4 rounded-2xl border border-dashed border-line bg-white/50 p-10">
          <span className="grid size-11 place-items-center rounded-xl bg-accent/10 text-accent">
            <FolderCode size={20} />
          </span>
          <div>
            <p className="text-[16px] font-medium">Nothing here yet</p>
            <p className="mt-1 max-w-sm text-[13px] leading-relaxed text-ink-2">
              Create a project and you get an empty workspace, a terminal and a preview waiting for your first file.
            </p>
          </div>
          <button onClick={() => setDialogOpen(true)} className="ink-button px-4 py-2 text-[13px] font-semibold">
            Create the first one
          </button>
        </div>
      ) : (
        <ol className="mt-2">
          {projects.map((p, i) => (
            <motion.li
              key={p.id}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: Math.min(i * 0.04, 0.3), ease: [0.2, 0.8, 0.2, 1] }}
              className="relative border-b border-ink/15"
            >
              <Link
                href={`/workspace/${p.id}`}
                className="group grid grid-cols-[36px_1fr_auto] items-center gap-3 py-5 transition-colors hover:bg-white/70 sm:grid-cols-[52px_1fr_140px_190px_auto] sm:gap-5 sm:px-2"
              >
                <span className="font-mono text-[11px] text-ink-2">{String(i + 1).padStart(2, "0")}</span>
                <div className="min-w-0">
                  <span className="block truncate text-[19px] font-medium tracking-tight transition group-hover:text-accent-2 sm:text-[22px]">
                    {p.name}
                  </span>
                  <span className="mono-label mt-1 block text-ink-2 sm:hidden">{fmt(p.updatedAt)}</span>
                </div>
                <span className="mono-label hidden text-ink-2 sm:inline">workspace</span>
                <span className="mono-label hidden text-ink-2 sm:inline">{fmt(p.updatedAt)}</span>
                <span className="mr-8 grid size-9 place-items-center rounded-full border border-line bg-white text-ink-2 transition group-hover:border-accent group-hover:bg-accent group-hover:text-white sm:mr-10">
                  <ArrowUpRight size={15} />
                </span>
              </Link>

              <div className="absolute right-0 top-1/2 -translate-y-1/2">
                <button
                  onClick={() => setMenuFor(menuFor === p.id ? null : p.id)}
                  className="rounded-full p-1.5 text-ink-2 hover:bg-bg-2 hover:text-ink"
                  aria-label="Project menu"
                >
                  <Ellipsis size={16} />
                </button>
                {menuFor === p.id && (
                  <div className="absolute right-0 top-9 z-20 w-36 overflow-hidden rounded-xl border border-line bg-white/95 py-1 text-[12.5px] shadow-[0_20px_50px_-15px_rgba(30,80,160,0.35)] backdrop-blur-xl">
                    <button onClick={() => rename(p)} className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-bg-2">
                      <Pencil size={13} /> Rename
                    </button>
                    <button
                      onClick={() => remove(p)}
                      className="flex w-full items-center gap-2 px-3 py-2 text-left text-red-500 hover:bg-bg-2"
                    >
                      <Trash2 size={13} /> Delete
                    </button>
                  </div>
                )}
              </div>
            </motion.li>
          ))}
        </ol>
      )}

      {/* closing note */}
      <p className="mono-label mt-10 text-ink-2/70">
        {projects && projects.length > 0 ? "Click a row to open its workspace" : "CodeMind · private workspaces"}
      </p>

      <NewProjectDialog open={dialogOpen} onClose={() => setDialogOpen(false)} />
    </div>
  );
}
