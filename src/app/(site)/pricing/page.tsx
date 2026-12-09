import type { Metadata } from "next";
import Link from "next/link";
import { ProsePage } from "@/components/site/Prose";

export const metadata: Metadata = { title: "Pricing", description: "Wellora is free while it is in pilot." };

const INCLUDED = [
  "Rings, charts and the doctor report",
  "Meal photos read by Claude",
  "Plans and Coach answers shaped around your conditions",
  "Reminders on your phone",
  "Connected devices and hand-logged readings",
  "Download or delete your data at any time",
];

export default function Pricing() {
  return (
    <ProsePage title="Pricing" lede="Wellora is free while it is in pilot. Everything below is included.">
      <section aria-label="Pilot plan" className="not-prose rounded-[var(--radius-panel)] bg-[#FFFCF6] p-6 ring-1 ring-line/70 lg:p-8">
        <p className="font-serif text-3xl text-sage">Pilot</p>
        <p className="mt-1 text-base text-ink"><span className="num text-4xl font-semibold text-sage">Free</span></p>
        <ul className="mt-5 grid gap-2 text-base text-ink">
          {INCLUDED.map((i) => <li key={i} className="flex gap-3"><span aria-hidden className="mt-2.5 size-1.5 shrink-0 rounded-full bg-moss" />{i}</li>)}
        </ul>
        <Link href="/login" className="mt-6 inline-flex min-h-12 items-center rounded-full bg-sage px-7 text-sm font-medium text-cream no-underline hover:bg-sage-deep">Start free</Link>
      </section>
      <h2>After the pilot</h2>
      <p>If Wellora adds paid plans, prices will be published on this page first. Nothing will be charged unless you choose a plan, and your data stays yours to download either way.</p>
    </ProsePage>
  );
}
