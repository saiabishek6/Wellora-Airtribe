import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/site/SiteChrome";
import { ConditionChart } from "@/components/site/SiteCharts";
import { CONDITION_PAGES, conditionBySlug } from "@/lib/site-content";

export function generateStaticParams() {
  return CONDITION_PAGES.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const c = conditionBySlug((await params).slug);
  return c ? { title: c.title, description: c.description } : {};
}

export default async function ConditionPage({ params }: { params: Promise<{ slug: string }> }) {
  const c = conditionBySlug((await params).slug);
  if (!c) notFound();
  const others = CONDITION_PAGES.filter((o) => o.slug !== c.slug);

  return (
    <>
      <SiteHeader />
      <main id="content" className="bg-cream">
        <article className="mx-auto max-w-[1180px] px-5 pt-6 pb-20 lg:px-10 lg:pt-12">
          <Link href="/conditions" className="text-sm text-sage underline underline-offset-4">All conditions</Link>
          <div className="mt-6 grid gap-10 [&>*]:min-w-0 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] lg:gap-16">
            <div>
              <h1 className="text-[2.4rem] leading-tight text-sage sm:text-5xl">{c.title}</h1>
              <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink">{c.intro}</p>
            </div>
            <figure className="self-start rounded-[var(--radius-panel)] bg-[#FFFCF6] p-5 ring-1 ring-line/70 lg:p-7">
              <ConditionChart kind={c.chart} />
              <figcaption className="mt-4 text-xs text-muted">{c.chartCaption}. Sample data.</figcaption>
            </figure>
          </div>

          <div className="mt-14 grid gap-10 border-t border-line pt-10 lg:grid-cols-3 lg:gap-12">
            <section aria-labelledby="tracks-h">
              <h2 id="tracks-h" className="font-sans text-base font-semibold text-ink">What Wellora tracks</h2>
              <ul className="mt-3 grid gap-2 text-base text-ink">
                {c.tracks.map((t) => <li key={t} className="flex gap-3"><span aria-hidden className="mt-2.5 size-1.5 shrink-0 rounded-full bg-moss" />{t}</li>)}
              </ul>
            </section>
            <section aria-labelledby="food-h">
              <h2 id="food-h" className="font-sans text-base font-semibold text-ink">Food focus</h2>
              <p className="mt-3 text-base text-ink">{c.food}</p>
              <h2 className="mt-6 font-sans text-base font-semibold text-ink">Reminders</h2>
              <p className="mt-3 text-base text-ink">{c.reminders}</p>
            </section>
            <section aria-labelledby="wont-h" className="rounded-[var(--radius-panel)] bg-neutral p-6">
              <h2 id="wont-h" className="font-sans text-base font-semibold text-ink">What Wellora won&apos;t do</h2>
              <p className="mt-3 text-base text-ink">{c.wont}</p>
              <p className="mt-4 text-sm text-muted">These are starting wellness rules, pending review by our partner doctors.</p>
            </section>
          </div>

          <div className="mt-14 flex flex-wrap items-center justify-between gap-6 rounded-[var(--radius-panel)] bg-sage px-6 py-8 text-cream lg:px-10">
            <p className="font-serif text-2xl">Small steps. Lasting change.</p>
            <Link href="/login" className="inline-flex min-h-12 items-center rounded-full bg-gold px-7 text-sm font-semibold text-ink hover:bg-[#E3B45A]">Start free</Link>
          </div>

          <nav aria-label="Other conditions" className="mt-14">
            <h2 className="font-sans text-base font-semibold text-ink">Other conditions</h2>
            <ul className="mt-3 flex flex-wrap gap-2">
              {others.map((o) => <li key={o.slug}><Link href={`/conditions/${o.slug}`} className="inline-flex min-h-11 items-center rounded-full bg-[#FFFCF6] px-4 text-sm text-sage ring-1 ring-line hover:ring-moss">{o.name}</Link></li>)}
            </ul>
          </nav>
        </article>
      </main>
    </>
  );
}
