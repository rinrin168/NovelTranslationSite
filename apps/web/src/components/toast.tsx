"use client";

import { useEffect, useState } from "react";

/** Confirms an action for 5 seconds. */
export function Toast({ message }: { message: string }) {
  const [open, setOpen] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setOpen(false), 5000);
    // Drop the ?deleted=1 from the address so a reload does not show it again.
    window.history.replaceState(null, "", window.location.pathname);
    return () => clearTimeout(t);
  }, []);
  if (!open) return null;
  return (
    <div className="fixed inset-x-0 bottom-28 flex justify-center px-4 sm:bottom-8" role="status">
      <div className="toast">{message}</div>
    </div>
  );
}
