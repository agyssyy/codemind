"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, ArrowUpRight, FolderCode, Plus } from "lucide-react";
import { api, Project } from "@/lib/client-api";
import { NewProjectDialog } from "@/components/new-project-dialog";
import { HeroIntro } from "@/components/motion/hero-intro";

// Three.js only loads on the client, after first paint.
const CodeConstellation = dynamic(() => import("@/components/three/code-constellation"), {
  ssr: false,
  loading: () => null,
});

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
  return new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }).toUpperCase();
}

const CAPABILITIES = [
  {
    n: "01",
    title: "Edit",
    serif: "with precision.",
    body: "Monaco under the hood: syntax, brackets, tabs and Ctrl+S that actually saves to disk.",
    meta: "monaco · 60+ languages",
  },
  {
    n: "02",
    title: "Run",
    serif: "for real.",
    body: "A true PTY shell in your project folder. npm install, dev servers, opencode, Claude Code, Codex.",
    meta: "pty · node-pty · 800 MB toolchain",
  },
  {
    n: "03",
    title: "Preview",
    serif: "live.",
    body: "The dev server on its own port with HMR, desktop / tablet / phone viewports, and readable errors.",
    meta: "vite · next · anything on $PORT",
  },
  {
    n: "04",
    title: "Ask",
    serif: "HAROUTER.",
    body: "Streamed AI replies with your open file as context. Keys are encrypted at rest with AES-256-GCM.",
    meta: "12 models · streamed · file context",
  },
];

const TICKER = [
  "MONACO EDITOR",
  "PTY TERMINAL",
  "LIVE PREVIEW",
  "HMR WEBSOCKETS",
  "HAROUTER · 12 MODELS",
  "OPEN CODE",
  "CLAUDE CODE",
  "CODEX",
  "PYTHON · TREE · GIT",
  "NODE 22 LTS",
  "PRIVATE WORKSPACES",
];

// Scroll-driven depth for the ticker strip: it drifts sideways as you scroll.
function useScrollOffset(factor = 0.25) {
  const [offset, setOffset] = useState(0);
  useEffect(() => {
    const onScroll = () => setOffset(window.scrollY * factor);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [factor]);
  return offset;
}

export default function DashboardPage() {
  const [projects, setProjects] = useState<Project[] | null>(null);
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const scrollOffset = useScrollOffset(0.22);
  const ctaRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    api<{ projects: Project[] }>("/api/projects").then((d) => setProjects(d.projects)).catch(() => setProjects([]));
    api<{ activities: ActivityItem[] }>("/api/activity").then((d) => setActivities(d.activities)).catch(() => {});
  }, []);

  return (
    <div className="mx-auto max-w-6xl px-4 pb-28 sm:px-6 sm:pb-0">
      {/* ── Hero: editorial copy left, dark instrument viewport right ─────── */}
      <section className="grid gap-8 pb-10 pt-10 md:grid-cols-[1.08fr_0.92fr] md:items-stretch md:gap-10 md:pt-16">
        <HeroIntro>
          <div className="flex h-full flex-col justify-between">
            <div>
              <p data-hero className="mono-label mb-7 flex items-center gap-3 text-accent-2">
                <span className="inline-block h-px w-8 bg-accent-2/60" />
                AI software engineering studio
              </p>
              <h1 data-hero className="text-[46px] font-semibold leading-[0.98] tracking-[-0.035em] sm:text-[64px] md:text-[68px]">
                Write code.
                <br />
                Run it.
                <br />
                <span className="serif text-accent">See it live.</span>
              </h1>
              <p data-hero className="mt-7 max-w-md text-[15px] leading-relaxed text-ink-2">
                CodeMind is a development workspace in the browser: a real editor, a real terminal with your
                toolchain, a live preview of the app you are building, and an AI that reads your open file.
              </p>
            </div>
            <div data-hero className="mt-9">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  ref={ctaRef}
                  onClick={() => setDialogOpen(true)}
                  className="ink-button flex items-center gap-2 px-5 py-3 text-[13.5px] font-semibold"
                >
                  <Plus size={15} strokeWidth={2.5} /> New project
                </button>
                <Link
                  href="/projects"
                  className="group flex items-center gap-1.5 px-1 py-2.5 text-[13.5px] font-medium text-ink-2 transition hover:text-ink"
                >
                  View projects
                  <ArrowRight size={14} className="transition group-hover:translate-x-0.5" />
                </Link>
              </div>
              <dl className="mt-10 grid max-w-md grid-cols-3 border-t border-line pt-5">
                <div>
                  <dt className="mono-label text-ink-2">Projects</dt>
                  <dd className="mt-1 text-[22px] font-semibold tabular-nums">{projects === null ? "—" : String(projects.length).padStart(2, "0")}</dd>
                </div>
                <div>
                  <dt className="mono-label text-ink-2">Engine</dt>
                  <dd className="mt-1 text-[22px] font-semibold">HAROUTER</dd>
                </div>
                <div>
                  <dt className="mono-label text-ink-2">Terminal</dt>
                  <dd className="mt-1 flex items-center gap-2 text-[22px] font-semibold">
                    PTY <span className="mt-0.5 size-2 rounded-full bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.8)]" />
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </HeroIntro>

        {/* Dark instrument viewport that houses the 3D scene */}
        <div data-hero className="relative">
          <div className="panel-night relative flex h-[400px] flex-col overflow-hidden rounded-[26px] sm:h-[460px] md:h-full md:min-h-[520px]">
            {/* HUD top row */}
            <div className="relative z-10 flex items-center justify-between px-5 pt-4">
              <span className="mono-label flex items-center gap-2 text-night-ink-2">
                <span className="size-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]" />
                live viewport
              </span>
              <span className="mono-label text-night-ink-2">r3f · three.js</span>
            </div>

            {/* drag hint */}
            <div className="pointer-events-none absolute right-5 top-14 z-10 rounded-full border border-white/10 bg-white/[0.06] px-2.5 py-1 text-[10.5px] text-night-ink-2 backdrop-blur-sm">
              drag to orbit
            </div>

            {/* The interactive scene. It lives on the dark panel, so its light grid
                and blue nodes finally have contrast to read against. */}
            <div className="relative z-10 min-h-0 flex-1">
              <div className="absolute inset-0 [filter:invert(1)_hue-rotate(180deg)_saturate(1.25)_brightness(1.05)]">
                <CodeConstellation className="pointer-events-auto h-full w-full cursor-grab touch-none active:cursor-grabbing" />
              </div>
            </div>

            {/* HUD bottom row */}
            <div className="relative z-10 flex items-end justify-between px-5 pb-4">
              <div className="font-mono text-[10.5px] leading-relaxed text-night-ink-2">
                <div>
                  <span className="text-[#7db0ff]">codemind</span> / workspace
                </div>
                <div className="text-night-ink-2/70">editor · terminal · preview · ai</div>
              </div>
              <div className="hidden text-right font-mono text-[10.5px] leading-relaxed text-night-ink-2 sm:block">
                <div>$ npm run dev</div>
                <div className="text-emerald-300">ready · localhost:3001</div>
              </div>
            </div>

            {/* corner ticks */}
            <span className="pointer-events-none absolute left-3 top-3 size-3 border-l border-t border-white/20" />
            <span className="pointer-events-none absolute right-3 top-3 size-3 border-r border-t border-white/20" />
            <span className="pointer-events-none absolute bottom-3 left-3 size-3 border-b border-l border-white/20" />
            <span className="pointer-events-none absolute bottom-3 right-3 size-3 border-b border-r border-white/20" />
          </div>
        </div>
      </section>

      {/* ── Ticker strip (drifts with scroll) ─────────────────────────────── */}
      <section className="-mx-4 border-y border-line bg-white/60 py-3 backdrop-blur-sm sm:-mx-6">
        <div className="marquee">
          <div className="marquee-track" style={{ transform: `translateX(${-scrollOffset}px)` }}>
            {[0, 1].map((dup) => (
              <div key={dup} className="flex shrink-0 items-center">
                {TICKER.map((item) => (
                  <span key={item + dup} className="flex items-center">
                    <span className="mono-label px-5 text-ink-2">{item}</span>
                    <span className="text-accent">+</span>
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Capabilities: numbered editorial rows ─────────────────────────── */}
      <section className="py-16 md:py-20">
        <div className="mb-8 flex items-end justify-between gap-4">
          <div>
            <p className="mono-label mb-3 text-accent-2">What is inside</p>
            <h2 className="max-w-xl text-[28px] font-semibold leading-tight sm:text-[34px]">
              Four tools, one <span className="serif text-accent">window.</span>
            </h2>
          </div>
          <p className="hidden max-w-[220px] text-right text-[12.5px] leading-relaxed text-ink-2 md:block">
            Nothing here is a mock-up. Every panel talks to a real process on the machine.
          </p>
        </div>

        <div className="border-t border-ink/15">
          {CAPABILITIES.map((c) => (
            <motion.div
              key={c.n}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ duration: 0.55, ease: [0.2, 0.8, 0.2, 1] }}
              className="group grid gap-3 border-b border-ink/15 py-7 md:grid-cols-[72px_1.1fr_1.2fr_auto] md:items-baseline md:gap-8"
            >
              <span className="font-mono text-[12px] text-accent-2">{c.n}</span>
              <h3 className="text-[24px] font-semibold leading-none sm:text-[28px]">
                {c.title} <span className="serif font-normal text-ink-2 transition group-hover:text-accent">{c.serif}</span>
              </h3>
              <p className="max-w-md text-[13.5px] leading-relaxed text-ink-2">{c.body}</p>
              <span className="mono-label text-ink-2/80 md:text-right">{c.meta}</span>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ── Projects ledger ───────────────────────────────────────────────── */}
      <section className="grid gap-12 pb-16 lg:grid-cols-[1fr_300px]">
        <div>
          <div className="mb-5 flex items-end justify-between">
            <div>
              <p className="mono-label mb-2 text-accent-2">Your work</p>
              <h2 className="text-[24px] font-semibold">Recent projects</h2>
            </div>
            <Link href="/projects" className="underline-link flex items-center gap-1 text-[12px] text-ink-2 hover:text-ink">
              All projects <ArrowRight size={12} />
            </Link>
          </div>

          {projects === null ? (
            <div className="space-y-2">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-14 animate-pulse rounded-lg border border-line bg-white/60" />
              ))}
            </div>
          ) : projects.length === 0 ? (
            <div className="flex flex-col items-start gap-4 rounded-2xl border border-dashed border-line bg-white/50 p-8">
              <span className="grid size-10 place-items-center rounded-xl bg-accent/10 text-accent">
                <FolderCode size={18} />
              </span>
              <div>
                <p className="text-[15px] font-medium">No projects yet</p>
                <p className="mt-1 text-[12.5px] text-ink-2">
                  A fresh project is a real, empty folder with a shell and a preview waiting.
                </p>
              </div>
              <button onClick={() => setDialogOpen(true)} className="ink-button px-4 py-2 text-[12.5px] font-semibold">
                Create the first one
              </button>
            </div>
          ) : (
            <ol className="border-t border-ink/15">
              {projects.slice(0, 6).map((p, i) => (
                <motion.li
                  key={p.id}
                  initial={{ opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.45, delay: i * 0.04, ease: [0.2, 0.8, 0.2, 1] }}
                >
                  <Link
                    href={`/workspace/${p.id}`}
                    className="group flex items-center gap-4 border-b border-ink/15 py-4 transition-colors hover:bg-white/70 sm:px-2"
                  >
                    <span className="font-mono text-[11px] text-ink-2">{String(i + 1).padStart(2, "0")}</span>
                    <span className="min-w-0 shrink-0 max-w-[55%] truncate text-[16px] font-medium tracking-tight transition group-hover:text-accent-2 sm:max-w-none">
                      {p.name}
                    </span>
                    <span className="leader hidden sm:block" />
                    <span className="mono-label hidden shrink-0 text-ink-2 md:inline">workspace</span>
                    <span className="mono-label hidden shrink-0 text-ink-2 sm:inline">{fmtDate(p.updatedAt)}</span>
                    <span className="mono-label shrink-0 text-ink-2 sm:hidden">{timeAgo(p.updatedAt)}</span>
                    <span className="grid size-8 shrink-0 place-items-center rounded-full border border-line bg-white text-ink-2 transition group-hover:border-accent group-hover:bg-accent group-hover:text-white">
                      <ArrowUpRight size={14} />
                    </span>
                  </Link>
                </motion.li>
              ))}
            </ol>
          )}
        </div>

        <aside className="lg:border-l lg:border-line lg:pl-8">
          <p className="mono-label mb-2 text-accent-2">Log</p>
          <h2 className="mb-4 text-[24px] font-semibold">Activity</h2>
          <div className="max-h-[400px] overflow-auto pr-1">
            {activities.length === 0 ? (
              <p className="py-4 text-[12.5px] leading-relaxed text-ink-2">Nothing yet - your actions will show up here.</p>
            ) : (
              <ul>
                {activities.map((a, i) => (
                  <motion.li
                    key={a.id}
                    initial={{ opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: Math.min(i * 0.03, 0.3) }}
                    className="border-b border-line/70 py-2.5 last:border-0"
                  >
                    <p className="truncate text-[12.5px] text-ink">{a.message}</p>
                    <p className="mt-0.5 font-mono text-[10.5px] text-ink-2">{timeAgo(a.createdAt)}</p>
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
