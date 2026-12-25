import Link from "next/link";
import { notFound } from "next/navigation";
import { getNovel, latestBatch, listChapterHeads } from "@nt/db";
import { Meter } from "@/components/meter";
import { PageMotion } from "@/components/page-motion";
import { PageTitle } from "@/components/page-title";
import { Spine } from "@/components/spine";
import { isUuid } from "@/lib/api";
import { coverUrl } from "@/lib/cover";
import { db } from "@/lib/server";
import { BatchProgress } from "./batch-progress";
import { Description } from "./description";
import { Tabs } from "./tabs";
import { TranslateNext } from "./translate-next";

/** Novel, at /novels/[id]. Main action: Continue chapter 48, or Start reading. */
export default async function NovelLayout(props: LayoutProps<"/novels/[id]">) {
  const { id } = await props.params;
  const novel = isUuid(id) ? await getNovel(db(), id) : null;
  if (!novel) notFound();
  const [chapters, batch] = await Promise.all([listChapterHeads(db(), id), latestBatch(db(), id)]);
  const current = chapters.find((c) => c.id === novel.lastReadChapterId);

  let action = { href: `/add?novel=${id}`, label: "Add chapter" };
  if (current) action = { href: `/read/${current.id}`, label: `Continue chapter ${current.position}` };
  else if (chapters[0]) action = { href: `/read/${chapters[0].id}`, label: "Start reading" };

  const percent = current && chapters.length > 0 ? Math.round((current.position / chapters.length) * 100) : null;

  return (
    <PageMotion>
    <main className="page page-novel novel">
      <aside className="novel-side arrive">
        <Spine id={novel.id} title={novel.originalTitle || novel.title} size="large" cover={coverUrl(novel)} />
        {percent != null && <Meter percent={percent} label={`${novel.title}: ${percent}% read`} />}
        <Link href={action.href} className="btn btn-primary">
          {action.label}
        </Link>
        {!novel.asIs && chapters.some((c) => !c.translation) && (
          <TranslateNext novelId={id} waiting={chapters.filter((c) => !c.translation).length} />
        )}
        {chapters.some((c) => c.translation?.status === "done") && (
          <a href={`/api/novels/${id}/epub`} className="btn btn-secondary" download>
            Download as ePub
          </a>
        )}
      </aside>
      <div className="novel-main">
        <PageTitle kicker={chapters.length === 0 ? "No chapters yet" : `${chapters.length} ${chapters.length === 1 ? "chapter" : "chapters"}`} title={novel.title}>
          {novel.originalTitle && <p lang="zh">{novel.originalTitle}</p>}
        </PageTitle>
        {batch && (
          <BatchProgress key={batch.id} initial={{ id: batch.id, status: batch.status, added: batch.added, total: batch.total, message: batch.message }} />
        )}
        {novel.description && (
          <section className="card novel-about" aria-labelledby="about-title">
            <h2 id="about-title">About this story</h2>
            <Description text={novel.description} />
          </section>
        )}
        <div>
          <Tabs novelId={id} />
          {props.children}
        </div>
      </div>
    </main>
    </PageMotion>
  );
}
