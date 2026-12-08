"use client";

import { useEffect } from "react";

/** Open the chapter list at the chapter you are on. */
export function ScrollToCurrent() {
  useEffect(() => {
    document.getElementById("current-chapter")?.scrollIntoView({ block: "nearest" });
  }, []);
  return null;
}
