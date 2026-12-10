import Link from "next/link";
import { listNovels } from "@nt/db";
import { Spine } from "@/components/spine";
import { Toast } from "@/components/toast";
import { coverUrl } from "@/lib/cover";
import { db } from "@/lib/server";
import { Shelf, type ShelfBook } from "./shelf";

/** Library, at /library. Main action: Continue reading. */
export default async function LibraryPage(props: PageProps<"/library">) {
  const { deleted } = await props.searchParams;
  const novels = await listNovels(db());

  if (novels.length === 0) {
    return (
      <main className="page">
        <div className="empty">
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
    );
  }

  // The last novel you read, or else the newest one with a chapter to start.
  const resume = novels.find((n) => n.lastReadChapterId) ?? novels.find((n) => n.firstChapterId);
  const books: ShelfBook[] = novels.map((n) => ({
    id: n.id,
    title: n.title,
    originalTitle: n.originalTitle,
    cover: coverUrl(n),
    progress:
      n.chapterCount === 0
        ? "No chapters yet"
        : n.lastReadPosition != null
          ? `Chapter ${n.lastReadPosition} of ${n.chapterCount}`
          : "Not started",
  }));

  return (
    <main className="page">
      {resume && (
        <section className="resume" aria-labelledby="resume-title">
          <Spine id={resume.id} title={resume.originalTitle || resume.title} size="large" cover={coverUrl(resume)} />
          <div className="resume-body">
            <h1 id="resume-title">{resume.title}</h1>
            <p className="muted">
              {resume.lastReadChapterId
                ? `Chapter ${resume.lastReadPosition} of ${resume.chapterCount}${resume.lastReadTitle ? `, ${resume.lastReadTitle}` : ""}`
                : `${resume.chapterCount} ${resume.chapterCount === 1 ? "chapter" : "chapters"}, not started`}
            </p>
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
      <section className={resume ? "section" : undefined} aria-labelledby="shelf-title">
        <h2 id="shelf-title" className="mb-4">
          Your novels
        </h2>
        <Shelf books={books} />
      </section>
      {deleted && <Toast message="Novel deleted" />}
    </main>
  );
}
