"use client";

import { useEffect, useRef } from "react";

/** Faint scenery behind the page: moon and cranes, clouds, flowing water, lotus fans and leaves. Each piece moves while the pointer is over it. Decoration only. */

const CRANE = "M0 20 Q14 14 24 18 L20 0 Q32 8 36 20 L52 12 Q48 24 38 25 L62 34 L36 28 Q28 34 18 30 L6 38 L14 27 Q8 22 0 20Z";
const CLOUD =
  "M10 70 H210 M30 70 C4 70 4 34 32 34 C32 8 76 0 88 28 C100 6 146 8 148 40 C180 28 204 48 188 70 M88 28 C70 26 62 46 76 54 C88 60 98 48 90 42 M148 40 C132 40 126 56 138 62 C148 66 156 56 150 52";
const RAYS = Array.from({ length: 17 }, (_, i) => {
  const angle = Math.PI * (i / 16);
  return `M100 110 L${(100 - 96 * Math.cos(angle)).toFixed(1)} ${(110 - 96 * Math.sin(angle)).toFixed(1)}`;
}).join(" ");
/** A band between two flowing curves; where the curves cross, it looks like a twist. */
function ribbon(a: number[], b: number[]) {
  return (
    `M0 ${a[0]} C130 ${a[1]} 220 ${a[2]} 330 ${a[3]} C440 ${a[4]} 520 ${a[5]} 620 ${a[6]} C690 ${a[7]} 750 ${a[8]} 800 ${a[9]} ` +
    `L800 ${b[9]} C750 ${b[8]} 690 ${b[7]} 620 ${b[6]} C520 ${b[5]} 440 ${b[4]} 330 ${b[3]} C220 ${b[2]} 130 ${b[1]} 0 ${b[0]} Z`
  );
}
const RIBBONS = [
  [[120, 30, 20, 80, 140, 170, 130, 105, 90, 80], [135, 75, 55, 95, 135, 150, 145, 135, 120, 105]],
  [[80, 140, 160, 110, 55, 40, 85, 115, 135, 140], [100, 170, 175, 135, 85, 55, 80, 95, 105, 118]],
  [[160, 120, 70, 60, 50, 110, 160, 190, 150, 110], [185, 135, 100, 82, 68, 112, 140, 165, 140, 130]],
];
const LEAVES = [0, 1, 2, 3, 4];

export function Backdrop() {
  const root = useRef<HTMLDivElement>(null);

  // The art sits behind the page, so CSS :hover never reaches it. Compare positions instead.
  useEffect(() => {
    const move = (e: PointerEvent) => {
      for (const piece of root.current?.children ?? []) {
        const box = piece.getBoundingClientRect();
        const over = e.clientX >= box.left && e.clientX <= box.right && e.clientY >= box.top && e.clientY <= box.bottom;
        piece.classList.toggle("is-moving", over);
      }
    };
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerdown", move, { passive: true });
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", move);
    };
  }, []);

  return (
    <div ref={root} className="backdrop" aria-hidden="true">
      <svg className="decor decor-moon" viewBox="0 0 320 320">
        <circle className="fill" cx="170" cy="150" r="104" />
        <circle cx="170" cy="150" r="120" />
        <circle className="spin" cx="170" cy="150" r="146" strokeDasharray="2 10" />
        <path d="M80 190 C120 160 150 215 200 190 S250 170 268 182 M92 214 C130 190 164 236 214 212 S244 204 252 208" />
        {["translate(60 120) scale(0.9)", "translate(135 92) scale(1.1)", "translate(222 56) scale(0.8)"].map((place) => (
          <g key={place} className="fly">
            <path className="solid" d={CRANE} transform={place} />
          </g>
        ))}
      </svg>
      <svg className="decor decor-cloud" viewBox="0 0 220 90">
        <path className="drift" d={CLOUD} />
      </svg>
      <svg className="decor decor-water" viewBox="0 0 800 200" preserveAspectRatio="none">
        {RIBBONS.map(([top, bottom]) => (
          <path key={top.join()} className="wave" d={ribbon(top, bottom)} />
        ))}
      </svg>
      <svg className="decor decor-lotus" viewBox="0 0 320 170">
        <g transform="translate(0 55)">
          <path className="sway" d={`M4 110 A96 96 0 0 1 196 110 ${RAYS}`} />
        </g>
        <g transform="translate(150 88) scale(0.75)">
          <path className="sway sway-back" d={`M4 110 A96 96 0 0 1 196 110 ${RAYS}`} />
        </g>
      </svg>
      <svg className="decor decor-leaves" viewBox="0 0 160 260">
        <g className="sway">
        <path d="M80 260 C84 190 70 110 92 20" />
        {LEAVES.map((i) => (
          <g key={i}>
            <ellipse className="solid" cx={54 + i * 3} cy={200 - i * 40} rx="22" ry="10" transform={`rotate(28 ${54 + i * 3} ${200 - i * 40})`} />
            <ellipse className="solid" cx={106 + i * 2} cy={186 - i * 40} rx="22" ry="10" transform={`rotate(-28 ${106 + i * 2} ${186 - i * 40})`} />
          </g>
        ))}
        </g>
      </svg>
    </div>
  );
}
