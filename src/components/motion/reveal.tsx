"use client";

import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

// Scroll-triggered entrance for a block of elements. Children matching
// `selector` are staggered in with a scrub-free one-shot timeline.
export function Reveal({
  children,
  selector,
  delay = 0,
  y = 16,
  className,
}: {
  children: React.ReactNode;
  selector?: string;
  delay?: number;
  y?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;

    gsap.registerPlugin(ScrollTrigger);
    const targets = selector ? el.querySelectorAll(selector) : [el];
    const ctx = gsap.context(() => {
      gsap.fromTo(
        targets,
        { opacity: 0, y },
        {
          opacity: 1,
          y: 0,
          duration: 0.6,
          ease: "power3.out",
          stagger: 0.05,
          delay,
          scrollTrigger: { trigger: el, start: "top 88%", once: true },
        },
      );
    }, el);
    return () => ctx.revert();
  }, [selector, delay, y]);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
