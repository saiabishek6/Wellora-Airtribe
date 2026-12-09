import Link from "next/link";
import type { ReactNode } from "react";
import { SiteHeader } from "@/components/site/SiteChrome";
import { HeroDashboard, MoveChart, NourishChart, RestChart } from "@/components/site/SiteCharts";
import { CONDITION_PAGES } from "@/lib/site-content";

function Pillar({ id, name, line, children, aside }: { id: string; name: string; line: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section aria-labelledby={id} className="grid gap-6 border-t border-line py-10 [&>*]:min-w-0 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16 lg:py-14">
      <div>
        <h3 id={id} className="text-3xl text-sage">{name}</h3>
        <p className="mt-3 max-w-md text-base text-ink">{line}</p>
        {aside}
      </div>
      <div className="min-w-0 rounded-[var(--radius-panel)] bg-[#FFFCF6] p-5 ring-1 ring-line/70 lg:p-7">{children}</div>
    </section>
  );
}

export default function Home() {
  return (
    <>
      <SiteHeader tone="dark" />
      <main id="content" className="bg-cream">
      <div className="bg-sage text-cream">
        <section aria-label="Introduction" className="mx-auto grid max-w-[1180px] items-center gap-12 [&>*]:min-w-0 px-5 pt-8 pb-20 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] lg:gap-16 lg:px-10 lg:pt-14 lg:pb-28">
          <div>
            <h1 className="max-w-xl text-[2.6rem] leading-[1.08] text-cream sm:text-6xl">Small steps for a healthier, happier you</h1>
            <p className="mt-5 font-serif text-xl italic text-gold">Your Health, Rebalanced.</p>
            <p className="mt-6 max-w-lg text-[17px] leading-relaxed text-[#D6E2D2]">
              Wellora brings your watch, glucose sensor, blood pressure cuff and meals into one place. Every number becomes a picture you can read in a second, and each day is shaped around PCOS, diabetes, blood pressure and more.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/login" className="inline-flex min-h-12 items-center rounded-full bg-gold px-7 text-sm font-semibold text-ink hover:bg-[#E3B45A]">Start free</Link>
              <Link href="#how" className="inline-flex min-h-12 items-center rounded-full px-5 text-sm font-medium text-cream underline underline-offset-4">See how it works</Link>
            </div>
          </div>
          <div className="mx-auto w-full max-w-[420px]"><HeroDashboard /></div>
        </section>
      </div>

        <section className="mx-auto max-w-[1180px] px-5 py-16 lg:px-10 lg:py-20">
          <p className="max-w-3xl font-serif text-[1.7rem] leading-snug text-sage lg:text-[2.1rem]">
            Health data lives in five places: a watch app, a glucose app, a diet app, a BP diary and memory. None of them tells you what to do next.
          </p>
          <p className="mt-5 max-w-2xl text-base text-ink">
            Wellora pulls it together and turns it into the right nudge at the right time. One app on your phone and the same dashboard on your laptop.
          </p>
        </section>

        <div id="how" className="mx-auto max-w-[1180px] px-5 lg:px-10">
          <h2 className="sr-only">How Wellora works</h2>
          <Pillar id="move" name="Move" line="Steps hour by hour, so you can see when your day goes still. A gentle walk reminder lands in the gap, not on top of a workout.">
            <MoveChart />
          </Pillar>
          <Pillar id="nourish" name="Nourish" line="Photograph your plate. Claude estimates the portions and protein, you check the numbers, and anything on your allergy list is flagged before it's logged.">
            <NourishChart />
          </Pillar>
          <Pillar id="rest" name="Rest" line="Last night in stages, against your goal. If sleep runs short, the next day's plan moves caffeine earlier and adds a wind-down reminder.">
            <RestChart />
          </Pillar>
          <Pillar
            id="connect" name="Connect"
            line="Apple Health, Health Connect, Dexcom and FreeStyle Libre feed one endpoint. A cuff or scale you log by hand lands in the same charts."
            aside={<Link href="/devices" className="mt-4 inline-block text-sm text-sage underline underline-offset-4">Devices Wellora works with</Link>}
          >
            <ul className="grid gap-3 text-sm sm:grid-cols-2">
              {[
                ["Watch or phone", "Steps, heart rate, HRV, sleep, breathing"],
                ["Glucose sensor", "A reading every 15 minutes"],
                ["BP cuff", "Morning and evening readings"],
                ["Scale", "Weight and BMI trend"],
                ["You", "Meals by photo, water, exercise, symptoms"],
                ["Your doctor", "A two-week report to print or share"],
              ].map(([k, v]) => (
                <li key={k} className="rounded-2xl bg-neutral/60 px-4 py-3">
                  <span className="block font-medium text-sage">{k}</span>
                  <span className="text-muted">{v}</span>
                </li>
              ))}
            </ul>
          </Pillar>
        </div>

        <section aria-labelledby="conditions-h" className="mt-6 bg-mist">
          <div className="mx-auto max-w-[1180px] px-5 py-16 lg:px-10 lg:py-20">
            <h2 id="conditions-h" className="max-w-2xl text-4xl text-sage">Built around eight conditions from day one</h2>
            <p className="mt-4 max-w-2xl text-base text-ink">Each condition changes what Wellora suggests, what it reminds you about and which charts come first. Most people have more than one; the rules combine.</p>
            <ul className="mt-10 grid gap-px overflow-hidden rounded-[var(--radius-panel)] bg-line sm:grid-cols-2 lg:grid-cols-4">
              {CONDITION_PAGES.map((c) => (
                <li key={c.slug} className="bg-[#F4F7F0]">
                  <Link href={`/conditions/${c.slug}`} className="block h-full p-6 hover:bg-cream">
                    <span className="block font-serif text-xl text-sage">{c.name}</span>
                    <span className="mt-2 block text-sm text-ink">{c.food}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section aria-labelledby="decides-h" className="mx-auto max-w-[1180px] px-5 py-16 lg:px-10 lg:py-24">
          <h2 id="decides-h" className="max-w-2xl text-4xl text-sage">Rules decide what&apos;s safe. AI works inside them.</h2>
          <div className="mt-10 grid gap-10 lg:grid-cols-2 lg:gap-16">
            <div>
              <h3 className="font-sans text-base font-semibold text-ink">The rules engine</h3>
              <ul className="mt-3 grid gap-3 text-base text-ink">
                <li>Foods on your allergy list are never suggested, including Indian names like moongphali and kaju.</li>
                <li>Blood pressure of 180/120 or sugar under 54 mg/dL tells you to get care now, in plain words.</li>
                <li>Questions about changing a medicine always go to your doctor, never to the AI.</li>
              </ul>
            </div>
            <div>
              <h3 className="font-sans text-base font-semibold text-ink">Claude, by Anthropic</h3>
              <ul className="mt-3 grid gap-3 text-base text-ink">
                <li>Reads a meal photo and estimates portions, protein and carbs for you to check.</li>
                <li>Writes the rest of today&apos;s plan from your own numbers and conditions.</li>
                <li>Answers questions in the Coach and points to the chart that shows why.</li>
              </ul>
            </div>
          </div>
          <p className="mt-10 max-w-2xl text-sm text-muted">The condition rules are starting wellness guidance, pending review by our partner doctors. Wellora does not diagnose or treat. <Link href="/disclaimer" className="text-sage underline underline-offset-4">Read the medical disclaimer</Link>.</p>
        </section>

        <section className="bg-neutral">
          <div className="mx-auto flex max-w-[1180px] flex-wrap items-center justify-between gap-6 px-5 py-14 lg:px-10">
            <div>
              <p className="font-serif text-3xl text-sage">Start with one ring.</p>
              <p className="mt-2 text-base text-ink">Free while Wellora is in pilot. Sign in with a code sent to your email.</p>
            </div>
            <Link href="/login" className="inline-flex min-h-12 items-center rounded-full bg-sage px-7 text-sm font-medium text-cream hover:bg-sage-deep">Start free</Link>
          </div>
        </section>
      </main>
    </>
  );
}
