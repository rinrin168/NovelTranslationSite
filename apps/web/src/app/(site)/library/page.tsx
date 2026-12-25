import Link from "next/link";
import { listNovels, readingStats } from "@nt/db";
import { Meter } from "@/components/meter";
import { PageMotion } from "@/components/page-motion";
import { PageTitle } from "@/components/page-title";
import { Spine } from "@/components/spine";
import { Toast } from "@/components/toast";
import { coverUrl } from "@/lib/cover";
import { db } from "@/lib/server";
import { Shelf, type ShelfBook } from "./shelf";

/** Library, at /library. Main action: Continue reading. */
export default async function LibraryPage(props: PageProps<"/library">) {
  const { deleted } = await props.searchParams;
  const [novels, stats] = await Promise.all([listNovels(db()), readingStats(db())]);

  if (novels.length === 0) {
    return (
      <PageMotion>
      <main className="page page-library">
        <div className="empty arrive">
          <h1>Add your first novel</h1>
          <p className="muted">
            Name the novel, then add its chapters to have them translated into English. Your novels will stand here on the
            shelf.
          </p>
          <Link href="/novels/new" className="btn btn-primary">
            Add novel
          </Link>
        </div>
        {deleted && <Toast message="Novel deleted" />}
      </main>
      </PageMotion>
    );
  }

  // The last novel you read, or else the newest one with a chapter to start.
  const resume = novels.find((n) => n.lastReadChapterId) ?? novels.find((n) => n.firstChapterId);
  const books: ShelfBook[] = novels.map((n) => ({
    id: n.id,
    title: n.title,
    originalTitle: n.originalTitle,
    cover: coverUrl(n),
    percent: n.chapterCount > 0 && n.lastReadPosition != null ? Math.round((n.lastReadPosition / n.chapterCount) * 100) : null,
    progress:
      n.chapterCount === 0
        ? "No chapters yet"
        : n.lastReadPosition != null
          ? `Chapter ${n.lastReadPosition} of ${n.chapterCount}`
          : "Not started",
  }));

  const chapters = novels.reduce((sum, n) => sum + n.chapterCount, 0);
  const resumePercent =
    resume && resume.chapterCount > 0 && resume.lastReadPosition != null
      ? Math.round((resume.lastReadPosition / resume.chapterCount) * 100)
      : 0;

  return (
    <PageMotion>
    <main className="page page-library library">
      <PageTitle kicker="The reading room" title="Your library">
        <p>
          {novels.length} {novels.length === 1 ? "novel" : "novels"} · {chapters} {chapters === 1 ? "chapter" : "chapters"}
        </p>
        <div className="library-links">
          <Link href="/search" className="btn btn-secondary">
            Search the chapters
          </Link>
          <Link href="/import" className="btn btn-secondary">
            Import a PDF or ePub
          </Link>
        </div>
      </PageTitle>
      {resume && (
        <section className="now arrive" aria-labelledby="resume-title">
          <Spine id={resume.id} title={resume.originalTitle || resume.title} size="large" cover={coverUrl(resume)} />
          <div className="now-body">
            <p className="kicker">{resume.lastReadChapterId ? "Pick up where you left off" : "Ready to begin"}</p>
            <h2 id="resume-title">{resume.title}</h2>
            <p className="muted">
              {resume.lastReadChapterId
                ? `Chapter ${resume.lastReadPosition} of ${resume.chapterCount}${resume.lastReadTitle ? `, ${resume.lastReadTitle}` : ""}`
                : `${resume.chapterCount} ${resume.chapterCount === 1 ? "chapter" : "chapters"}, not started`}
            </p>
            {resume.lastReadChapterId && <Meter percent={resumePercent} label={`${resume.title}: ${resumePercent}% read`} />}
            <div className="row">
              <Link href={`/read/${resume.lastReadChapterId ?? resume.firstChapterId}`} className="btn btn-primary">
                {resume.lastReadChapterId ? "Continue reading" : "Start reading"}
              </Link>
              <Link href={`/novels/${resume.id}`} className="btn btn-secondary">
                Novel details
              </Link>
            </div>
          </div>
        </section>
      )}
      <section aria-labelledby="shelf-title">
        <h2 id="shelf-title" className="section-title">
          On your shelf
        </h2>
        <Shelf books={books} />
      </section>
      {stats.total.chapters > 0 && (
        <section className="on-scroll" aria-labelledby="stats-title">
          <h2 id="stats-title" className="section-title">
            Your reading
          </h2>
          <dl className="stats">
            <div>
              <dt>Today</dt>
              <dd>{stats.today.words.toLocaleString()} words</dd>
              <dd className="muted">{stats.today.chapters} {stats.today.chapters === 1 ? "chapter" : "chapters"}</dd>
            </div>
            <div>
              <dt>Last 7 days</dt>
              <dd>{stats.week.words.toLocaleString()} words</dd>
              <dd className="muted">{stats.week.chapters} {stats.week.chapters === 1 ? "chapter" : "chapters"}</dd>
            </div>
            <div>
              <dt>In a row</dt>
              <dd>{stats.streak} {stats.streak === 1 ? "day" : "days"}</dd>
              <dd className="muted">{stats.streak > 0 ? "Keep it going" : "Read today to start"}</dd>
            </div>
            <div>
              <dt>All time</dt>
              <dd>{stats.total.words.toLocaleString()} words</dd>
              <dd className="muted">{stats.total.chapters} {stats.total.chapters === 1 ? "chapter" : "chapters"}</dd>
            </div>
          </dl>
        </section>
      )}
      {deleted && <Toast message="Novel deleted" />}
    </main>
    </PageMotion>
  );
}
