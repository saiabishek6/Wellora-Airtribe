"use client";
import { useAppData } from "@/components/app/AppData";
import { Empty, Loading, PageHeader, Panel, fmt, hm } from "@/components/app/ui";
import { BandLine, C, GoalBars, Hypnogram, Legend, type Stage } from "@/components/charts";

export default function Rest() {
  const { me, days, loading } = useAppData();
  if (loading || !me || !days) return <Loading />;
  const night = days.lastNight;
  const goalH = me.goals.sleep_min / 60;
  const week = days.sleepByDay.slice(-7);
  const labels = days.perDay.slice(-7).map((d) => d.label);
  const totals = (["deep", "light", "rem", "awake"] as Stage[]).map((s) => ({
    s, m: (night?.segs ?? []).filter((x) => x.stage === s).reduce((a, x) => a + x.min, 0),
  }));
  const resp = days.resp.slice(-7);

  if (!night?.segs.length)
    return (
      <>
        <PageHeader title="Rest" kicker="Sleep" back="/app/today" />
        <Empty title="No sleep data yet">Wear a connected watch to bed and your sleep stages appear here in the morning.</Empty>
      </>
    );

  return (
    <>
      <PageHeader title="Rest" kicker="Sleep" back="/app/today" />
      <div className="grid gap-5 [&>*]:min-w-0 lg:grid-cols-12 lg:gap-6">
        <Panel title="Asleep last night" value={hm(night.asleepMin)} note={days.lastNightSpan ? `${days.lastNightSpan.start} to ${days.lastNightSpan.end}` : undefined} className="lg:col-span-7">
          <Hypnogram segments={night.segs} start={days.lastNightSpan?.start ?? ""} end={days.lastNightSpan?.end ?? ""} height={120} />
          <div className="mt-3">
            <Legend items={[{ color: C.sage, label: "Deep" }, { color: C.moss, label: "Light" }, { color: C.leaf, label: "REM" }, { color: C.gold, label: "Awake" }]} />
          </div>
        </Panel>
        <section className="grid grid-cols-2 gap-3 lg:col-span-5 lg:gap-5" aria-label="Time in each stage">
          {totals.map(({ s, m }) => (
            <Panel key={s} title={s === "rem" ? "REM" : s[0].toUpperCase() + s.slice(1)} value={hm(m)} note={`${Math.round((m / Math.max(night.asleepMin, 1)) * 100)}% of sleep`} />
          ))}
        </section>
        <Panel title="7 nights" note={`Dashed line is your ${fmt(goalH, 1)}-hour goal`} className="lg:col-span-6">
          <GoalBars values={week.map((n) => n.asleepMin / 60)} labels={labels} goal={goalH} unit="hours asleep" max={9.5} decimals={1} />
        </Panel>
        <Panel title="Breathing while asleep" value={fmt(resp.at(-1), 1)} unit="breaths/min" note="The shaded band is the usual 12–20" className="lg:col-span-6">
          {resp.every((v) => v != null) ? (
            <BandLine values={resp as number[]} labels={labels} band={[12, 20]} unit="Breaths per minute" />
          ) : (
            <p className="text-sm text-muted">Not enough nights yet.</p>
          )}
        </Panel>
      </div>
    </>
  );
}
