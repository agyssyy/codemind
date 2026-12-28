"use client";

import { AppNav } from "./app-nav";

export function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-bg">
      <AppNav />
      <main className="flex-1">{children}</main>
    </div>
  );
}
