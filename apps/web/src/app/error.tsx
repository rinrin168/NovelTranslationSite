"use client";

import Link from "next/link";
import { PageMotion } from "@/components/page-motion";

/** Whole page failed: what happened, Try again, and a link to Library. */
export default function ErrorPage({ retry }: { error: Error; retry: () => void }) {
  return (
    <PageMotion>
    <main className="page page-narrow">
      <div className="empty">
        <h1>This page didn&rsquo;t load</h1>
        <p className="muted">The server didn&rsquo;t answer. Your novels and chapters are saved.</p>
        <div className="row">
          <button type="button" className="btn btn-primary" onClick={() => retry()}>
            Try again
          </button>
          <Link href="/library" className="btn btn-quiet">
            Go to Library
          </Link>
        </div>
      </div>
    </main>
    </PageMotion>
  );
}
