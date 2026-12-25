import { listAllBookmarks } from "@nt/db";
import { db } from "@/lib/server";
import { SavedView, type SavedItem } from "./saved-view";
import { PageMotion } from "@/components/page-motion";
import { PageTitle } from "@/components/page-title";

/** Passages you bookmarked while reading, at /saved. */
export default async function SavedPage() {
  const rows = await listAllBookmarks(db());
  const items: SavedItem[] = rows.map((b) => ({
    id: b.id,
    href: `/read/${b.chapterId}#p${b.paragraphId}`,
    novel: b.novelTitle,
    chapter: Number(b.position),
    excerpt: b.excerpt,
    note: b.note,
  }));
  return (
    <PageMotion>
    <main className="page page-saved">
      <PageTitle kicker="Between the pages" title="Saved passages" />
      <SavedView initial={items} />
    </main>
    </PageMotion>
  );
}
