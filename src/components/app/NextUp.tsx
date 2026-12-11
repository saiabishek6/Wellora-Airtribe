"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { useAppData } from "./AppData";
import { localHHMM } from "@/lib/time";
import { upcomingSlots, type ReminderRow } from "@/lib/reminders";

type PlanItem = { time: string; kind: string; title: string; detail: string };

/**
 * The "next up" card: the next item from today's AI plan when one exists,
 * otherwise the next reminder from the rules-based schedule.
 */
export function NextUp() {
  const { me, days } = useAppData();
  const [plan, setPlan] = useState<PlanItem[] | null>(null);
  const [reminders, setReminders] = useState<ReminderRow[]>([]);

  useEffect(() => {
    const sb = supabaseBrowser();
    void (async () => {
      const [{ data: r }, { data: p }] = await Promise.all([
        sb.from("reminders").select("id, kind, label, schedule, enabled, last_sent").eq("enabled", true),
        sb.from("ai_outputs").select("output, created_at").eq("kind", "plan").order("created_at", { ascending: false }).limit(1),
      ]);
      setReminders((r ?? []) as ReminderRow[]);
      const latest = p?.[0];
      if (latest && days && new Date(latest.created_at).getTime() >= days.today.date.getTime()) {
        setPlan(((latest.output as { items?: PlanItem[] }).items ?? []) as PlanItem[]);
      }
    })();
  }, [days]);

  if (!me || !days) return null;
  const now = localHHMM(days.tz, new Date());
  const nextPlan = plan?.find((i) => i.time >= now);
  const nextReminder = upcomingSlots(reminders, days.tz, new Date())[0];

  return (
    <section aria-labelledby="next-h" className="rounded-[var(--radius-panel)] bg-sage p-5 text-cream lg:p-6">
      <div className="flex items-center justify-between">
        <h2 id="next-h" className="font-sans text-sm font-medium text-cream/85">Next up</h2>
        <span className="flex gap-4">
          <Link href="/app/reminders" className="text-xs text-cream underline underline-offset-4">Reminders</Link>
          <Link href="/app/plan" className="text-xs text-cream underline underline-offset-4">Today&apos;s plan</Link>
        </span>
      </div>
      {nextPlan ? (
        <div className="mt-2">
          <p className="num text-sm text-gold-light">{nextPlan.time}</p>
          <p className="mt-0.5 font-serif text-xl text-cream">{nextPlan.title}</p>
          <p className="mt-1 text-sm text-cream/85">{nextPlan.detail}</p>
        </div>
      ) : nextReminder ? (
        <div className="mt-2">
          <p className="num text-sm text-gold-light">{nextReminder.time}</p>
          <p className="mt-0.5 font-serif text-xl text-cream">{nextReminder.label}</p>
          <p className="mt-1 text-sm text-cream/85">
            From your reminder schedule. <Link href="/app/plan" className="underline underline-offset-4">Write today&apos;s plan</Link> for meals and timings built around your conditions.
          </p>
        </div>
      ) : (
        <p className="mt-2 text-sm text-cream/85">Nothing else scheduled today. Rest well.</p>
      )}
    </section>
  );
}
