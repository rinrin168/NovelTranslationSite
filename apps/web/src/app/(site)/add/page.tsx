import { redirect } from "next/navigation";
import { getReaderChapter, listNovels } from "@nt/db";
import { isUuid } from "@/lib/api";
import { db, usageToday } from "@/lib/server";
import { AddChapterForm } from "./add-form";

/** Add a chapter, at /add. Main action: Translate chapter. */
export default async function AddPage(props: PageProps<"/add">) {
  const { novel, from } = await props.searchParams;
  const [novels, usage] = await Promise.all([listNovels(db()), usageToday()]);
  // A chapter belongs to a novel, so make one first.
  if (novels.length === 0) redirect("/novels/new");
  const preselected = typeof novel === "string" && novels.some((n) => n.id === novel) ? novel : undefined;
  // "Get next chapter" names the chapter it follows; the link itself comes from the database.
  const before = typeof from === "string" && isUuid(from) ? await getReaderChapter(db(), from) : null;
  const startUrl = before && before.novel.id === preselected ? (before.chapter.nextUrl ?? undefined) : undefined;
  return (
    <main className="page page-narrow">
      <div className="page-head">
        <h1>{startUrl ? "Next chapter" : "Add a chapter"}</h1>
      </div>
      <AddChapterForm
        key={startUrl ?? preselected}
        startUrl={startUrl}
        novels={novels.map((n) => ({ id: n.id, title: n.title }))}
        preselected={preselected}
        left={{
          standard: Math.max(0, usage.standard.limit - usage.standard.used),
          high: Math.max(0, usage.high.limit - usage.high.used),
        }}
      />
    </main>
  );
}
