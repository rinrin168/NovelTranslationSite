import Link from "next/link";
import { NewNovelForm } from "./new-novel-form";

/** Add a novel, at /novels/new. Main action: Add novel. Chapters are added from the novel's page. */
export default function NewNovelPage() {
  return (
    <main className="page page-narrow">
      <div className="page-head">
        <h1>Add a novel</h1>
      </div>
      <p className="muted">
        Have a PDF or an ePub of the whole book? <Link href="/import">Import it instead</Link>.
      </p>
      <NewNovelForm />
    </main>
  );
}
