"use client";
import { useAppData } from "@/components/app/AppData";
import { Empty, Loading, PageHeader, Panel, fmt } from "@/components/app/ui";
import { C, GoalBars, HourlyBars, MiniRing, Streak } from "@/components/charts";

export default function Move() {
  const { me, days, loading } = useAppData();
  if (loading || !me || !days) return <Loading />;
  const goal = me.goals.steps;
  const t = days.today;
  const week = days.perDay.slice(-7);
  const pct = Math.round((t.steps / goal) * 100);
  const km = (t.steps * 0.72) / 1000; // average stride ~0.72 m
  let streak = 0;
  for (let i = days.perDay.length - 2; i >= 0 && days.perDay[i].steps >= goal; i--) streak++;
  const avg14 = Math.round(days.perDay.slice(0, -1).reduce((a, d) => a + d.steps, 0) / Math.max(days.perDay.length - 1, 1));

  return (
    <>
      <PageHeader title="Move" kicker="Steps and activity" back="/app/today" />
      <div className="grid gap-5 [&>*]:min-w-0 lg:grid-cols-12 lg:gap-6">
        <Panel title="Steps today" value={fmt(t.steps)} unit={`of ${fmt(goal)}`} note={`${pct}% of your goal`} className="lg:col-span-7">
          <div className="flex items-end gap-4">
            <MiniRing p={t.steps / goal} color={C.sage} size={76} label={`${pct}% of step goal`} />
            <div className="min-w-0 flex-1"><HourlyBars hours={t.hours} height={70} /></div>
          </div>
        </Panel>
        <div className="grid grid-cols-2 gap-3 lg:col-span-5 lg:gap-5">
          <Panel title="Distance" value={fmt(km, 1)} unit="km" note="from steps" />
          <Panel title="Active" value={fmt(t.activeMin)} unit="min" note={`goal ${me.goals.active_min} min`}>
            <MiniRing p={t.activeMin / me.goals.active_min} color={C.moss} size={40} label={`${t.activeMin} of ${me.goals.active_min} active minutes`} />
          </Panel>
          <Panel title="Goal streak" value={streak} unit={streak === 1 ? "day" : "days"} note="days in a row at 8,000+" className="col-span-2">
            <Streak met={week.map((d) => d.steps >= goal)} labels={week.map((d) => d.label)} />
          </Panel>
        </div>
        <Panel title="This week" note="Dashed gold line is your goal. A tick marks days you reached it." className="lg:col-span-6">
          <GoalBars values={week.map((d) => d.steps)} labels={week.map((d) => d.label)} goal={goal} unit="steps" />
        </Panel>
        <Panel title="Last 14 days" value={fmt(avg14)} unit="steps a day on average" className="lg:col-span-6">
          <GoalBars values={days.perDay.map((d) => d.steps)} labels={days.perDay.map((d) => d.label)} goal={goal} unit="steps" />
        </Panel>
        <section className="lg:col-span-12">
          <h2 className="mb-3 font-sans text-sm font-medium text-muted">Exercise this week</h2>
          {week.flatMap((d) => d.exercise).length ? (
            <ul className="divide-y divide-line rounded-[var(--radius-panel)] bg-[#FFFCF6] ring-1 ring-line/70">
              {week.flatMap((d) => d.exercise).reverse().map((e, i) => (
                <li key={i} className="flex items-center justify-between px-5 py-3 text-sm">
                  <span className="text-ink">{e.type} <span className="text-muted">· {e.intensity}</span></span>
                  <span className="num font-medium text-sage">{e.minutes} min</span>
                </li>
              ))}
            </ul>
          ) : (
            <Empty title="No workouts logged this week">Use Log to add a walk, yoga or a strength session. Watch workouts will appear here automatically later.</Empty>
          )}
        </section>
      </div>
    </>
  );
}
