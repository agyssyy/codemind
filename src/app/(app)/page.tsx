"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, ArrowUpRight, FolderCode, Plus, Sparkles } from "lucide-react";
import { api, Project } from "@/lib/client-api";
import { NewProjectDialog } from "@/components/new-project-dialog";
import { HeroIntro } from "@/components/motion/hero-intro";
import { Reveal } from "@/components/motion/reveal";

interface ActivityItem {
  id: string;
  kind: string;
  message: string;
  createdAt: string;
  project: { id: string; name: string } | null;
}

function timeAgo(iso: string) {
  const s = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

export default function DashboardPage() {
  const [projects, setProjects] = useState<Project[] | null>(null);
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);

  useEffect(() => {
    api<{ projects: Project[] }>("/api/projects").then((d) => setProjects(d.projects)).catch(() => setProjects([]));
    api<{ activities: ActivityItem[] }>("/api/activity").then((d) => setActivities(d.activities)).catch(() => {});
  }, []);

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6">
      <section className="grid gap-10 pb-12 pt-16 md:grid-cols-[1.4fr_1fr] md:items-end md:pt-24">
        <HeroIntro>
          <div>
            <p data-hero className="eyebrow mb-5 flex items-center gap-2">
              <Sparkles size={12} /> AI software engineering studio
            </p>
            <h1 data-hero className="max-w-2xl text-[40px] font-semibold leading-[1.05] tracking-tight sm:text-[56px]">
              Write code.
              <br />
              Run it.
              <br />
              <span className="text-accent">See it live.</span>
            </h1>
            <p data-hero className="mt-6 max-w-md text-[14.5px] leading-relaxed text-ink-2">
              CodeMind pairs a professional editor with a real terminal and a live preview of your running app -
              all in one workspace.
            </p>
            <div data-hero className="mt-8 flex flex-wrap items-center gap-3">
              <button
                onClick={() => setDialogOpen(true)}
                className="glass-button flex items-center gap-2 px-5 py-2.5 text-[13.5px] font-semibold"
              >
                <Plus size={15} strokeWidth={2.5} /> New project
              </button>
              <Link
                href="/templates"
                className="underline-link flex items-center gap-1.5 px-1 py-2.5 text-[13.5px] font-medium text-ink-2 hover:text-ink"
              >
                Browse templates <ArrowRight size={14} />
              </Link>
            </div>
          </div>
        </HeroIntro>

        <HeroIntro>
          <div data-hero className="card p-5 font-mono text-[12px] leading-relaxed">
            <div className="mb-3 flex items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-[#ffb3b3]" />
              <span className="size-2.5 rounded-full bg-[#ffe2a3]" />
              <span className="size-2.5 rounded-full bg-[#b9ecc8]" />
              <span className="ml-2 text-[10.5px] text-ink-2">codemind ~ terminal</span>
            </div>
            <p className="text-ink-2">
              <span className="text-accent-2">$</span> npm install
            </p>
            <p className="text-ink-2">
              <span className="text-accent-2">$</span> npm run dev
            </p>
            <p className="text-emerald-600">ready in 412 ms</p>
            <p className="text-ink-2">
              local: <span className="text-accent">http://localhost:3001/</span>
            </p>
            <p className="mt-3 text-ink-2/70">
              <span className="text-accent-2">$</span> <span className="animate-pulse">▍</span>
            </p>
          </div>
        </HeroIntro>
      </section>

      <div className="h-px w-full bg-gradient-to-r from-line via-line to-transparent" />

      <section className="grid gap-12 py-12 lg:grid-cols-[1fr_320px]">
        <div>
          <div className="mb-5 flex items-end justify-between">
            <div>
              <h2 className="text-[19px] font-semibold">Recent projects</h2>
              <p className="mt-1 text-[12.5px] text-ink-2">Pick up where you left off.</p>
            </div>
            <Link href="/projects" className="underline-link flex items-center gap-1 text-[12px] text-ink-2 hover:text-ink">
              View all <ArrowRight size={12} />
            </Link>
          </div>
          {projects === null ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-28 animate-pulse rounded-2xl border border-line bg-white/60" />
              ))}
            </div>
          ) : projects.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-line bg-white/40 py-16 text-center">
              <span className="mb-4 grid size-11 place-items-center rounded-xl bg-accent/10 text-accent">
                <FolderCode size={20} />
              </span>
              <p className="text-[14.5px] font-medium">No projects yet</p>
              <p className="mt-1 text-[12.5px] text-ink-2">Create your first project from a template.</p>
              <button onClick={() => setDialogOpen(true)} className="glass-button mt-5 px-4 py-2 text-[12.5px] font-semibold">
                New project
              </button>
            </div>
          ) : (
            <Reveal selector="[data-card]" className="grid gap-3 sm:grid-cols-2">
              {projects.slice(0, 6).map((p) => (
                <motion.div
                  key={p.id}
                  data-card
                  whileHover={{ y: -3 }}
                  transition={{ type: "spring", stiffness: 400, damping: 30 }}
                >
                  <Link href={`/workspace/${p.id}`} className="card group flex h-full flex-col justify-between p-5">
                    <div className="flex items-start justify-between gap-3">
                      <span className="text-[14.5px] font-medium leading-snug">{p.name}</span>
                      <span className="grid size-7 shrink-0 place-items-center rounded-full border border-line bg-white text-ink-2 transition group-hover:border-accent group-hover:text-accent">
                        <ArrowUpRight size={13} />
                      </span>
                    </div>
                    <div className="mt-8 flex items-center justify-between">
                      <span className="chip">workspace</span>
                      <span className="text-[11px] text-ink-2">{timeAgo(p.updatedAt)}</span>
                    </div>
                  </Link>
                </motion.div>
              ))}
            </Reveal>
          )}
        </div>

        <aside className="lg:border-l lg:border-line lg:pl-8">
          <h2 className="mb-1 text-[19px] font-semibold">Activity</h2>
          <p className="mb-4 text-[12.5px] text-ink-2">Everything happening in your workspaces.</p>
          <div className="max-h-[380px] overflow-auto pr-1">
            {activities.length === 0 ? (
              <p className="py-6 text-[12.5px] leading-relaxed text-ink-2">Nothing yet - your actions will show up here.</p>
            ) : (
              <ul>
                {activities.map((a, i) => (
                  <motion.li
                    key={a.id}
                    initial={{ opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: Math.min(i * 0.03, 0.3) }}
                    className="flex gap-3 border-b border-line/60 py-2.5 last:border-0"
                  >
                    <span className="mt-[7px] size-1.5 shrink-0 rounded-full bg-accent/60" />
                    <div className="min-w-0">
                      <p className="truncate text-[12.5px] text-ink">{a.message}</p>
                      <p className="text-[11px] text-ink-2">{timeAgo(a.createdAt)}</p>
                    </div>
                  </motion.li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </section>

      <NewProjectDialog open={dialogOpen} onClose={() => setDialogOpen(false)} />
    </div>
  );
}
