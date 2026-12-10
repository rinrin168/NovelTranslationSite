"use client";

import { useState } from "react";

const COVERS = [
  { src: "/landing/cover-6.jpg", name: "Pink blossom romance cover" },
  { src: "/landing/cover-3.jpg", name: "Snow mountain cover" },
  { src: "/landing/cover-2.jpg", name: "Ink painting of two travellers" },
  { src: "/landing/cover-1.jpg", name: "The Scum Villain’s Self-Saving System cover" },
  { src: "/landing/cover-5.jpg", name: "How to Survive as a Villain cover" },
  { src: "/landing/cover-4.jpg", name: "Couple sheltering from the rain" },
  { src: "/landing/cover-7.jpg", name: "Couple before the moon" },
];
const MIDDLE = Math.floor(COVERS.length / 2);

/**
 * Covers held like a hand of playing cards. The pointer's position picks the card, not
 * whichever card happens to be on top, so moving across the fan never flickers.
 */
export function CardFan() {
  const [front, setFront] = useState(MIDDLE);
  const [pointed, setPointed] = useState<number | null>(null);
  const lifted = pointed ?? front;

  function cardAt(fan: HTMLElement, x: number) {
    const box = fan.getBoundingClientRect();
    const step = (fan.querySelector<HTMLElement>(".fan-card")?.offsetWidth ?? 1) * 0.24;
    const turn = Math.round((x - box.left - box.width / 2) / step);
    return Math.min(COVERS.length - 1, Math.max(0, MIDDLE + turn));
  }

  return (
    <div
      className="fan"
      onPointerMove={(e) => setPointed(cardAt(e.currentTarget, e.clientX))}
      onPointerLeave={() => setPointed(null)}
      onClick={(e) => {
        // A click from the keyboard has no position; the button handles that one.
        if (e.detail > 0) setFront(cardAt(e.currentTarget, e.clientX));
      }}
    >
      {COVERS.map((cover, i) => (
        <button
          key={cover.src}
          type="button"
          className={`fan-card${lifted === i ? " is-lifted" : ""}`}
          style={{ "--turn": i - MIDDLE, "--stack": COVERS.length - Math.abs(i - lifted) } as React.CSSProperties}
          aria-pressed={front === i}
          aria-label={`Show ${cover.name}`}
          onClick={(e) => {
            if (e.detail === 0) setFront(i);
          }}
          onFocus={(e) => {
            if (e.currentTarget.matches(":focus-visible")) setPointed(i);
          }}
          onBlur={() => setPointed(null)}
        >
          {/* Already shrunk to card size, so next/image adds nothing. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={cover.src} alt="" width={480} height={720} />
        </button>
      ))}
    </div>
  );
}
