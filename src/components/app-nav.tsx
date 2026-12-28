"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { motion } from "framer-motion";
import { Cloud, FolderKanban, LayoutGrid, Settings } from "lucide-react";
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
      <header className="sticky top-0 z-40 border-b border-line bg-bg/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2" aria-label="CodeMind home">
            <span className="grid size-6 place-items-center rounded-[6px] bg-ink text-white">
              <Cloud size={14} strokeWidth={2} />
            </span>
            <span className="text-[16px] font-semibold tracking-[-0.01em] text-ink">CodeMind</span>
          </Link>

          <nav className="hidden items-center gap-1 sm:flex" aria-label="Main">
            {nav.map(({ href, label }) => {
              const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
              return (
                <Link
                  key={href}
                  href={href}
                  className={cn(
                    "relative rounded-md px-3 py-1.5 text-[14px] transition-colors",
                    active ? "text-ink" : "text-ink-3 hover:text-ink",
                  )}
                >
                  {label}
                  {active && (
                    <motion.span
                      layoutId="nav-line"
                      className="absolute inset-x-3 -bottom-[11px] h-[2px] bg-ink"
                      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                    />
                  )}
                </Link>
              );
            })}
          </nav>

          <div className="relative ml-auto flex items-center gap-2">
            {email && (
              <>
                <button
                  onClick={() => setMenuOpen((v) => !v)}
                  className="flex max-w-[160px] items-center gap-2 rounded-full border border-line bg-panel py-1 pl-1 pr-2.5 text-[13px] text-ink-2 transition-colors hover:border-line-2 hover:text-ink"
                  aria-haspopup="menu"
                  aria-expanded={menuOpen}
                >
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-bg-2 text-[12px] font-medium text-ink-2">
                    {email.slice(0, 1).toUpperCase()}
                  </span>
                  <span className="truncate">{email}</span>
                </button>
                {menuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 top-10 z-50 w-40 overflow-hidden rounded-[10px] border border-line bg-panel py-1 text-[13px] shadow-[0_8px_24px_rgba(0,0,0,0.06)]"
                  >
                    <button
                      onClick={signOut}
                      role="menuitem"
                      className="flex w-full items-center gap-2 px-3 py-2 text-left text-ink-2 transition-colors hover:bg-bg-2 hover:text-ink"
                    >
                      Sign out
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </header>

      <nav
        className="fixed inset-x-0 bottom-0 z-40 flex border-t border-line bg-bg/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md sm:hidden"
        aria-label="Mobile"
      >
        {nav.map(({ href, label, icon: Icon }) => {
          const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "flex flex-1 flex-col items-center gap-1 py-2 text-[12px] transition-colors",
                active ? "text-ink" : "text-ink-3",
              )}
            >
              <Icon size={16} strokeWidth={1.5} />
              {label}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
