"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Library, Plus, Settings } from "lucide-react";

const novelIdFrom = (path: string) => path.match(/^\/novels\/([0-9a-f-]{36})/)?.[1];

/** Top bar: site name, Library, Settings and an outlined Add chapter button. */
export function TopBar() {
  const path = usePathname();
  const novelId = novelIdFrom(path);
  const addHref = novelId ? `/add?novel=${novelId}` : "/add";
  const isLibrary = path === "/" || path.startsWith("/novels");
  return (
    <header className="topbar">
      <nav className="topbar-inner" aria-label="Main">
        <Link href="/" className="brand">
          My Novels
        </Link>
        <Link href="/" className="navlink" aria-current={isLibrary ? "page" : undefined}>
          Library
        </Link>
        <Link href="/settings" className="navlink" aria-current={path === "/settings" ? "page" : undefined}>
          Settings
        </Link>
        <Link href={addHref} className="btn btn-secondary" aria-current={path === "/add" ? "page" : undefined}>
          <Plus className="icon" aria-hidden />
          Add chapter
        </Link>
      </nav>
    </header>
  );
}

/** Phones only: Library, Add and Settings, each with an icon and a word. */
export function BottomBar() {
  const path = usePathname();
  const novelId = novelIdFrom(path);
  const items = [
    { href: "/", label: "Library", Icon: Library, current: path === "/" || path.startsWith("/novels") },
    { href: novelId ? `/add?novel=${novelId}` : "/add", label: "Add", Icon: Plus, current: path === "/add" },
    { href: "/settings", label: "Settings", Icon: Settings, current: path === "/settings" },
  ];
  return (
    <nav className="bottombar" aria-label="Main">
      {items.map(({ href, label, Icon, current }) => (
        <Link key={label} href={href} aria-current={current ? "page" : undefined}>
          <Icon className="icon" aria-hidden />
          {label}
        </Link>
      ))}
    </nav>
  );
}
