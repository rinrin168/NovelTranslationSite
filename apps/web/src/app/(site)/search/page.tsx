import Link from "next/link";
import { Search } from "lucide-react";
import { listNovels, searchParagraphs, type SearchHit } from "@nt/db";
import { db } from "@/lib/server";
import { PageMotion } from "@/components/page-motion";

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

/** Search, at /search. Main action: Search. With nothing searched yet, a drawer for each novel. */
export default async function SearchPage(props: PageProps<"/search">) {
  const params = await props.searchParams;
  const query = (typeof params.q === "string" ? params.q : "").trim().slice(0, 100);
  const [found, novels] = await Promise.all([
    query ? searchParagraphs(db(), query) : Promise.resolve<SearchHit[]>([]),
    query ? Promise.resolve([]) : listNovels(db()),
  ]);
  // An English book keeps the same words as its "original", so show each passage once.
  const hits = found.filter(
    (hit) => !(hit.lang === "zh" && found.some((o) => o.lang === "en" && o.chapterId === hit.chapterId && o.paragraphId === hit.paragraphId && o.text === hit.text)),
  );
  // Matches are filed under their novel, in the order they came.
  const files = new Map<string, SearchHit[]>();
  for (const hit of hits) files.set(hit.novelTitle, [...(files.get(hit.novelTitle) ?? []), hit]);

  return (
    <PageMotion>
    <main className="page page-search">
      <section className="catalogue arrive" aria-labelledby="search-title">
        <p className="kicker">The card catalogue</p>
        <h1 id="search-title">Search</h1>
        <p className="muted">Find a name or phrase in any chapter you have saved.</p>
        <form role="search" method="get" action="/search" className="query">
          <label className="sr-only" htmlFor="q">
            Search the chapters
          </label>
          <Search className="icon" aria-hidden />
          <input id="q" name="q" type="search" className="input" defaultValue={query} placeholder="A name or phrase, in English or Chinese" maxLength={100} />
          <button type="submit" className="btn btn-primary">
            Search
          </button>
        </form>
      </section>

      {!query && novels.length > 0 && (
        <section aria-labelledby="drawers-title">
          <h2 id="drawers-title" className="section-title">
            The drawers
          </h2>
          <ul className="cabinet">
            {novels.map((n, i) => (
              <li key={n.id} className="arrive" style={{ "--i": i } as React.CSSProperties}>
                <Link href={`/novels/${n.id}`} className="cabinet-drawer">
                  <span className="plate">
                    <strong>{n.title}</strong>
                    <span className="small muted">
                      {n.chapterCount} {n.chapterCount === 1 ? "chapter" : "chapters"}
                    </span>
                  </span>
                  <span className="knob" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {query && hits.length === 0 && (
        <div className="empty arrive">
          <h2>Nothing found</h2>
          <p className="muted">No chapter has &ldquo;{query}&rdquo;. Check the spelling, or try a shorter word.</p>
          <Link href="/search" className="btn btn-secondary">
            Clear search
          </Link>
        </div>
      )}
      {hits.length > 0 && (
        <p className="muted tally" role="status">
          {found.length === 60 ? "The first matches" : `${hits.length} ${hits.length === 1 ? "match" : "matches"}`}
        </p>
      )}
      {[...files].map(([novel, passages]) => (
        <section key={novel} aria-label={novel}>
          <h2 className="section-title">{novel}</h2>
          <ul className="cards">
            {passages.map((hit, i) => (
              <li key={`${hit.chapterId}-${hit.paragraphId}-${hit.lang}`} className="arrive" style={{ "--i": i } as React.CSSProperties}>
                <Link href={`/read/${hit.chapterId}#p${hit.paragraphId}`} className="index-card">
                  <span className="index-number">
                    <span className="small">Chapter</span>
                    <strong>{hit.position}</strong>
                    <span className="small">{hit.lang === "zh" ? "Chinese" : "English"}</span>
                  </span>
                  <span className="index-text" lang={hit.lang === "zh" ? "zh" : undefined}>
                    <Snippet text={hit.text} query={query} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </main>
    </PageMotion>
  );
}
