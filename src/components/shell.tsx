"use client";

import { AppNav } from "./app-nav";
import { SmoothScroll } from "./motion/smooth-scroll";

export function Shell({ children }: { children: React.ReactNode }) {
  return (
    <SmoothScroll>
      <div className="canvas-bg flex min-h-dvh flex-col">
        <AppNav />
        <main className="flex-1">{children}</main>
      </div>
    </SmoothScroll>
  );
}
