import Link from "next/link";
import { Search } from "lucide-react";
import { searchParagraphs, type SearchHit } from "@nt/db";
import { db } from "@/lib/server";
import { PageMotion } from "@/components/page-motion";
import { PageTitle } from "@/components/page-title";

const SNIPPET = 240;

/** A short piece of the paragraph around the first match, with the match marked. */
function Snippet({ text, query }: { text: string; query: string }) {
  const at = text.toLowerCase().indexOf(query.toLowerCase());
  if (at < 0) return <>{text.slice(0, SNIPPET)}</>;
  const from = Math.max(0, at - Math.floor((SNIPPET - query.length) / 2));
  const to = Math.min(text.length, from + SNIPPET);
  return (
    <>
      {from > 0 && "…"}
      {text.slice(from, at)}
      <mark>{text.slice(at, at + query.length)}</mark>
      {text.slice(at + query.length, to)}
      {to < text.length && "…"}
    </>
  );
}

/** Search, at /search. Main action: Search. */
export default async function SearchPage(props: PageProps<"/search">) {
  const params = await props.searchParams;
  const query = (typeof params.q === "string" ? params.q : "").trim().slice(0, 100);
  const hits: SearchHit[] = query ? await searchParagraphs(db(), query) : [];

  return (
    <PageMotion>
    <main className="page page-search">
      <PageTitle kicker="The card catalogue" title="Search">
        <p>Find a name or phrase in any chapter you have saved.</p>
      </PageTitle>
      <form role="search" method="get" action="/search" className="drawer arrive">
        <label className="sr-only" htmlFor="q">
          Search the chapters
        </label>
        <input id="q" name="q" type="search" className="input" defaultValue={query} placeholder="A name or phrase, in English or Chinese" maxLength={100} />
        <button type="submit" className="btn btn-primary">
          <Search className="icon" aria-hidden />
          Search
        </button>
      </form>
      {query && hits.length === 0 && (
        <div className="empty">
          <h2>Nothing found</h2>
          <p className="muted">No chapter has &ldquo;{query}&rdquo;. Check the spelling, or try a shorter word.</p>
        </div>
      )}
      {hits.length > 0 && (
        <>
          <p className="muted" role="status">
            {hits.length === 60 ? "The first 60 matches" : `${hits.length} ${hits.length === 1 ? "match" : "matches"}`}
          </p>
          <ul className="saved-list">
            {hits.map((hit) => (
              <li key={`${hit.chapterId}-${hit.paragraphId}-${hit.lang}`}>
                <p className="muted">
                  {hit.novelTitle} · Chapter {hit.position} · {hit.lang === "zh" ? "Chinese" : "English"}
                </p>
                <p lang={hit.lang === "zh" ? "zh" : undefined}>
                  <Snippet text={hit.text} query={query} />
                </p>
                <div>
                  <Link href={`/read/${hit.chapterId}#p${hit.paragraphId}`} className="btn btn-secondary">
                    Open in chapter
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
    </PageMotion>
  );
}
