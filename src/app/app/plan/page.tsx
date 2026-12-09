"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useAppData } from "@/components/app/AppData";
import { Loading, PageHeader, Panel } from "@/components/app/ui";
import { C, MiniRing } from "@/components/charts";
import { IconCheck, IconDrop, IconMove, IconNourish, IconRest, IconVitals, IconWater } from "@/components/icons";
import { Button } from "@/components/ui/Button";
import { upcomingSlots, type ReminderRow } from "@/lib/reminders";
import { CONDITIONS } from "@/lib/rules";
import { supabaseBrowser } from "@/lib/supabase/client";
import { localHHMM } from "@/lib/time";

type Item = { time: string; kind: "meal" | "move" | "water" | "medicine" | "rest" | "check"; title: string; detail: string; protein_g: number };
type Plan = { headline: string; items: Item[]; created_at: string; blocked?: { allergen: string; item: string }[] };
type Rule = { condition: string; rule_key: string; value: { text?: string; note?: string }; approved_by: string | null };

const KIND = {
  meal: { Icon: IconNourish, label: "Meal", color: C.gold },
  move: { Icon: IconMove, label: "Move", color: C.sage },
  water: { Icon: IconWater, label: "Water", color: C.moss },
  medicine: { Icon: IconDrop, label: "Medicine", color: C.alert },
  rest: { Icon: IconRest, label: "Rest", color: C.muted },
  check: { Icon: IconVitals, label: "Check", color: C.sage },
} as const;

export default function PlanPage() {
  const { me, days } = useAppData();
  const [plan, setPlan] = useState<Plan | null | undefined>(undefined);
  const [rules, setRules] = useState<Rule[]>([]);
  const [reminders, setReminders] = useState<ReminderRow[]>([]);
  const [ai, setAi] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!days) return;
    const sb = supabaseBrowser();
    fetch("/api/ai/status").then((r) => r.json()).then((j) => setAi(Boolean(j.connected))).catch(() => setAi(false));
    void (async () => {
      const [{ data: r }, { data: rem }, { data: out }] = await Promise.all([
        sb.from("condition_rules").select("condition, rule_key, value, approved_by").in("rule_key", ["food_focus", "reminders"]),
        sb.from("reminders").select("id, kind, label, schedule, enabled, last_sent").eq("enabled", true),
        sb.from("ai_outputs").select("output, created_at, blocked_by_rules").eq("kind", "plan").order("created_at", { ascending: false }).limit(1),
      ]);
      setRules((r ?? []) as Rule[]);
      setReminders((rem ?? []) as ReminderRow[]);
      const row = out?.[0];
      setPlan(row && new Date(row.created_at).getTime() >= days.today.date.getTime()
        ? { ...(row.output as Omit<Plan, "created_at">), created_at: row.created_at as string, blocked: row.blocked_by_rules as Plan["blocked"] }
        : null);
    })();
  }, [days]);

  if (!me || !days || plan === undefined) return <Loading label="Loading your plan" />;

  async function write() {
    setBusy(true); setErr(null);
    const res = await fetch("/api/ai/plan", { method: "POST" });
    const j = await res.json().catch(() => ({}));
    if (res.ok) setPlan({ headline: j.headline, items: j.items, created_at: j.created_at, blocked: j.blocked });
    else setErr(j.error === "ai_not_connected" ? "AI not connected: set ANTHROPIC_API_KEY on the server to write plans." : j.message ?? "The plan could not be written.");
    setBusy(false);
  }

  const now = localHHMM(days.tz, new Date());
  const mine = rules.filter((r) => me.conditions.includes(r.condition) || (r.condition === "allergies" && me.allergies.length));
  const plannedProtein = plan ? plan.items.reduce((a, i) => a + (i.protein_g || 0), 0) : 0;
  const proteinAfter = Math.round(days.today.protein + plannedProtein);
  const fallback = upcomingSlots(reminders, days.tz, new Date());

  return (
    <>
      <PageHeader title="Plan" kicker="Today, built around your conditions" back="/app/today" />
      <div className="grid gap-5 [&>*]:min-w-0 lg:grid-cols-12 lg:gap-6">
        <section aria-labelledby="plan-h" className="rounded-[var(--radius-panel)] bg-[#FFFCF6] p-5 ring-1 ring-line/70 lg:col-span-8 lg:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 id="plan-h" className="font-sans text-sm font-medium text-ink">Rest of today</h2>
              {plan ? (
                <>
                  <p className="mt-1 font-serif text-xl text-sage">{plan.headline}</p>
                  <p className="mt-0.5 text-xs text-muted">Written at {localHHMM(days.tz, new Date(plan.created_at))} by Claude, checked by Wellora&apos;s rules</p>
                </>
              ) : (
                <p className="mt-1 text-sm text-muted">No plan written today yet. Until then, this is your reminder schedule.</p>
              )}
            </div>
            {ai !== false && <Button onClick={write} disabled={busy} variant={plan ? "secondary" : "primary"}>{busy ? "Writing your plan" : plan ? "Rewrite from now" : "Write today's plan"}</Button>}
          </div>
          {ai === false && <p className="mt-4 rounded-xl bg-neutral px-4 py-3 text-sm text-ink"><strong className="font-medium">AI not connected.</strong> Plans are written by Claude once <code>ANTHROPIC_API_KEY</code> is set on the server.</p>}
          {err && <p role="alert" className="mt-4 text-sm text-alert">{err}</p>}
          {plan?.blocked?.length ? (
            <p className="mt-4 rounded-xl bg-alert-bg px-4 py-3 text-sm text-ink">
              Removed {plan.blocked.length === 1 ? "one suggestion" : `${plan.blocked.length} suggestions`} containing {Array.from(new Set(plan.blocked.map((b) => b.allergen))).join(", ")}, which is on your allergy list.
            </p>
          ) : null}

          <ol className="mt-5 grid gap-0">
            {(plan ? plan.items.map((i) => ({ ...i, key: i.time + i.title })) : fallback.map((f) => ({ time: f.time, kind: (f.kind === "walk" ? "move" : f.kind === "sleep" ? "rest" : f.kind) as Item["kind"], title: f.label, detail: "", protein_g: 0, key: f.id + f.time }))).map((i, idx, arr) => {
              const k = KIND[i.kind] ?? KIND.check;
              const done = i.time < now;
              return (
                <li key={i.key} className="grid grid-cols-[3.25rem_2rem_1fr] gap-x-3">
                  <span className={`num pt-1 text-sm ${done ? "text-muted line-through" : "font-medium text-sage"}`}>{i.time}</span>
                  <span className="flex flex-col items-center">
                    <span className="grid size-8 place-items-center rounded-full text-cream" style={{ background: k.color }} aria-hidden><k.Icon size={16} /></span>
                    {idx < arr.length - 1 && <span className="w-0.5 flex-1 bg-track" aria-hidden />}
                  </span>
                  <div className="min-w-0 pb-5">
                    <p className="text-sm font-medium text-ink"><span className="sr-only">{k.label}: </span>{i.title}</p>
                    {i.detail && <p className="mt-0.5 text-sm text-muted">{i.detail}</p>}
                    {i.protein_g > 0 && <p className="mt-1 text-xs text-gold-ink">About {Math.round(i.protein_g)} g protein</p>}
                  </div>
                </li>
              );
            })}
          </ol>
          {!plan && !fallback.length && <p className="text-sm text-muted">Nothing else scheduled today.</p>}
        </section>

        <div className="grid content-start gap-5 lg:col-span-4">
          {plan && plannedProtein > 0 && (
            <Panel title="Protein if you follow it" value={proteinAfter} unit={`of ${me.goals.protein_g} g`} note={`${Math.round(days.today.protein)} g eaten so far, about ${Math.round(plannedProtein)} g planned`}>
              <MiniRing p={proteinAfter / me.goals.protein_g} color={C.gold} size={64} label={`Protein ${proteinAfter} of ${me.goals.protein_g} grams`} />
            </Panel>
          )}
          <Panel title="Rules your plan follows" note="Set by condition. Pending review by our partner doctors.">
            <ul className="grid gap-3">
              {mine.filter((r) => r.rule_key === "food_focus" && r.condition !== "allergies").map((r) => (
                <li key={r.condition} className="text-sm">
                  <p className="font-medium text-ink">{CONDITIONS.find((c) => c.id === r.condition)?.label ?? r.condition}</p>
                  <p className="text-muted">{r.value.text}</p>
                  <p className="mt-0.5 text-[11px] text-gold-ink">{r.approved_by ? <><IconCheck size={12} className="inline" /> Reviewed by {r.approved_by}</> : "Pending doctor review"}</p>
                </li>
              ))}
              {me.allergies.length > 0 && <li className="text-sm"><p className="font-medium text-ink">Food allergies</p><p className="text-muted">Never suggested, and flagged on meal photos: {me.allergies.join(", ")}.</p></li>}
              {!mine.length && !me.allergies.length && <li className="text-sm text-muted">General healthy-habit guidance. Add conditions under Me to tailor it.</li>}
            </ul>
          </Panel>
          <Link href="/app/reminders" className="rounded-[var(--radius-panel)] bg-neutral p-5 text-sm text-ink hover:bg-mist">
            <span className="font-medium text-sage">Reminders</span>
            <span className="mt-1 block text-muted">{reminders.length} on. Change times or turn on phone notifications.</span>
          </Link>
        </div>
      </div>
    </>
  );
}
