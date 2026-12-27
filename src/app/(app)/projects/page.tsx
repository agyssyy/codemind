"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowUpRight, Ellipsis, FolderCode, Pencil, Plus, Trash2 } from "lucide-react";
import { api, Project } from "@/lib/client-api";
import { NewProjectDialog } from "@/components/new-project-dialog";
import { TiltCard } from "@/components/three/tilt-card";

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
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
      <div className="mb-8 flex items-end justify-between gap-4">
        <div>
          <p className="eyebrow mb-3">Workspace</p>
          <h1 className="text-[30px] font-semibold tracking-tight">My Projects</h1>
          <p className="mt-1.5 text-[13px] text-ink-2">Every project is a real workspace on disk.</p>
        </div>
        <button
          onClick={() => setDialogOpen(true)}
          className="glass-button flex items-center gap-2 px-4 py-2.5 text-[13px] font-semibold"
        >
          <Plus size={14} strokeWidth={2.5} /> New project
        </button>
      </div>

      {error && <p className="mb-4 text-[12px] text-red-500">{error}</p>}

      {projects === null ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-36 animate-pulse rounded-2xl border border-line bg-white/60" />
          ))}
        </div>
      ) : projects.length === 0 ? (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-line bg-white/40 py-24 text-center">
          <FolderCode className="mb-3 text-ink-2" size={28} />
          <p className="text-[14.5px] font-medium">Nothing here yet</p>
          <p className="mt-1 text-[12.5px] text-ink-2">Start from a template and open the workspace.</p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((p, i) => (
            <motion.div
              key={p.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              whileHover={{ y: -2 }}
              transition={{ delay: Math.min(i * 0.04, 0.32), type: "spring", stiffness: 380, damping: 30 }}
              className="relative"
            >
              <TiltCard className="rounded-2xl">
                <Link href={`/workspace/${p.id}`} className="card group block h-36 p-5">
                  <div className="flex items-center justify-between">
                    <span className="chip">workspace</span>
                    <ArrowUpRight size={14} className="text-ink-2 transition group-hover:text-accent" />
                  </div>
                  <p className="mt-8 truncate pr-8 text-[15px] font-medium">{p.name}</p>
                  <p className="mt-1 text-[11.5px] text-ink-2">
                    Updated {new Date(p.updatedAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
                  </p>
                </Link>
              </TiltCard>
              <button
                onClick={(e) => {
                  e.preventDefault();
                  setMenuFor(menuFor === p.id ? null : p.id);
                }}
                className="absolute right-3 top-3 rounded-md p-1 text-ink-2 hover:bg-bg-2 hover:text-ink"
                aria-label="Project menu"
              >
                <Ellipsis size={16} />
              </button>
              {menuFor === p.id && (
                <div className="absolute right-2 top-10 z-20 w-36 overflow-hidden rounded-xl border border-line bg-white/90 py-1 text-[12.5px] shadow-[0_20px_50px_-15px_rgba(30,80,160,0.35)] backdrop-blur-xl">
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
            </motion.div>
          ))}
        </div>
      )}

      <NewProjectDialog open={dialogOpen} onClose={() => setDialogOpen(false)} />
    </div>
  );
}
