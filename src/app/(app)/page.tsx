"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, FolderCode, Plus } from "lucide-react";
import { api, Project } from "@/lib/client-api";
import { NewProjectDialog } from "@/components/new-project-dialog";
import { WorkspacePreview } from "@/components/workspace-preview";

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

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

const PARTS = [
  {
    n: "01",
    title: "Editor",
    body: "Monaco, the editor VS Code uses. Syntax, brackets, tabs, find and replace, and Ctrl+S that writes the file to disk.",
    meta: "monaco",
  },
  {
    n: "02",
    title: "Terminal",
    body: "A real PTY shell in the project folder. npm install, npm run dev, npm test, plus opencode, Claude Code and Codex.",
    meta: "node-pty",
  },
  {
    n: "03",
    title: "Preview",
    body: "The dev server on its own port, streamed into the panel with HMR. Desktop, tablet and phone sizes.",
    meta: "vite, next, anything on $PORT",
  },
  {
    n: "04",
    title: "Assistant",
    body: "Streamed replies from HAROUTER with your open file as context. Keys are encrypted with AES-256-GCM and never sent back to the browser.",
    meta: "12 models",
  },
];

export default function DashboardPage() {
  const [projects, setProjects] = useState<Project[] | null>(null);
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);

  useEffect(() => {
    api<{ projects: Project[] }>("/api/projects").then((d) => setProjects(d.projects)).catch(() => setProjects([]));
    api<{ activities: ActivityItem[] }>("/api/activity").then((d) => setActivities(d.activities)).catch(() => {});
  }, []);

  return (
    <div className="mx-auto max-w-6xl px-4 pb-28 sm:px-6 sm:pb-16">
      {/* Hero: text on the left, the real workspace on the right */}
      <section className="grid gap-8 pb-12 pt-8 md:min-h-[calc(100dvh-56px)] md:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)] md:items-center md:gap-10 md:pb-16 md:pt-10">
        <div className="rise">
          <p className="text-[13px] text-ink-3">Browser development workspace</p>
          <h1 className="mt-3 text-[40px] font-medium leading-[1.04] tracking-[-0.03em] text-ink sm:text-[52px]">
            An editor, a shell and a preview on one folder
          </h1>
          <p className="mt-5 max-w-[34rem] text-[18px] leading-[1.6] text-ink-2">
            CodeMind keeps the files, the terminal and the running app in one place, private to your account, and
            adds an AI that can read the file you have open.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <button onClick={() => setDialogOpen(true)} className="btn btn-primary">
              <Plus size={16} strokeWidth={1.5} /> New project
            </button>
            <Link href="/projects" className="btn btn-quiet">
              Open projects <ArrowRight size={16} strokeWidth={1.5} />
            </Link>
          </div>
        </div>

        <div className="rise [animation-delay:80ms]">
          <WorkspacePreview />
        </div>
      </section>

      {/* What is inside */}
      <section className="border-t border-line py-14 md:py-16">
        <div className="mb-8 flex items-end justify-between gap-6">
          <h2 className="text-[28px] font-medium leading-tight tracking-[-0.02em] text-ink sm:text-[32px]">
            Four parts, one window
          </h2>
          <p className="hidden max-w-[18rem] text-right text-[14px] leading-[1.5] text-ink-3 md:block">
            Each panel is wired to a real process in the project folder.
          </p>
        </div>

        <dl className="grid border-t border-line sm:grid-cols-2 sm:gap-x-10">
          {PARTS.map((p) => (
            <div key={p.n} className="grid grid-cols-[36px_1fr] gap-x-2 border-b border-line py-6">
              <dt className="pt-1 font-mono text-[12px] text-ink-3 tabular-nums">{p.n}</dt>
              <dd>
                <h3 className="text-[18px] font-medium tracking-[-0.01em] text-ink">{p.title}</h3>
                <p className="mt-2 max-w-[30rem] text-[14px] leading-[1.6] text-ink-2">{p.body}</p>
                <p className="mt-2 font-mono text-[12px] text-ink-3">{p.meta}</p>
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {/* Projects ledger + activity */}
      <section className="grid gap-12 border-t border-line pb-6 pt-14 lg:grid-cols-[1fr_300px] lg:gap-16">
        <div>
          <div className="mb-4 flex items-end justify-between">
            <h2 className="text-[28px] font-medium tracking-[-0.02em] text-ink">Recent projects</h2>
            <Link href="/projects" className="inline-flex items-center gap-1 text-[14px] text-ink-3 transition-colors hover:text-ink">
              All projects <ArrowRight size={16} strokeWidth={1.5} />
            </Link>
          </div>

          {projects === null ? (
            <div className="border-t border-line">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-16 border-b border-line" />
              ))}
            </div>
          ) : projects.length === 0 ? (
            <div className="flex flex-col items-start gap-4 border-t border-line py-10">
              <span className="grid size-10 place-items-center rounded-[10px] bg-bg-2 text-ink-2">
                <FolderCode size={16} strokeWidth={1.5} />
              </span>
              <div>
                <p className="text-[16px] font-medium text-ink">No projects yet</p>
                <p className="mt-1 max-w-[28rem] text-[14px] leading-[1.6] text-ink-2">
                  A new project is an empty folder with its own shell and preview, ready for your first file.
                </p>
              </div>
              <button onClick={() => setDialogOpen(true)} className="btn btn-primary btn-sm">
                New project
              </button>
            </div>
          ) : (
            <ol className="border-t border-line">
              {projects.slice(0, 6).map((p, i) => (
                <li key={p.id}>
                  <Link
                    href={`/workspace/${p.id}`}
                    className="group flex h-16 items-center gap-4 border-b border-line px-1 transition-colors hover:bg-panel"
                  >
                    <span className="w-6 shrink-0 font-mono text-[12px] text-ink-3 tabular-nums">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[16px] font-medium tracking-[-0.01em] text-ink transition-colors group-hover:text-accent">
                      {p.name}
                    </span>
                    <span className="hidden w-24 shrink-0 text-[13px] text-ink-3 sm:block">workspace</span>
                    <span className="hidden w-28 shrink-0 text-right font-mono text-[12px] text-ink-3 tabular-nums sm:block">
                      {fmtDate(p.updatedAt)}
                    </span>
                    <span className="w-28 shrink-0 text-right font-mono text-[12px] text-ink-3 tabular-nums sm:hidden">
                      {timeAgo(p.updatedAt)}
                    </span>
                    <ArrowUpRight size={16} strokeWidth={1.5} className="shrink-0 text-ink-3 transition-colors group-hover:text-ink" />
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </div>

        <aside>
          <h2 className="mb-4 text-[28px] font-medium tracking-[-0.02em] text-ink">Activity</h2>
          <div className="max-h-[420px] overflow-auto border-t border-line">
            {activities.length === 0 ? (
              <p className="py-4 text-[14px] leading-[1.6] text-ink-3">Nothing yet. Actions you take show up here.</p>
            ) : (
              <ul>
                {activities.map((a) => (
                  <li key={a.id} className="border-b border-line py-3">
                    <p className="text-[14px] leading-[1.45] text-ink">{a.message}</p>
                    <p className="mt-1 font-mono text-[12px] text-ink-3">{timeAgo(a.createdAt)}</p>
                  </li>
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
