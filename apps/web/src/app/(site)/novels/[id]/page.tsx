import Link from "next/link";
import { getNovel, listChapters } from "@nt/db";
import { pacificDay } from "@nt/shared";
import { chapterProgress } from "@nt/translate";
import { ChapterStatus } from "@/components/chapter-status";
import { isUuid } from "@/lib/api";
import { db } from "@/lib/server";
import { ScrollToCurrent } from "./scroll-to-current";

/** Chapters tab: number, title, and a status if it is not finished. */
export default async function ChaptersTab(props: PageProps<"/novels/[id]">) {
  const { id } = await props.params;
  if (!isUuid(id)) return null;
  const [novel, chapters] = await Promise.all([getNovel(db(), id), listChapters(db(), id)]);
  if (!novel) return null;

  if (chapters.length === 0) {
    return (
      <div className="empty">
        <h2>No chapters yet</h2>
        <p className="muted">Paste the first chapter and it will be translated here.</p>
      </div>
    );
  }

  const reset = pacificDay().reset.toISOString();
  return (
    <>
      <ul className="list">
        {chapters.map((c) => {
          const t = c.translation;
          const title = t?.title ?? c.rawTitle;
          const isEnglish = Boolean(t?.title);
          const progress = t ? chapterProgress(c.rawTitle, c.rawParagraphs, t.paragraphs, t.title) : { done: 0, total: 0 };
          const waiting = t?.status === "queued" && t.errorCode === "daily_limit";
          const current = c.id === novel.lastReadChapterId;
          return (
            <li key={c.id} id={current ? "current-chapter" : undefined}>
              <Link href={`/read/${c.id}`} className="list-row" aria-current={current ? "true" : undefined}>
                <span className="number">{c.position}</span>
                <span className="list-main" lang={isEnglish || !title ? undefined : "zh"}>
                  {title ?? `Chapter ${c.position}`}
                </span>
                {t && (
                  <ChapterStatus
                    status={t.status}
                    done={progress.done}
                    total={progress.total}
                    resumesAtIso={waiting ? reset : null}
                  />
                )}
              </Link>
            </li>
          );
        })}
      </ul>
      <ScrollToCurrent />
    </>
  );
}
