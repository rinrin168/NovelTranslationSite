import Link from "next/link";
import { PageMotion } from "@/components/page-motion";

export default function NotFound() {
  return (
    <PageMotion>
    <main className="page page-narrow">
      <div className="empty">
        <h1>This page doesn&rsquo;t exist</h1>
        <p className="muted">It may have been deleted, or the address has a typo.</p>
        <Link href="/library" className="btn btn-primary">
          Go to Library
        </Link>
      </div>
    </main>
    </PageMotion>
  );
}
