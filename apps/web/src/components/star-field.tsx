"use client";

import { useEffect, useRef } from "react";

// Fixed positions from a simple sequence, so server and browser draw the same sky.
const STARS = Array.from({ length: 120 }, (_, i) => ({
  left: `${(i * 61.8) % 100}%`,
  top: `${(i * 37.3 + (i % 7) * 3) % 100}%`,
  size: i % 3,
  delay: `${(i % 9) * -0.35}s`,
}));

/** Tiny stars behind the page that show only around the pointer. Decoration only. */
export function StarField() {
  const sky = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const move = (e: PointerEvent) => {
      const style = sky.current?.style;
      style?.setProperty("--x", `${e.clientX}px`);
      style?.setProperty("--y", `${e.clientY}px`);
      style?.setProperty("opacity", "1");
    };
    const hide = () => sky.current?.style.setProperty("opacity", "0");
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerdown", move, { passive: true });
    document.documentElement.addEventListener("pointerleave", hide);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", move);
      document.documentElement.removeEventListener("pointerleave", hide);
    };
  }, []);

  return (
    <div ref={sky} className="sky" aria-hidden="true">
      {STARS.map((s, i) => (
        <span key={i} className={`star star-${s.size}`} style={{ left: s.left, top: s.top, animationDelay: s.delay }} />
      ))}
    </div>
  );
}
