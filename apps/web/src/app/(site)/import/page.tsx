import { ImportForm } from "./import-form";

/** Import a book, at /import. Main action: Import. */
export default function ImportPage() {
  return (
    <main className="page page-narrow">
      <div className="page-head">
        <h1>Import a book</h1>
      </div>
      <p className="muted">
        Choose a PDF or an ePub from your computer. It is read here in your browser and split into chapters. A Chinese book
        is translated; an English book is shown as it is.
      </p>
      <ImportForm />
    </main>
  );
}
