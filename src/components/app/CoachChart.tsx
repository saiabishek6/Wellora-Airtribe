"use client";
import type { CoachChart as ChartId } from "@/lib/coach-charts";
import { BandLine, BpZones, C, GlucoseCurve, GoalBars, TimeInRange, WeightTrend } from "@/components/charts";
import { shortDay } from "@/lib/time";
import { useAppData } from "./AppData";

const TITLES: Record<ChartId, string> = {
  none: "", steps_week: "Steps, last 7 days", active_week: "Active minutes, last 7 days", protein_week: "Protein, last 7 days",
  water_week: "Water, last 7 days", glucose_today: "Blood sugar today", time_in_range: "Blood sugar in range, last 7 days",
  sleep_week: "Sleep, last 7 nights", bp_recent: "Blood pressure, recent readings", heart_week: "Resting heart rate, last 7 days",
  weight_trend: "Weight check-ins",
};

/** Draws the chart the coach chose, from the person's own data on this device. */
export function CoachChart({ id }: { id: ChartId }) {
  const { me, days } = useAppData();
  if (!me || !days || id === "none") return null;
  const week = days.perDay.slice(-7);
  const labels = week.map((d) => d.label);
  let body: React.ReactNode = null;

  switch (id) {
    case "steps_week":
      body = <GoalBars values={week.map((d) => d.steps)} labels={labels} goal={me.goals.steps} unit="steps" />; break;
    case "active_week":
      body = <GoalBars values={week.map((d) => d.activeMin)} labels={labels} goal={me.goals.active_min} unit="active minutes" onColor={C.sage} />; break;
    case "protein_week":
      body = <GoalBars values={week.map((d) => Math.round(d.protein))} labels={labels} goal={me.goals.protein_g} unit="grams of protein" onColor={C.gold} offColor="#E8CD92" />; break;
    case "water_week":
      body = <GoalBars values={week.map((d) => d.glasses)} labels={labels} goal={me.goals.water_glasses} unit="glasses of water" onColor={C.moss} offColor={C.pale} />; break;
    case "glucose_today":
      body = days.glucoseToday.length > 1 ? <GlucoseCurve points={days.glucoseToday} from={6} to={22} height={110} /> : null; break;
    case "time_in_range": {
      const vals = days.glucoseAll.filter((g) => new Date(g.taken_at).getTime() >= week[0].date.getTime()).map((g) => Number(g.value));
      body = vals.length ? <TimeInRange {...days.tir(vals)} /> : null; break;
    }
    case "sleep_week": {
      const nights = days.sleepByDay.slice(-7);
      body = <GoalBars values={nights.map((n) => n.asleepMin / 60)} labels={labels} goal={me.goals.sleep_min / 60} unit="hours asleep" max={9.5} decimals={1} />; break;
    }
    case "bp_recent":
      body = days.bp.length ? <BpZones readings={days.bp.slice(-7).map((b) => ({ sys: b.sys, dia: b.dia, label: shortDay(days.tz, new Date(b.at)) }))} /> : null; break;
    case "heart_week": {
      const r = days.restingByDay.slice(-7);
      body = r.every((v) => v != null) ? <BandLine values={r as number[]} labels={labels} band={[50, 80]} unit="Resting heart rate, bpm" decimals={0} color={C.sage} /> : null; break;
    }
    case "weight_trend":
      body = days.weight.length > 1 ? <WeightTrend values={days.weight.map((w) => w.v)} labels={days.weight.map((w) => shortDay(days.tz, new Date(w.at)))} /> : null; break;
  }
  if (!body) return null;
  return (
    <figure className="mt-3 rounded-2xl bg-[#FFFCF6] p-4 ring-1 ring-line/70">
      <figcaption className="mb-2 text-xs font-medium text-ink">{TITLES[id]}</figcaption>
      {body}
    </figure>
  );
}
