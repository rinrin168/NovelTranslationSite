"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, Bookmark, FileUp, Languages, Library, Plus, Search, Settings } from "lucide-react";

const novelIdFrom = (path: string) => path.match(/^\/novels\/([0-9a-f-]{36})/)?.[1];

/** Top bar: site name, the pages (on phones only Search and Import, the others are in the bottom bar) and an outlined button: Add chapter inside a novel, else Add novel. */
export function TopBar() {
  const path = usePathname();
  const novelId = novelIdFrom(path);
  const addHref = novelId ? `/add?novel=${novelId}` : "/novels/new";
  const isLibrary = path === "/library" || (path.startsWith("/novels") && path !== "/novels/new");
  return (
    <header className="topbar">
      <nav className="topbar-inner" aria-label="Main">
        <Link href="/" className="brand">
          <BookOpen className="icon" aria-hidden />
          My Novels
        </Link>
        <Link href="/library" className="navlink" aria-current={isLibrary ? "page" : undefined}>
          Library
        </Link>
        <Link href="/search" className="navlink navlink-phone" aria-current={path === "/search" ? "page" : undefined}>
          <Search className="icon" aria-hidden />
          Search
        </Link>
        <Link href="/import" className="navlink navlink-phone" aria-current={path === "/import" ? "page" : undefined}>
          <FileUp className="icon" aria-hidden />
          Import
        </Link>
        <Link href="/saved" className="navlink" aria-current={path === "/saved" ? "page" : undefined}>
          Saved
        </Link>
        <Link href="/words" className="navlink" aria-current={path === "/words" ? "page" : undefined}>
          Words
        </Link>
        <Link href="/settings" className="navlink" aria-current={path === "/settings" ? "page" : undefined}>
          Settings
        </Link>
        <Link href={addHref} className="btn btn-secondary" aria-current={path === addHref ? "page" : undefined}>
          <Plus className="icon" aria-hidden />
          {novelId ? "Add chapter" : "Add novel"}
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
    { href: "/library", label: "Library", Icon: Library, current: path === "/library" || (path.startsWith("/novels") && path !== "/novels/new") },
    {
      href: novelId ? `/add?novel=${novelId}` : "/novels/new",
      label: "Add",
      Icon: Plus,
      current: path === "/add" || path === "/novels/new",
    },
    { href: "/saved", label: "Saved", Icon: Bookmark, current: path === "/saved" },
    { href: "/words", label: "Words", Icon: Languages, current: path === "/words" },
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
