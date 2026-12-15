"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** Parts of one novel, each with its own address. */
export function Tabs({ novelId }: { novelId: string }) {
  const path = usePathname();
  const tabs = [
    { href: `/novels/${novelId}`, label: "Chapters" },
    { href: `/novels/${novelId}/details`, label: "Details" },
    { href: `/novels/${novelId}/characters`, label: "Characters" },
    { href: `/novels/${novelId}/glossary`, label: "Glossary" },
  ];
  return (
    <nav className="tabs" aria-label="Novel">
      {tabs.map((t) => (
        <Link key={t.href} href={t.href} aria-current={path === t.href ? "page" : undefined}>
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
