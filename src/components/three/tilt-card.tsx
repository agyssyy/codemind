"use client";

import { useRef, useState } from "react";
import { motion, useMotionValue, useSpring, useTransform } from "framer-motion";

// Perspective card that tilts toward the pointer (max ~7°), lifts slightly and
// catches a soft highlight that follows the pointer. Pointer-only: on touch
// devices it stays flat so taps are never swallowed.
export function TiltCard({
  children,
  className = "",
  max = 7,
  spotlight = true,
}: {
  children: React.ReactNode;
  className?: string;
  max?: number;
  spotlight?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState(false);
  const px = useMotionValue(0.5);
  const py = useMotionValue(0.5);
  const sx = useSpring(px, { stiffness: 260, damping: 26, mass: 0.6 });
  const sy = useSpring(py, { stiffness: 260, damping: 26, mass: 0.6 });
  const rotateY = useTransform(sx, [0, 1], [-max, max]);
  const rotateX = useTransform(sy, [0, 1], [max, -max]);
  const glowX = useTransform(sx, [0, 1], ["0%", "100%"]);
  const glowY = useTransform(sy, [0, 1], ["0%", "100%"]);
  // Spotlight background follows the pointer; computed unconditionally so the
  // hook order is stable.
  const glowBg = useTransform(
    [glowX, glowY] as const,
    ([x, y]: string[]) =>
      `radial-gradient(240px circle at ${x} ${y}, rgba(47,124,246,0.14), rgba(159,224,180,0.08) 35%, transparent 65%)`,
  );

  function onMove(e: React.PointerEvent) {
    if (e.pointerType === "touch") return;
    const rect = ref.current?.getBoundingClientRect();
    if (!rect) return;
    px.set(Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)));
    py.set(Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height)));
  }

  function onLeave() {
    setHover(false);
    px.set(0.5);
    py.set(0.5);
  }

  return (
    <div style={{ perspective: 900 }} className="h-full">
      <motion.div
        ref={ref}
        onPointerMove={onMove}
        onPointerEnter={(e) => e.pointerType !== "touch" && setHover(true)}
        onPointerLeave={onLeave}
        style={{ rotateX, rotateY, transformStyle: "preserve-3d" }}
        animate={{ scale: hover ? 1.018 : 1, y: hover ? -3 : 0 }}
        transition={{ type: "spring", stiffness: 320, damping: 28 }}
        className={`relative h-full will-change-transform ${className}`}
      >
        {spotlight && (
          <motion.div
            aria-hidden
            className="pointer-events-none absolute inset-0 z-10 rounded-[inherit]"
            style={{ background: glowBg }}
            animate={{ opacity: hover ? 1 : 0 }}
            transition={{ duration: 0.25 }}
          />
        )}
        <div style={{ transform: "translateZ(24px)" }} className="h-full">
          {children}
        </div>
      </motion.div>
    </div>
  );
}
