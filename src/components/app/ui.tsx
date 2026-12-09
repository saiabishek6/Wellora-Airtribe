"use client";
import Link from "next/link";
import type { ReactNode } from "react";
import { IconAlert, IconBack, IconChevron } from "@/components/icons";
import type { Flag } from "@/lib/rules";

export function PageHeader({ title, kicker, back, action }: { title: string; kicker?: ReactNode; back?: string; action?: ReactNode }) {
  return (
    <header className="mb-6 flex items-end justify-between gap-4 lg:mb-8">
      <div className="min-w-0">
        {back && (
          <Link href={back} className="-ml-1 mb-2 inline-flex min-h-10 items-center gap-1 text-sm text-sage lg:hidden">
            <IconBack size={18} /> Today
          </Link>
        )}
        {kicker && <p className="text-sm text-muted">{kicker}</p>}
        <h1 className="text-[2rem] leading-tight lg:text-4xl">{title}</h1>
      </div>
      {action}
    </header>
  );
}

/** A section of a screen. Title, the headline number, and the picture. */
export function Panel({
  title, value, unit, note, href, children, className = "", tone = "paper",
}: { title: string; value?: ReactNode; unit?: string; note?: ReactNode; href?: string; children?: ReactNode; className?: string; tone?: "paper" | "neutral" }) {
  const head = (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 className="font-sans text-sm font-medium text-ink">{title}</h2>
        {value !== undefined && (
          <p className="mt-0.5 text-sage">
            <span className="num text-[1.75rem] leading-none font-semibold">{value}</span>
            {unit && <span className="ml-1 text-sm text-muted">{unit}</span>}
          </p>
        )}
        {note && <p className="mt-1 text-xs text-muted">{note}</p>}
      </div>
      {href && <IconChevron size={18} className="mt-0.5 shrink-0 text-muted" />}
    </div>
  );
  const cls = `block rounded-[var(--radius-panel)] p-5 lg:p-6 ${tone === "neutral" ? "bg-neutral" : "bg-[#FFFCF6] ring-1 ring-line/70"} ${className}`;
  return href ? (
    <Link href={href} className={`${cls} transition-colors hover:ring-moss`}>
      {head}
      {children && <div className="mt-4">{children}</div>}
    </Link>
  ) : (
    <section className={cls}>
      {head}
      {children && <div className="mt-4">{children}</div>}
    </section>
  );
}

/** Rules-engine message. Words carry the meaning; colour only supports it. */
export function FlagNote({ flag }: { flag: Flag }) {
  if (flag.level === "ok") return null;
  const strong = flag.level === "urgent" || flag.level === "doctor";
  return (
    <div role={flag.level === "urgent" ? "alert" : "status"} className={`flex gap-3 rounded-2xl px-4 py-3 text-sm ${strong ? "bg-alert-bg text-alert" : "bg-warn-bg text-gold-ink"}`}>
      <IconAlert size={20} className="mt-0.5 shrink-0" />
      <p>
        <span className="font-medium">{flag.level === "urgent" ? "Needs attention now. " : flag.level === "doctor" ? "Worth telling your doctor. " : ""}</span>
        {flag.message}
      </p>
    </div>
  );
}

export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-[var(--radius-panel)] border border-dashed border-[#C9BFAC] px-5 py-6 text-sm">
      <p className="font-medium text-ink">{title}</p>
      {children && <div className="mt-1 text-muted">{children}</div>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Loading({ label = "Loading your day" }: { label?: string }) {
  return (
    <div role="status" className="grid min-h-[50vh] place-items-center text-sm text-muted">
      <span className="inline-flex items-center gap-3">
        <svg viewBox="-12 -12 24 24" className="size-6 animate-spin motion-reduce:animate-none" aria-hidden>
          <circle r="9" fill="none" stroke="#E3DACA" strokeWidth="3" />
          <circle r="9" fill="none" stroke="#1F4D3A" strokeWidth="3" strokeDasharray="14 60" strokeLinecap="round" />
        </svg>
        {label}…
      </span>
    </div>
  );
}

export const fmt = (n: number | null | undefined, d = 0) =>
  n == null || Number.isNaN(n) ? "—" : n.toLocaleString("en-IN", { maximumFractionDigits: d, minimumFractionDigits: d });

export const hm = (min: number) => `${Math.floor(min / 60)}h ${String(Math.round(min % 60)).padStart(2, "0")}m`;
