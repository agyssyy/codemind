"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { motion } from "framer-motion";
import { Cloud, FolderKanban, LayoutGrid, LogOut, Settings } from "lucide-react";
import { api } from "@/lib/client-api";
import { cn } from "@/lib/cn";

const nav = [
  { href: "/", label: "Dashboard", icon: LayoutGrid, n: "01" },
  { href: "/projects", label: "Projects", icon: FolderKanban, n: "02" },
  { href: "/settings", label: "Settings", icon: Settings, n: "03" },
];

export function AppNav() {
  const pathname = usePathname();
  const [email, setEmail] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (pathname.startsWith("/workspace")) return;
    api<{ user: { email: string; name: string | null } | null }>("/api/auth/me")
      .then((d) => setEmail(d.user?.name || d.user?.email || null))
      .catch(() => {});
  }, [pathname]);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  async function signOut() {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    window.location.href = "/login";
  }

  if (pathname.startsWith("/workspace")) return null;

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-night-line bg-night/92 text-night-ink backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5" aria-label="CodeMind home">
            <span className="grid size-7 place-items-center rounded-[8px] bg-accent text-white shadow-[0_0_0_1px_rgba(160,200,255,0.35),0_8px_24px_-6px_rgba(31,107,255,0.9)]">
              <Cloud size={15} strokeWidth={2.4} />
            </span>
            <span className="display text-[16px] font-semibold tracking-tight text-white">
              CodeMind
            </span>
            <span className="mono-label hidden text-night-ink-2 sm:inline">/ studio</span>
          </Link>

          <nav className="hidden items-center gap-0.5 sm:flex" aria-label="Main">
            {nav.map(({ href, label, n }) => {
              const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
              return (
                <Link
                  key={href}
                  href={href}
                  className={cn(
                    "relative flex items-center gap-2 px-3.5 py-2 text-[13px] transition-colors",
                    active ? "text-white" : "text-night-ink-2 hover:text-night-ink",
                  )}
                >
                  <span className="font-mono text-[10px] text-night-ink-2/70">{n}</span>
                  {label}
                  {active && (
                    <motion.span
                      layoutId="nav-line"
                      className="absolute inset-x-2 -bottom-[11px] h-[2px] bg-accent"
                      transition={{ type: "spring", stiffness: 420, damping: 34 }}
                    />
                  )}
                </Link>
              );
            })}
          </nav>

          <div className="relative ml-auto flex items-center gap-3">
            <span className="mono-label hidden items-center gap-2 text-night-ink-2 md:flex">
              <span className="size-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]" />
              local runtime
            </span>
            {email && (
              <>
                <button
                  onClick={() => setMenuOpen((v) => !v)}
                  className="flex max-w-[150px] items-center gap-2 rounded-full border border-night-line bg-night-2/80 py-1 pl-1 pr-2.5 text-[11.5px] text-night-ink-2 transition hover:border-accent/60 hover:text-night-ink"
                  aria-haspopup="menu"
                  aria-expanded={menuOpen}
                >
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-accent/20 font-mono text-[10.5px] font-semibold text-[#9cc2ff]">
                    {email.slice(0, 1).toUpperCase()}
                  </span>
                  <span className="truncate">{email}</span>
                </button>
                {menuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 top-10 z-50 w-44 overflow-hidden rounded-xl border border-night-line bg-night-2 py-1 text-[12.5px] text-night-ink shadow-[0_24px_60px_-20px_rgba(0,0,0,0.8)]"
                  >
                    <button
                      onClick={signOut}
                      role="menuitem"
                      className="flex w-full items-center gap-2 px-3 py-2 text-left text-red-300 hover:bg-night"
                    >
                      <LogOut size={13} /> Sign out
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </header>

      {/* Mobile bottom tab bar: the header nav is hidden on phones. */}
      <nav
        className="fixed inset-x-0 bottom-0 z-40 flex border-t border-night-line bg-night/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md sm:hidden"
        aria-label="Mobile"
      >
        {nav.map(({ href, label, icon: Icon }) => {
          const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "flex flex-1 flex-col items-center gap-1 py-2.5 text-[10.5px] transition-colors",
                active ? "text-white" : "text-night-ink-2",
              )}
            >
              <span className={cn("relative grid size-7 place-items-center rounded-full", active && "bg-accent/20 text-[#9cc2ff]")}>
                <Icon size={14} />
              </span>
              {label}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
