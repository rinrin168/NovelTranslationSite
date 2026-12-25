import Link from "next/link";
import { chapterTexts, getNovel, listChapterHeads } from "@nt/db";
import { pacificDay } from "@nt/shared";
import { chapterProgress } from "@nt/translate";
import { ChapterStatus } from "@/components/chapter-status";
import { MoreMenu } from "@/components/more-menu";
import { isUuid } from "@/lib/api";
import { db } from "@/lib/server";
import { ScrollToCurrent } from "./scroll-to-current";
import { PageMotion } from "@/components/page-motion";

/** Chapters tab: number, title, and a status if it is not finished. */
export default async function ChaptersTab(props: PageProps<"/novels/[id]">) {
  const { id } = await props.params;
  if (!isUuid(id)) return null;
  const [novel, chapters] = await Promise.all([getNovel(db(), id), listChapterHeads(db(), id)]);
  if (!novel) return null;

  // Full text only for chapters still being translated, to show "3 of 5".
  const texts = await chapterTexts(
    db(),
    chapters.filter((c) => c.translation && c.translation.status !== "done").map((c) => c.id),
  );
  if (chapters.length === 0) {
    return (
      <PageMotion>
      <div className="empty arrive">
        <h2>No chapters yet</h2>
        <p className="muted">Paste the first chapter and it will be translated here.</p>
      </div>
      </PageMotion>
    );
  }

  const reset = pacificDay().reset.toISOString();
  return (
    <PageMotion>
    <div>
      <ul className="list">
        {chapters.map((c) => {
          const t = c.translation;
          const title = t?.title ?? c.rawTitle;
          const isEnglish = Boolean(t?.title);
          const text = texts.get(c.id);
          const progress = t && text ? chapterProgress(c.rawTitle, text.raw, text.translated, t.title) : { done: 0, total: 0 };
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
              <MoreMenu kind="chapter" id={c.id} name={title ?? `Chapter ${c.position}`} />
            </li>
          );
        })}
      </ul>
      <ScrollToCurrent />
    </div>
    </PageMotion>
  );
}
