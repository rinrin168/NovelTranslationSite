import { ImportForm } from "./import-form";
import { PageMotion } from "@/components/page-motion";
import { PageTitle } from "@/components/page-title";

/** Import a book, at /import. Main action: Import. */
export default function ImportPage() {
  return (
    <PageMotion>
    <main className="page page-narrow page-import">
      <PageTitle kicker="A parcel of pages" title="Import a book">
        <p>
          Choose a PDF or an ePub from your computer. It is read here in your browser and split into chapters. A Chinese
          book is translated; an English book is shown as it is.
        </p>
      </PageTitle>
      <div className="parcel arrive">
        <ImportForm />
      </div>
    </main>
    </PageMotion>
  );
}
