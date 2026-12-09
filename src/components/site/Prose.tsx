import type { ReactNode } from "react";
import { SiteHeader } from "./SiteChrome";

/** A plain reading page: one column, comfortable measure. */
export function ProsePage({ title, lede, updated, children }: { title: string; lede?: string; updated?: string; children: ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main id="content" className="bg-cream">
        <article className="mx-auto max-w-[760px] px-5 pt-8 pb-20 lg:pt-14">
          <h1 className="text-5xl text-sage">{title}</h1>
          {lede && <p className="mt-5 text-lg leading-relaxed text-ink">{lede}</p>}
          {updated && <p className="mt-3 text-sm text-muted">Last updated {updated}</p>}
          <div className="prose-wellora mt-10">{children}</div>
        </article>
      </main>
    </>
  );
}
