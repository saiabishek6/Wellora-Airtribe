"use client";
import { useAppData } from "@/components/app/AppData";
import { Empty, FlagNote, Loading, PageHeader, Panel, fmt } from "@/components/app/ui";
import { BandLine, BmiGauge, BpZones, C, GlucoseCurve, HeartRange, Legend, TimeInRange, WeightTrend } from "@/components/charts";
import { BP_ZONE_LABEL, bpZone, classifyBp, classifyGlucose, classifyRestingHr } from "@/lib/rules";
import { bmi } from "@/lib/queries";
import { localHHMM, shortDay } from "@/lib/time";

export default function Vitals() {
  const { me, days, loading } = useAppData();
  if (loading || !me || !days) return <Loading />;
  const dayStart = days.today.date.getTime();
  const g = days.glucoseToday;
  const tirToday = days.tir(g.map((p) => p.v));
  const tir14 = days.tir(days.glucoseAll.map((r) => Number(r.value)));
  const peak = g.reduce((a, p) => (p.v > a.v ? p : a), g[0] ?? { t: 0, v: 0 });
  const meals = days.today.meals.map((m) => ({ t: (new Date(m.taken_at).getTime() - dayStart) / 3600_000, label: (m.slot ?? "m")[0].toUpperCase() }));
  const bp7 = days.bp.slice(-7);
  const resting = days.restingByDay.at(-1) ?? days.restingByDay.at(-2);
  const labels7 = days.perDay.slice(-7).map((d) => d.label);
  const hrv = days.hrv.slice(-7);
  const b = bmi(me.profile.height_cm, days.latest.weight?.v ?? me.profile.weight_kg);
  const weights = days.weight.slice(-8);

  return (
    <>
      <PageHeader title="Vitals" kicker="Blood sugar, heart, pressure, breathing, weight" back="/app/today" />
      <div className="grid gap-5 [&>*]:min-w-0 lg:grid-cols-12 lg:gap-6">
        <div className="space-y-3 lg:col-span-12">
          {days.latest.glucose && <FlagNote flag={classifyGlucose(days.latest.glucose.v)} />}
          {days.latest.bp && <FlagNote flag={classifyBp(days.latest.bp.sys, days.latest.bp.dia)} />}
          {resting && <FlagNote flag={classifyRestingHr(resting)} />}
        </div>

        {g.length > 1 ? (
          <Panel title="Blood sugar today" value={fmt(days.latest.glucose?.v)} unit="mg/dL now" note={`Peak ${peak.v} mg/dL at ${localHHMM(days.tz, new Date(dayStart + peak.t * 3600_000))}`} className="lg:col-span-8">
            <GlucoseCurve points={g} meals={meals} from={6} to={22} height={140} />
            <div className="mt-3">
              <Legend items={[{ color: C.mist, label: "Target 70–140", shape: "band" }, { color: C.sage, label: "Glucose", shape: "line" }, { color: C.gold, label: "Meal (B, L, S, D)" }]} />
            </div>
          </Panel>
        ) : (
          <div className="lg:col-span-8"><Empty title="No glucose readings today">Connect a CGM, or add a finger-prick reading from Log.</Empty></div>
        )}
        <div className="grid gap-5 lg:col-span-4 lg:gap-6">
          <Panel title="Time in range today" value={`${tirToday.inRange}%`} note="Share of readings between 70 and 140">
            <TimeInRange {...tirToday} />
          </Panel>
          <Panel title="Last 14 days" value={`${tir14.inRange}%`} note="in range">
            <TimeInRange {...tir14} />
          </Panel>
        </div>

        <Panel title="Heart rate today" value={fmt(days.latest.hr)} unit="bpm now" note={`Each bar is one hour, low to high. Resting ${resting ?? "—"} bpm.`} className="lg:col-span-6">
          {days.hrBuckets.length ? <HeartRange buckets={days.hrBuckets} resting={resting ?? 64} /> : <p className="text-sm text-muted">No heart-rate readings today.</p>}
        </Panel>
        <Panel title="Blood pressure" value={bp7.length ? `${bp7.at(-1)!.sys}/${bp7.at(-1)!.dia}` : "—"} unit="mmHg" note={bp7.length ? `${BP_ZONE_LABEL[bpZone(bp7.at(-1)!.sys, bp7.at(-1)!.dia)]} · last ${bp7.length} readings` : "No readings yet"} className="lg:col-span-6">
          {bp7.length ? (
            <BpZones readings={bp7.map((r) => ({ sys: r.sys, dia: r.dia, label: shortDay(days.tz, new Date(r.at)) }))} />
          ) : (
            <p className="text-sm text-muted">Add a reading from Log, or connect a cuff.</p>
          )}
        </Panel>

        <Panel title="Breathing rate" value={fmt(days.resp.at(-1), 1)} unit="per min" note="Measured while asleep" className="lg:col-span-4">
          {days.resp.slice(-7).every((v) => v != null) ? <BandLine values={days.resp.slice(-7) as number[]} labels={labels7} band={[12, 20]} unit="Breaths per minute" /> : <p className="text-sm text-muted">Not enough nights yet.</p>}
        </Panel>
        <Panel title="Heart rate variability" value={fmt(hrv.at(-1))} unit="ms" note="Higher than your usual usually means better recovery" className="lg:col-span-4">
          {hrv.every((v) => v != null) ? <BandLine values={hrv as number[]} labels={labels7} band={[35, 55]} unit="HRV in milliseconds" decimals={0} color={C.sage} /> : <p className="text-sm text-muted">Not enough nights yet.</p>}
        </Panel>
        <Panel title="Weight" value={fmt(days.latest.weight?.v ?? me.profile.weight_kg, 1)} unit="kg" note={weights.length > 1 ? `${(weights.at(-1)!.v - weights[0].v).toFixed(1)} kg over ${weights.length} check-ins` : "Add check-ins from Log"} className="lg:col-span-4">
          <div className="flex items-center gap-3">
            {weights.length > 1 && <div className="min-w-0 flex-1"><WeightTrend values={weights.map((w) => w.v)} labels={weights.map((w) => shortDay(days.tz, new Date(w.at)))} /></div>}
            {b && <BmiGauge bmi={b} size={weights.length > 1 ? 112 : 150} />}
          </div>
        </Panel>
      </div>
    </>
  );
}
