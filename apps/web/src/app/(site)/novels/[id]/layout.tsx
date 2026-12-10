import Link from "next/link";
import { notFound } from "next/navigation";
import { getNovel, listChapters } from "@nt/db";
import { Spine } from "@/components/spine";
import { isUuid } from "@/lib/api";
import { coverUrl } from "@/lib/cover";
import { db } from "@/lib/server";
import { Tabs } from "./tabs";

/** Novel, at /novels/[id]. Main action: Continue chapter 48, or Start reading. */
export default async function NovelLayout(props: LayoutProps<"/novels/[id]">) {
  const { id } = await props.params;
  const novel = isUuid(id) ? await getNovel(db(), id) : null;
  if (!novel) notFound();
  const chapters = await listChapters(db(), id);
  const current = chapters.find((c) => c.id === novel.lastReadChapterId);

  let action = { href: `/add?novel=${id}`, label: "Add chapter" };
  if (current) action = { href: `/read/${current.id}`, label: `Continue chapter ${current.position}` };
  else if (chapters[0]) action = { href: `/read/${chapters[0].id}`, label: "Start reading" };

  return (
    <main className="page">
      <div className="resume mb-12">
        <Spine id={novel.id} title={novel.originalTitle || novel.title} size="large" cover={coverUrl(novel)} />
        <div className="resume-body">
          <h1>{novel.title}</h1>
          {novel.originalTitle && (
            <p className="muted" lang="zh">
              {novel.originalTitle}
            </p>
          )}
          <p className="muted small">
            {chapters.length === 0 ? "No chapters yet" : `${chapters.length} ${chapters.length === 1 ? "chapter" : "chapters"}`}
          </p>
          {novel.description && <p className="whitespace-pre-line">{novel.description}</p>}
          <Link href={action.href} className="btn btn-primary">
            {action.label}
          </Link>
        </div>
      </div>
      <Tabs novelId={id} />
      {props.children}
    </main>
  );
}
