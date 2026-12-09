"use client";
import Link from "next/link";
import { useState } from "react";
import { useAppData } from "@/components/app/AppData";
import { Empty, FlagNote, Loading, Panel, fmt, hm } from "@/components/app/ui";
import { C, GlucoseCurve, HourlyBars, Rings, Sparkline, starts } from "@/components/charts";
import { IconPlus } from "@/components/icons";
import { NextUp } from "@/components/app/NextUp";
import { supabaseBrowser } from "@/lib/supabase/client";
import { BP_ZONE_LABEL, bpZone, classifyBp, classifyGlucose, worst } from "@/lib/rules";
import { firstName } from "@/lib/queries";
import { greeting } from "@/lib/time";

export default function Today() {
  const { me, days, loading, refresh } = useAppData();
  const [extraGlasses, setExtraGlasses] = useState(0);
  const [saving, setSaving] = useState(false);

  if (loading || !me || !days) return <Loading />;
  const { goals } = me;
  const t = days.today;
  const glasses = t.glasses + extraGlasses;

  const rings = [
    { label: "Steps", value: t.steps, goal: goals.steps, unit: "steps", color: C.sage, href: "/app/move" },
    { label: "Protein", value: t.protein, goal: goals.protein_g, unit: "g", color: C.gold, href: "/app/nourish" },
    { label: "Water", value: glasses, goal: goals.water_glasses, unit: "glasses", color: C.moss, href: "/app/nourish" },
  ];

  async function addGlass() {
    setSaving(true);
    setExtraGlasses((n) => n + 1);
    const { error } = await supabaseBrowser().from("water_logs").insert({ amount_ml: 250 });
    if (error) setExtraGlasses((n) => n - 1);
    await refresh();
    setExtraGlasses(0);
    setSaving(false);
  }

  const flags = [
    days.latest.glucose && classifyGlucose(days.latest.glucose.v),
    days.latest.bp && classifyBp(days.latest.bp.sys, days.latest.bp.dia),
  ].filter(Boolean) as ReturnType<typeof classifyGlucose>[];
  const top = worst(flags);
  const hrRecent = days.hrBuckets.slice(-12).map((b) => b.max);
  const sleepMin = days.lastNight?.asleepMin ?? 0;
  const bp = days.latest.bp;
  const date = new Intl.DateTimeFormat("en-IN", { timeZone: days.tz, weekday: "long", day: "numeric", month: "long" }).format(new Date());
  const meals = t.meals.map((m) => ({ t: new Date(m.taken_at).getTime(), label: (m.slot ?? "m")[0].toUpperCase() }));
  const dayStart = days.today.date.getTime();

  return (
    <div className="space-y-5 lg:space-y-6">
      <header>
        <p className="text-sm text-muted">{date}</p>
        <h1 className="text-[2rem] leading-tight lg:text-4xl">{greeting(days.tz)}, {firstName(me.profile)}</h1>
      </header>

      {top && top.level !== "ok" && <FlagNote flag={top} />}

      <div className="grid gap-5 [&>*]:min-w-0 lg:grid-cols-12 lg:gap-6">
        {/* Rings: the one picture that sums up the day */}
        <section aria-labelledby="rings-h" className="rounded-[var(--radius-panel)] bg-neutral p-5 lg:col-span-5 lg:p-7">
          <h2 id="rings-h" className="sr-only">Today&apos;s rings</h2>
          <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center lg:flex-col 2xl:flex-row">
            <Rings rings={rings} size={208} />
            <ul className="w-full space-y-1">
              {rings.map((r) => (
                <li key={r.label}>
                  <Link href={r.href} className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-mist">
                    <span aria-hidden className="size-3 shrink-0 rounded-full" style={{ background: r.color }} />
                    <span className="flex-1 text-sm text-ink">{r.label}</span>
                    <span className="num text-right text-sm whitespace-nowrap">
                      <strong className="text-lg font-semibold text-sage">{fmt(r.value)}</strong>
                      <span className="text-muted"> / {fmt(r.goal)}{r.unit === "steps" ? "" : ` ${r.unit}`}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <button
            type="button" onClick={addGlass} disabled={saving}
            className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-moss-deep px-5 text-sm font-medium text-white hover:bg-[#42613A] disabled:opacity-70 sm:w-auto"
          >
            <IconPlus size={18} /> Glass of water
          </button>
          <p className="sr-only" aria-live="polite">{glasses} of {goals.water_glasses} glasses logged</p>
        </section>

        <div className="space-y-5 lg:col-span-7 lg:space-y-6">
          <NextUp />
          <Panel title="Steps by hour" value={fmt(t.steps)} unit={`of ${fmt(goals.steps)}`} note={`${Math.round((t.steps / goals.steps) * 100)}% of your goal`} href="/app/move">
            <HourlyBars hours={t.hours} />
          </Panel>
        </div>
      </div>

      <section aria-labelledby="vitals-h">
        <h2 id="vitals-h" className="mb-3 font-sans text-sm font-medium text-muted">Vitals</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-5">
          <Panel title="Heart rate" value={fmt(days.latest.hr)} unit="bpm" note={days.restingByDay.at(-1) ? `resting ${days.restingByDay.at(-1)}` : undefined} href="/app/vitals">
            <Sparkline values={hrRecent} color={C.moss} label={`Heart rate, last ${hrRecent.length} hours, highs ${hrRecent.join(", ")} bpm`} />
          </Panel>
          <Panel title="Blood sugar" value={fmt(days.latest.glucose?.v)} unit="mg/dL" note={`${days.tir(days.glucoseToday.map((p) => p.v)).inRange}% in range today`} href="/app/vitals">
            <Sparkline values={days.glucoseToday.slice(-32).map((p) => p.v)} band={[70, 140]} lo={50} hi={200} label="Blood sugar, last 8 hours, with the 70 to 140 target band" />
          </Panel>
          <Panel title="Sleep" value={sleepMin ? hm(sleepMin) : "—"} note={sleepMin ? `goal ${hm(goals.sleep_min)}` : "no sleep data yet"} href="/app/rest">
            <SleepStrip segs={days.lastNight?.segs ?? []} />
          </Panel>
          <Panel title="Blood pressure" value={bp ? `${bp.sys}/${bp.dia}` : "—"} unit="mmHg" note={bp ? BP_ZONE_LABEL[bpZone(bp.sys, bp.dia)] : "no readings yet"} href="/app/vitals">
            <BpStrip sys={bp?.sys} />
          </Panel>
        </div>
      </section>

      {days.glucoseToday.length > 4 && (
        <Panel title="Blood sugar today" note="Green band is your 70–140 mg/dL target. Gold dots are meals." href="/app/vitals">
          <GlucoseCurve
            animate
            points={days.glucoseToday}
            meals={meals.map((m) => ({ t: (m.t - dayStart) / 3600_000, label: m.label }))}
            from={0}
            to={24}
            height={110}
          />
        </Panel>
      )}

      {!days.hasDeviceData && (
        <Empty title="No device data yet" action={<Link href="/app/me#devices" className="text-sm font-medium text-sage underline underline-offset-4">Connect a device</Link>}>
          Steps, heart rate, sleep and glucose appear here once a watch or sensor is connected.
        </Empty>
      )}
    </div>
  );
}

/** Tiny horizontal hypnogram for the sleep tile. */
function SleepStrip({ segs }: { segs: { stage: string; min: number }[] }) {
  const tot = segs.reduce((a, s) => a + s.min, 0) || 1;
  const color: Record<string, string> = { deep: C.sage, light: C.moss, rem: C.leaf, awake: C.gold };
  const lvl: Record<string, number> = { awake: 0, rem: 1, light: 2, deep: 3 };
  const xs = starts(segs.map((s) => (s.min / tot) * 100));
  return (
    <svg viewBox="0 0 100 26" className="block h-auto w-full" role="img" aria-label="Sleep stages last night">
      {segs.length === 0 && <line x1={0} x2={100} y1={13} y2={13} stroke={C.track} strokeDasharray="3 3" />}
      {segs.map((s, i) => {
        const w = (s.min / tot) * 100;
        return <rect key={i} x={xs[i]} y={lvl[s.stage] * 6 + 1} width={Math.max(w - 0.6, 0.6)} height={5} rx={1.5} fill={color[s.stage]} />;
      })}
    </svg>
  );
}

/** Where the latest systolic sits on the zone scale. */
function BpStrip({ sys }: { sys?: number }) {
  const zones: [number, number, string][] = [[95, 120, C.mist], [120, 130, C.warnBg], [130, 140, C.alertBg], [140, 170, "#EDCBBE"]];
  const x = (v: number) => ((Math.min(Math.max(v, 95), 170) - 95) / 75) * 100;
  return (
    <svg viewBox="0 0 100 26" className="block h-auto w-full" role="img" aria-label={sys ? `Systolic ${sys} on the zone scale` : "No blood pressure readings"}>
      {zones.map(([a, b, c]) => <rect key={a} x={x(a)} y={8} width={x(b) - x(a)} height={10} fill={c} />)}
      {sys && <path d={`M${x(sys)} 6l-4-5h8z`} fill={C.sage} />}
      {sys && <rect x={x(sys) - 1} y={6} width={2} height={14} fill={C.sage} />}
    </svg>
  );
}
