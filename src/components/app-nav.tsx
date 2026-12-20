"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import { motion } from "framer-motion";
import { Cloud, FolderKanban, LayoutGrid, Settings } from "lucide-react";
import { cn } from "@/lib/cn";

const nav = [
  { href: "/", label: "Dashboard", icon: LayoutGrid },
  { href: "/projects", label: "Projects", icon: FolderKanban },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function AppNav() {
  const pathname = usePathname();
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

        <div className="ml-auto flex items-center gap-3">
          <span className="hidden items-center gap-1.5 text-[11.5px] text-ink-2 md:flex">
            <span className="size-1.5 rounded-full bg-emerald-500" />
            Local workspace
          </span>
        </div>
      </div>
    </header>
  );
}
