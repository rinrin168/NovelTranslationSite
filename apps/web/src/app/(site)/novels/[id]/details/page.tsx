import { countChapters, getNovel } from "@nt/db";
import { isUuid } from "@/lib/api";
import { db } from "@/lib/server";
import { DeleteNovel, DetailsForm } from "./details-form";

/** Details tab: titles, style notes for the translator, and Delete novel at the bottom. */
export default async function DetailsTab(props: PageProps<"/novels/[id]/details">) {
  const { id } = await props.params;
  if (!isUuid(id)) return null;
  const [novel, chapterCount] = await Promise.all([getNovel(db(), id), countChapters(db(), id)]);
  if (!novel) return null;
  return (
    <div className="max-w-(--form)">
      <DetailsForm
        id={novel.id}
        title={novel.title}
        originalTitle={novel.originalTitle ?? ""}
        styleNotes={novel.styleNotes ?? ""}
      />
      <section className="section">
        <h2>Delete novel</h2>
        <p className="muted mb-4">Deletes every chapter, translation and glossary term of this novel.</p>
        <DeleteNovel id={novel.id} chapterCount={chapterCount} />
      </section>
    </div>
  );
}
