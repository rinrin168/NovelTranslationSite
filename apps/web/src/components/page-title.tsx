/** The top of a page: a small italic line, the title, a printer's ornament and, if useful, a sentence. */
export function PageTitle({ kicker, title, children }: { kicker: string; title: string; children?: React.ReactNode }) {
  return (
    <header className="page-title arrive">
      <p className="kicker">{kicker}</p>
      <h1>{title}</h1>
      <div className="ornament" aria-hidden="true">
        <span>✦</span>
      </div>
      {children}
    </header>
  );
}
