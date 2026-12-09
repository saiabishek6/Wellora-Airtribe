"use client";
import { BandLine, BpZones, C, GlucoseCurve, Glasses, GoalBars, HourlyBars, Hypnogram, Legend, ProteinBlocks, Rings, TimeInRange, TimeTicks, WeightTrend } from "@/components/charts";
import { IconAlert } from "@/components/icons";
import { SAMPLE_BP, SAMPLE_GLUCOSE, SAMPLE_HOURLY, SAMPLE_HRV, SAMPLE_MEALS, SAMPLE_SLEEP, SAMPLE_WEEK, SAMPLE_WEIGHT, type ConditionPage } from "@/lib/site-content";

const RINGS = [
  { label: "Steps", value: 6240, goal: 8000, unit: "steps", color: C.sage },
  { label: "Protein", value: 52, goal: 70, unit: "g", color: C.gold },
  { label: "Water", value: 5, goal: 8, unit: "glasses", color: C.moss },
];

function sampleTir() {
  const v = SAMPLE_GLUCOSE.map((p) => p.v), n = v.length;
  const below = Math.round((v.filter((x) => x < 70).length / n) * 100);
  const above = Math.round((v.filter((x) => x > 140).length / n) * 100);
  return { inRange: 100 - above - below, above, below };
}

/** The hero's live dashboard: the app's own components with a fictional sample day. */
export function HeroDashboard() {
  const tir = sampleTir();
  return (
    <figure className="rounded-[28px] bg-cream p-5 text-ink shadow-[0_30px_60px_-30px_rgba(0,0,0,0.45)] sm:p-6">
      <div className="flex items-baseline justify-between gap-3">
        <p className="font-serif text-xl text-sage">Good morning, Priya</p>
        <p className="text-xs text-muted">Sample day</p>
      </div>
      <div className="mt-4 flex flex-col items-center gap-5 min-[400px]:flex-row">
        <Rings rings={RINGS} size={150} />
        <ul className="grid w-full min-w-0 flex-1 gap-2.5 text-sm">
          {RINGS.map((r) => (
            <li key={r.label} className="flex items-baseline justify-between gap-2">
              <span className="flex items-center gap-2 text-ink"><span aria-hidden className="size-2.5 rounded-full" style={{ background: r.color }} />{r.label}</span>
              <span className="num whitespace-nowrap text-muted"><span className="font-semibold text-sage">{r.value.toLocaleString("en-IN")}</span> / {r.goal.toLocaleString("en-IN")}{r.unit === "g" ? " g" : ""}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="mt-5 rounded-2xl bg-[#FFFCF6] p-4 ring-1 ring-line/70">
        <div className="flex items-baseline justify-between">
          <p className="text-sm font-medium text-ink">Blood sugar</p>
          <p className="text-xs text-muted">{tir.inRange}% in range</p>
        </div>
        <div className="mt-2"><GlucoseCurve points={SAMPLE_GLUCOSE} meals={SAMPLE_MEALS} from={6} to={22} height={96} animate /></div>
      </div>
      <figcaption className="sr-only">A sample Wellora Today screen: three rings for steps, protein and water, and a day of blood sugar with meals marked. All numbers are fictional.</figcaption>
    </figure>
  );
}

export function MoveChart() {
  return (
    <div className="grid gap-4">
      <HourlyBars hours={SAMPLE_HOURLY} />
      <GoalBars values={SAMPLE_WEEK.steps} labels={SAMPLE_WEEK.labels} goal={8000} unit="steps" height={64} />
    </div>
  );
}
export function NourishChart() {
  return (
    <div className="grid gap-5">
      <ProteinBlocks meals={[{ label: "Breakfast", g: 18 }, { label: "Lunch", g: 22 }, { label: "Snack", g: 6 }]} goal={70} />
      <Glasses filled={5} total={8} />
    </div>
  );
}
export function RestChart() {
  return <Hypnogram segments={SAMPLE_SLEEP} start="22:40" end="06:30" height={104} />;
}

export function ConditionChart({ kind }: { kind: ConditionPage["chart"] }) {
  switch (kind) {
    case "protein":
      return <ProteinBlocks meals={[{ label: "Breakfast", g: 20 }, { label: "Lunch", g: 28 }, { label: "Snack", g: 9 }]} goal={70} />;
    case "glucose":
      return (
        <div className="grid gap-4">
          <GlucoseCurve points={SAMPLE_GLUCOSE} meals={SAMPLE_MEALS} from={6} to={22} height={120} />
          <Legend items={[{ color: C.mist, label: "Target 70–140", shape: "band" }, { color: C.sage, label: "Glucose", shape: "line" }, { color: C.gold, label: "Meal" }]} />
          <TimeInRange {...sampleTir()} />
        </div>
      );
    case "bp":
      return <BpZones readings={SAMPLE_BP} />;
    case "thyroid":
      return (
        <div className="grid gap-5">
          <TimeTicks times={["06:30", "10:30"]} color={C.sage} label="Thyroid tablet at 6:30 am; calcium-rich food from 10:30 am" />
          <WeightTrend values={SAMPLE_WEIGHT.values} labels={SAMPLE_WEIGHT.labels} />
        </div>
      );
    case "hrv":
      return <BandLine values={SAMPLE_HRV} labels={SAMPLE_WEEK.labels} band={[35, 55]} unit="Heart rate variability in milliseconds" decimals={0} color={C.sage} />;
    case "diary":
      return <Glasses filled={6} total={8} />;
    case "sleep":
      return <Hypnogram segments={SAMPLE_SLEEP} start="22:40" end="06:30" height={110} />;
    case "allergen":
      return (
        <div role="img" aria-label="Example: a meal photo of poha flagged because it may contain peanut" className="flex gap-3 rounded-2xl bg-alert-bg px-4 py-3 text-sm text-ink">
          <IconAlert size={20} className="mt-0.5 shrink-0 text-alert" />
          <div>
            <p className="font-medium text-alert">May contain peanut, which is on your allergy list.</p>
            <p className="mt-1">Poha with peanuts, 1 plate. Check the ingredients before you eat this. Wellora won&apos;t log it until you confirm.</p>
          </div>
        </div>
      );
  }
}
