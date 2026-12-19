import { listAllBookmarks } from "@nt/db";
import { db } from "@/lib/server";
import { SavedView, type SavedItem } from "./saved-view";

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
    <main className="page">
      <h1>Saved passages</h1>
      <SavedView initial={items} />
    </main>
  );
}
