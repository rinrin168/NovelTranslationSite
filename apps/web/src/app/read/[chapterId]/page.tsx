import { notFound } from "next/navigation";
import { getNeighbours, getReaderChapter, listChapterBookmarks, listChapterHeads, listGlossary, listLoreHistory, setLastRead } from "@nt/db";
import { isUuid } from "@/lib/api";
import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/server";
import { termView, translationView } from "@/lib/views";
import { Reader } from "./reader";

/** Reader, at /read/[chapterId]. Main action: Next. */
export default async function ReadPage(props: PageProps<"/read/[chapterId]">) {
  await requireOwner();
  const { chapterId } = await props.params;
  const found = isUuid(chapterId) ? await getReaderChapter(db(), chapterId) : null;
  if (!found) notFound();
  const { chapter, novel, translation } = found;
  const [{ previousId, nextId }, chapters, terms, history, bookmarks] = await Promise.all([
    getNeighbours(db(), novel.id, chapter.id),
    listChapterHeads(db(), novel.id),
    listGlossary(db(), novel.id),
    listLoreHistory(db(), novel.id),
    listChapterBookmarks(db(), chapter.id),
    setLastRead(db(), novel.id, chapter.id),
  ]);

  return (
    <Reader
      key={chapter.id}
      chapterId={chapter.id}
      novel={{ id: novel.id, title: novel.title }}
      position={chapter.position}
      rawTitle={chapter.rawTitle}
      raw={chapter.rawParagraphs}
      sourceUrl={chapter.sourceUrl}
      scrollPercent={chapter.scrollPercent}
      hasNextLink={Boolean(chapter.nextUrl)}
      previousId={previousId}
      nextId={nextId}
      chapters={chapters.map((c) => ({ id: c.id, position: Number(c.position), title: c.translation?.title ?? c.rawTitle }))}
      terms={terms.map((t) => termView(t, history.get(t.id)))}
      bookmarks={bookmarks}
      asIs={novel.asIs}
      initial={translation ? await translationView(chapter, translation) : null}
    />
  );
}
