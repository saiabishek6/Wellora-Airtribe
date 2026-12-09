import Link from "next/link";
import { Logo } from "@/components/Logo";
import { CONDITION_PAGES } from "@/lib/site-content";

const NAV = [
  { href: "/conditions", label: "Conditions" },
  { href: "/devices", label: "Devices" },
  { href: "/pricing", label: "Pricing" },
];

export function SiteHeader({ tone = "light" }: { tone?: "light" | "dark" }) {
  const dark = tone === "dark";
  return (
    <header className={dark ? "bg-sage text-cream" : "bg-cream text-ink"}>
      <a href="#content" className="sr-only-focusable fixed top-2 left-2 z-50 rounded-lg bg-gold px-4 py-2 text-ink">Skip to content</a>
      <div className="mx-auto flex max-w-[1180px] items-center justify-between gap-4 px-5 py-5 lg:px-10">
        <Link href="/" aria-label="Wellora home"><Logo size={34} reversed={dark} /></Link>
        <nav aria-label="Site" className="hidden items-center gap-8 md:flex">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className={`text-sm underline-offset-4 hover:underline ${dark ? "text-cream" : "text-ink"}`}>{n.label}</Link>
          ))}
          <Link href="/login" className={`inline-flex min-h-11 items-center rounded-full px-5 text-sm font-medium ${dark ? "bg-cream text-sage hover:bg-neutral" : "bg-sage text-cream hover:bg-sage-deep"}`}>Sign in</Link>
        </nav>
        <details className="relative md:hidden">
          <summary className={`flex min-h-11 cursor-pointer list-none items-center rounded-full px-4 text-sm font-medium ${dark ? "bg-cream text-sage" : "bg-sage text-cream"}`}>Menu</summary>
          <nav aria-label="Site" className="absolute right-0 z-30 mt-2 grid w-56 gap-1 rounded-2xl bg-cream p-2 text-ink shadow-lg ring-1 ring-line">
            {[...NAV, { href: "/login", label: "Sign in" }].map((n) => (
              <Link key={n.href} href={n.href} className="rounded-xl px-4 py-3 text-sm hover:bg-neutral">{n.label}</Link>
            ))}
          </nav>
        </details>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="bg-sage text-cream">
      <div className="mx-auto grid max-w-[1180px] gap-10 px-5 py-14 lg:grid-cols-[1.3fr_1fr_1fr] lg:px-10">
        <div>
          <Logo size={34} reversed />
          <p className="mt-4 font-serif text-xl italic text-gold">Small steps. Lasting change.</p>
          <p className="mt-6 text-xs tracking-[0.18em] text-cream/80">MOVE · NOURISH · BALANCE · THRIVE</p>
        </div>
        <nav aria-label="Conditions">
          <h2 className="font-sans text-sm font-medium text-cream">Conditions</h2>
          <ul className="mt-3 grid gap-2 text-sm">
            {CONDITION_PAGES.map((c) => <li key={c.slug}><Link href={`/conditions/${c.slug}`} className="text-cream/85 hover:text-cream hover:underline">{c.name}</Link></li>)}
          </ul>
        </nav>
        <nav aria-label="Wellora">
          <h2 className="font-sans text-sm font-medium text-cream">Wellora</h2>
          <ul className="mt-3 grid gap-2 text-sm">
            {[...NAV, { href: "/privacy", label: "Privacy" }, { href: "/disclaimer", label: "Medical disclaimer" }, { href: "/login", label: "Sign in" }].map((n) => (
              <li key={n.href}><Link href={n.href} className="text-cream/85 hover:text-cream hover:underline">{n.label}</Link></li>
            ))}
          </ul>
        </nav>
      </div>
      <div className="border-t border-cream/15">
        <p className="mx-auto max-w-[1180px] px-5 py-5 text-xs text-cream/80 lg:px-10">
          Wellora supports healthy habits. It does not diagnose or treat any condition and is not a substitute for your doctor. In an emergency, call 112.
        </p>
      </div>
    </footer>
  );
}
