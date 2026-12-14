"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";

/** A dialog with a title bar, a scrolling middle and an optional footer. Open for as long as it is rendered. */
export function Modal({
  title,
  extra,
  footer,
  wide,
  onClose,
  children,
}: {
  title: string;
  extra?: React.ReactNode;
  footer?: React.ReactNode;
  wide?: boolean;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);
  return (
    <dialog ref={dialog} className={wide ? "tool tool-wide" : "tool"} aria-labelledby="tool-title" onClose={onClose}>
      <header className="tool-head">
        <h2 id="tool-title">{title}</h2>
        {extra}
        <button type="button" className="btn btn-icon" aria-label="Close" onClick={onClose}>
          <X className="icon" aria-hidden />
        </button>
      </header>
      <div className="tool-body">{children}</div>
      {footer && <footer className="tool-foot">{footer}</footer>}
    </dialog>
  );
}
