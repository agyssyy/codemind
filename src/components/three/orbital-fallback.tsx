"use client";

import { useEffect, useMemo, useRef, useState } from "react";

// CSS/SVG "code orbital": a 3D-looking constellation drawn without WebGL.
// Used when WebGL is unavailable or a context is lost. Pointer/touch parallax
// tilts the layers in perspective, and dragging spins the orbital.
export default function OrbitalFallback({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [spin, setSpin] = useState(0);
  const drag = useRef({ active: false, lastX: 0, spin: 0 });

  // Deterministic node positions so server and client markup match.
  const nodes = useMemo(() => {
    const out: { x: number; y: number; r: number; mint: boolean }[] = [];
    let seed = 17;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    for (let i = 0; i < 30; i++) {
      const a = (i / 30) * Math.PI * 2 + rand() * 0.4;
      const rad = 34 + rand() * 14;
      out.push({
        x: 50 + Math.cos(a) * rad,
        y: 50 + Math.sin(a) * rad * 0.72,
        r: 0.55 + rand() * 0.9,
        mint: rand() > 0.72,
      });
    }
    return out;
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!drag.current.active && !reduced) {
        drag.current.spin += dt * 7;
        setSpin(drag.current.spin);
      }
      raf = requestAnimationFrame(loop);
    };
    if (!reduced) raf = requestAnimationFrame(loop);

    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const px = ((e.clientX - r.left) / r.width) * 2 - 1;
      const py = ((e.clientY - r.top) / r.height) * 2 - 1;
      if (drag.current.active) {
        drag.current.spin += (e.clientX - drag.current.lastX) * 0.45;
        drag.current.lastX = e.clientX;
        setSpin(drag.current.spin);
      }
      setTilt({ x: Math.max(-1, Math.min(1, px)) * 9, y: Math.max(-1, Math.min(1, py)) * -7 });
    };
    const onDown = (e: PointerEvent) => {
      drag.current.active = true;
      drag.current.lastX = e.clientX;
      el.setPointerCapture?.(e.pointerId);
    };
    const onUp = (e: PointerEvent) => {
      drag.current.active = false;
      el.releasePointerCapture?.(e.pointerId);
    };
    const onLeave = () => setTilt({ x: 0, y: 0 });

    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("pointercancel", onUp);
    el.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("pointercancel", onUp);
      el.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return (
    <div
      ref={ref}
      className={`relative select-none overflow-visible ${className}`}
      style={{ perspective: "900px", touchAction: "none" }}
      aria-hidden
    >
      <div
        className="absolute inset-0 grid place-items-center transition-transform duration-200 ease-out"
        style={{ transformStyle: "preserve-3d", transform: `rotateX(${tilt.y}deg) rotateY(${tilt.x}deg)` }}
      >
        {/* soft glow */}
        <div className="absolute size-[62%] rounded-full bg-[radial-gradient(circle,rgba(47,124,246,0.22),rgba(159,224,180,0.12)_45%,transparent_70%)] blur-2xl" />

        {/* orbit rings (flattened circles) */}
        <div
          className="absolute size-[74%] rounded-full border border-accent/30"
          style={{ transform: `rotateX(68deg) rotateZ(${spin * 0.4}deg)`, transformStyle: "preserve-3d" }}
        />
        <div
          className="absolute size-[88%] rounded-full border border-emerald-400/25"
          style={{ transform: `rotateX(74deg) rotateY(18deg) rotateZ(${-spin * 0.3}deg)`, transformStyle: "preserve-3d" }}
        />

        {/* nodes + links layer, spinning slowly */}
        <svg
          viewBox="0 0 100 100"
          className="absolute size-full overflow-visible"
          style={{ transform: `rotateY(${spin}deg)`, transformStyle: "preserve-3d" }}
        >
          {nodes.map((n, i) => {
            const m = nodes[(i * 7 + 5) % nodes.length];
            return (
              <line
                key={`l${i}`}
                x1={n.x}
                y1={n.y}
                x2={m.x}
                y2={m.y}
                stroke="rgba(47,124,246,0.22)"
                strokeWidth="0.25"
              />
            );
          })}
          {nodes.map((n, i) => (
            <g key={i}>
              <circle cx={n.x} cy={n.y} r={n.r} fill={n.mint ? "#7fd49a" : "#2f7cf6"} />
              <circle cx={n.x} cy={n.y} r={n.r * 2.6} fill={n.mint ? "rgba(127,212,154,0.18)" : "rgba(47,124,246,0.16)"} />
            </g>
          ))}
        </svg>

        {/* glass core, shifted toward the viewer */}
        <div
          className="relative grid size-[30%] place-items-center rounded-[28%] border border-white/90 shadow-[inset_0_1px_2px_rgba(255,255,255,1),inset_0_-18px_30px_rgba(120,170,255,0.35),0_30px_60px_-20px_rgba(47,124,246,0.55)]"
          style={{
            transform: `translateZ(70px) rotateZ(${spin * 0.6}deg)`,
            background: "linear-gradient(145deg, rgba(255,255,255,0.92), rgba(196,224,255,0.62) 55%, rgba(120,170,255,0.5))",
          }}
        >
          <div className="size-[46%] rotate-45 rounded-lg border-2 border-accent/70 bg-white/40 shadow-[0_0_24px_rgba(47,124,246,0.5)]" />
        </div>
      </div>

      {/* floor grid for depth */}
      <div
        className="pointer-events-none absolute inset-x-[8%] bottom-[2%] h-[26%] opacity-50"
        style={{
          transform: `perspective(500px) rotateX(68deg) rotateZ(${tilt.x * 0.6}deg)`,
          backgroundImage:
            "linear-gradient(rgba(47,124,246,0.28) 1px, transparent 1px), linear-gradient(90deg, rgba(47,124,246,0.28) 1px, transparent 1px)",
          backgroundSize: "26px 26px",
          maskImage: "radial-gradient(ellipse at center, black 20%, transparent 72%)",
          WebkitMaskImage: "radial-gradient(ellipse at center, black 20%, transparent 72%)",
        }}
      />
    </div>
  );
}
