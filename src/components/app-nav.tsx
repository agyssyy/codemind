"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { motion } from "framer-motion";
import { Cloud, FolderKanban, LayoutGrid, LogOut, Settings } from "lucide-react";
import { api } from "@/lib/client-api";
import { cn } from "@/lib/cn";

const nav = [
  { href: "/", label: "Dashboard", icon: LayoutGrid },
  { href: "/projects", label: "Projects", icon: FolderKanban },
  { href: "/settings", label: "Settings", icon: Settings },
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

  async function signOut() {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    window.location.href = "/login";
  }

  if (pathname.startsWith("/workspace")) return null;

  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-bg/70 backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-8 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5" aria-label="CodeMind home">
          <span className="grid size-8 place-items-center rounded-[10px] bg-accent text-white shadow-[0_8px_20px_-8px_rgba(47,124,246,0.8)]">
            <Cloud size={16} strokeWidth={2.4} />
          </span>
          <span className="display text-[16px] font-semibold tracking-tight">
            CodeMind
          </span>
        </Link>

        <nav className="flex items-center gap-1" aria-label="Main">
          {nav.map(({ href, label, icon: Icon }) => {
            const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  "relative flex items-center gap-2 rounded-full px-3 py-1.5 text-[13px] font-medium text-ink-2 transition-colors hover:text-ink",
                  active && "text-ink",
                  "hidden sm:flex",
                )}
              >
                {active && (
                  <motion.span
                    layoutId="nav-pill"
                    className="absolute inset-0 rounded-full border border-line bg-white shadow-[0_6px_16px_-10px_rgba(23,69,137,0.5)]"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                  />
                )}
                <Icon size={14} className="relative" />
                <span className="relative">{label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="relative ml-auto flex items-center gap-2">
          {email && (
            <>
              <button
                onClick={() => setMenuOpen((v) => !v)}
                className="flex max-w-[160px] items-center gap-2 rounded-full border border-line bg-white/70 py-1 pl-1 pr-2.5 text-[11.5px] text-ink-2 hover:text-ink"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
              >
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-accent/15 text-[11px] font-semibold text-accent-2">
                  {email.slice(0, 1).toUpperCase()}
                </span>
                <span className="truncate">{email}</span>
              </button>
              {menuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 top-9 z-50 w-44 overflow-hidden rounded-xl border border-line bg-white/95 py-1 text-[12.5px] shadow-[0_20px_50px_-15px_rgba(30,80,160,0.35)] backdrop-blur-xl"
                >
                  <button
                    onClick={signOut}
                    role="menuitem"
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-red-500 hover:bg-bg-2"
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
  );
}
