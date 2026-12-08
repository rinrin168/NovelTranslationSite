import { notFound } from "next/navigation";
import { getReaderChapter, setLastRead } from "@nt/db";
import { isUuid } from "@/lib/api";
import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/server";
import { translationView } from "@/lib/views";
import { Reader } from "./reader";

/** Reader, at /read/[chapterId]. Main action: Next (with chapter navigation in phase 4). */
export default async function ReadPage(props: PageProps<"/read/[chapterId]">) {
  await requireOwner();
  const { chapterId } = await props.params;
  const found = isUuid(chapterId) ? await getReaderChapter(db(), chapterId) : null;
  if (!found) notFound();
  const { chapter, novel, translation } = found;
  await setLastRead(db(), novel.id, chapter.id);

  return (
    <Reader
      chapterId={chapter.id}
      novel={{ id: novel.id, title: novel.title }}
      position={chapter.position}
      rawTitle={chapter.rawTitle}
      raw={chapter.rawParagraphs}
      sourceUrl={chapter.sourceUrl}
      initial={translation ? await translationView(chapter, translation) : null}
    />
  );
}
