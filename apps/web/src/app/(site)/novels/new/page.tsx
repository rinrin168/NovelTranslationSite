import Link from "next/link";
import { NewNovelForm } from "./new-novel-form";
import { PageMotion } from "@/components/page-motion";
import { PageTitle } from "@/components/page-title";

/** Add a novel, at /novels/new. Main action: Add novel. Chapters are added from the novel's page. */
export default function NewNovelPage() {
  return (
    <PageMotion>
    <main className="page page-narrow page-new">
      <PageTitle kicker="A new book for the shelf" title="Add a novel">
        <p>
          Have a PDF or an ePub of the whole book? <Link href="/import">Import it instead</Link>.
        </p>
      </PageTitle>
      <NewNovelForm />
    </main>
    </PageMotion>
  );
}
