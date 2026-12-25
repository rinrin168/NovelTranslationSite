import { countChapters, getNovel } from "@nt/db";
import { isUuid } from "@/lib/api";
import { coverUrl } from "@/lib/cover";
import { db } from "@/lib/server";
import { CoverField } from "./cover-field";
import { DeleteNovel, DetailsForm } from "./details-form";
import { PageMotion } from "@/components/page-motion";

/** Details tab: titles, style notes for the translator, and Delete novel at the bottom. */
export default async function DetailsTab(props: PageProps<"/novels/[id]/details">) {
  const { id } = await props.params;
  if (!isUuid(id)) return null;
  const [novel, chapterCount] = await Promise.all([getNovel(db(), id), countChapters(db(), id)]);
  if (!novel) return null;
  return (
    <PageMotion>
    <div className="stack max-w-(--form)">
      <section className="card" aria-labelledby="cover-title">
        <h2 id="cover-title">Cover</h2>
        <CoverField id={novel.id} cover={coverUrl(novel)} />
      </section>
      <section className="card" aria-labelledby="about-title">
        <h2 id="about-title" className="mb-4">About this novel</h2>
      <DetailsForm
        id={novel.id}
        title={novel.title}
        originalTitle={novel.originalTitle ?? ""}
        styleNotes={novel.styleNotes ?? ""}
        description={novel.description ?? ""}
      />
      </section>
      <section className="card">
        <h2>Delete novel</h2>
        <p className="muted mb-4">Deletes every chapter, translation and glossary term of this novel.</p>
        <DeleteNovel id={novel.id} chapterCount={chapterCount} />
      </section>
    </div>
    </PageMotion>
  );
}
