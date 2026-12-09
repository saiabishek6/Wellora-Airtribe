import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site/SiteChrome";
import { CONDITION_PAGES } from "@/lib/site-content";

export const metadata: Metadata = {
  title: "Conditions",
  description: "How Wellora shapes food, reminders and charts for PCOS, diabetes, high blood pressure, hypothyroid, chronic stress, IBS, insomnia and food allergies.",
};

export default function Conditions() {
  return (
    <>
      <SiteHeader />
      <main id="content" className="bg-cream">
        <div className="mx-auto max-w-[1180px] px-5 pt-8 pb-20 lg:px-10 lg:pt-14">
          <h1 className="max-w-2xl text-5xl text-sage">Your conditions shape your plan</h1>
          <p className="mt-5 max-w-2xl text-lg text-ink">Pick everything that applies when you sign up. Wellora combines the rules: a person with diabetes and high blood pressure gets carb-aware and low-salt suggestions together.</p>
          <ul className="mt-12 grid gap-5 sm:grid-cols-2">
            {CONDITION_PAGES.map((c) => (
              <li key={c.slug}>
                <Link href={`/conditions/${c.slug}`} className="group block h-full rounded-[var(--radius-panel)] bg-[#FFFCF6] p-6 ring-1 ring-line/70 hover:ring-moss lg:p-8">
                  <h2 className="text-2xl text-sage group-hover:underline group-hover:underline-offset-4">{c.name}</h2>
                  <p className="mt-2 text-base text-ink">{c.intro}</p>
                  <p className="mt-4 text-sm text-muted"><span className="font-medium text-ink">Food focus:</span> {c.food}</p>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </main>
    </>
  );
}
