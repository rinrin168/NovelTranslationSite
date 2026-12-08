import { listNovels } from "@nt/db";
import { db, usageToday } from "@/lib/server";
import { AddChapterForm } from "./add-form";

/** Add a chapter, at /add. Main action: Translate chapter. */
export default async function AddPage(props: PageProps<"/add">) {
  const { novel } = await props.searchParams;
  const [novels, usage] = await Promise.all([listNovels(db()), usageToday()]);
  const preselected = typeof novel === "string" && novels.some((n) => n.id === novel) ? novel : undefined;
  return (
    <main className="page page-narrow">
      <div className="page-head">
        <h1>Add a chapter</h1>
      </div>
      <AddChapterForm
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
