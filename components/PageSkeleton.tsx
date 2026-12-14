import { Header } from "./Header";

/** Vises med det samme, mens en side hentes, så fanen skifter uden ventetid. */
export function PageSkeleton({ title, narrow, cards = 3 }: { title?: string; narrow?: boolean; cards?: number }) {
  return (
    <>
      <Header />
      <main className={narrow ? "narrow" : undefined} aria-busy="true">
        <div className="page-head">{title ? <h1>{title}</h1> : <div className="skeleton skeleton-title" />}</div>
        <p className="sr-only" role="status">Henter…</p>
        {Array.from({ length: cards }, (_, i) => (
          <div key={i} className="card section skeleton" style={{ height: i === 0 ? 120 : 220 }} />
        ))}
      </main>
    </>
  );
}
