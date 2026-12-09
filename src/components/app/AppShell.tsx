"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Logo } from "@/components/Logo";
import {
  IconCoach, IconMe, IconMove, IconNourish, IconPlan, IconPlus, IconRest, IconToday, IconVitals,
} from "@/components/icons";

const TABS = [
  { href: "/app/today", label: "Today", Icon: IconToday },
  { href: "/app/log", label: "Log", Icon: IconPlus },
  { href: "/app/coach", label: "Coach", Icon: IconCoach },
  { href: "/app/plan", label: "Plan", Icon: IconPlan },
  { href: "/app/me", label: "Me", Icon: IconMe },
];

const DETAIL = [
  { href: "/app/move", label: "Move", Icon: IconMove },
  { href: "/app/nourish", label: "Nourish", Icon: IconNourish },
  { href: "/app/vitals", label: "Vitals", Icon: IconVitals },
  { href: "/app/rest", label: "Rest", Icon: IconRest },
];

export function AppShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const onboarding = path.startsWith("/app/onboarding");
  const active = (href: string) => path === href || path.startsWith(href + "/");

  if (onboarding) return <>{children}</>;

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[248px_minmax(0,1fr)] print:block">
      <a href="#main" className="sr-only-focusable fixed top-2 left-2 z-50 rounded-lg bg-sage px-4 py-2 text-cream">Skip to content</a>

      {/* Desktop rail */}
      <aside className="sticky top-0 hidden h-dvh flex-col bg-sage px-5 py-7 text-cream lg:flex print:!hidden">
        <Link href="/app/today" aria-label="Wellora, today" className="px-2"><Logo size={34} reversed /></Link>
        <nav aria-label="Main" className="mt-10 flex flex-col gap-1">
          {[TABS[0], ...DETAIL, ...TABS.slice(1)].map(({ href, label, Icon }) => (
            <Link
              key={href}
              href={href}
              aria-current={active(href) ? "page" : undefined}
              className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors ${
                active(href) ? "bg-cream text-sage font-medium" : "text-cream/85 hover:bg-sage-deep hover:text-cream"
              }`}
            >
              <Icon size={20} />
              {label}
            </Link>
          ))}
        </nav>
        <p className="mt-auto px-3 text-2xs text-cream/70">Small steps. Lasting change.</p>
      </aside>

      <div className="min-w-0">
        <main id="main" className="mx-auto w-full max-w-[460px] px-5 pt-6 pb-28 lg:max-w-[1180px] lg:px-10 lg:pt-10 lg:pb-14">
          {children}
        </main>
      </div>

      {/* Mobile tab bar */}
      <nav aria-label="Main" className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-line bg-cream/95 backdrop-blur lg:hidden print:hidden">
        <ul className="mx-auto grid max-w-[460px] grid-cols-5">
          {TABS.map(({ href, label, Icon }) => {
            const on = active(href) || (href === "/app/today" && DETAIL.some((d) => active(d.href)));
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={on ? "page" : undefined}
                  className={`flex flex-col items-center gap-0.5 pt-2.5 pb-1 text-2xs ${on ? "text-sage font-medium" : "text-muted"}`}
                >
                  {label === "Log" ? (
                    <span className={`grid size-9 place-items-center rounded-full ${on ? "bg-sage-deep" : "bg-sage"} text-cream`}><Icon size={20} /></span>
                  ) : (
                    <span className="grid size-9 place-items-center"><Icon size={22} /></span>
                  )}
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
