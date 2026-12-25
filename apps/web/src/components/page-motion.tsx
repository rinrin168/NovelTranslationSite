import { ViewTransition } from "react";

/**
 * Animates a page as it comes and goes. Put it around the page's outer element, in the page itself:
 * layouts stay mounted, so nothing would move there. The animations are in motion.css.
 * A link picks one with transitionTypes: "enter" from the landing page, "nav-forward" or "nav-back"
 * between chapters. Every other navigation is a soft cross-fade.
 */
export function PageMotion({ children }: { children: React.ReactNode }) {
  return (
    <ViewTransition
      default="none"
      enter={{ enter: "open-book", "nav-forward": "turn-forward", "nav-back": "turn-back", default: "page-in" }}
      exit={{ enter: "close-cover", "nav-forward": "turn-forward", "nav-back": "turn-back", default: "page-out" }}
    >
      {children}
    </ViewTransition>
  );
}
