"use client";
import { useNow } from "@/lib/use-now";
import { useEffect, useState } from "react";
import { useAppData } from "@/components/app/AppData";
import { Loading, PageHeader, fmt, hm } from "@/components/app/ui";
import { BpZones, GoalBars, TimeInRange, WeightTrend } from "@/components/charts";
import { Button } from "@/components/ui/Button";
import { bmi } from "@/lib/queries";
import { BP_ZONE_LABEL, bpZone, classifyBp, classifyGlucose, CONDITIONS } from "@/lib/rules";
import { supabaseBrowser } from "@/lib/supabase/client";
import { shortDay } from "@/lib/time";

type Med = { name: string; timing: string | null; note: string | null };
const avg = (v: (number | null)[]) => { const x = v.filter((n): n is number => n != null && n > 0); return x.length ? x.reduce((a, b) => a + b, 0) / x.length : null; };

/** Two weeks on one page, written for a doctor: numbers first, plain labels, no advice. */
export default function Report() {
  const { me, days } = useAppData();
  const [meds, setMeds] = useState<Med[]>([]);
  useEffect(() => {
    void (async () => {
      const { data } = await supabaseBrowser().from("medicines").select("name, timing, note");
      setMeds((data ?? []) as Med[]);
    })();
  }, []);
  const now = useNow();
  if (!me || !days) return <Loading label="Preparing the report" />;

  const p = me.profile;
  const from = days.perDay[0].date, to = days.perDay.at(-1)!.date;
  const g = days.glucoseAll.map((r) => Number(r.value));
  const tir = days.tir(g);
  const bp = days.bp.slice(-14);
  const weights = days.weight;
  const age = p.dob && now ? Math.floor((now - new Date(p.dob).getTime()) / (365.25 * 864e5)) : null;
  const zoneCounts = bp.reduce<Record<string, number>>((a, r) => { const z = BP_ZONE_LABEL[bpZone(r.sys, r.dia)]; a[z] = (a[z] ?? 0) + 1; return a; }, {});
  const summaryLines = [
    bp.length ? `Blood pressure: ${Object.entries(zoneCounts).map(([z, n]) => `${n} ${z.toLowerCase()}`).join(", ")} (of ${bp.length} readings).` : null,
    g.length ? `Glucose: ${tir.above}% of readings above 140 mg/dL, ${tir.below}% below 70; highest ${Math.max(...g)}, lowest ${Math.min(...g)} mg/dL.` : null,
    ...[days.latest.glucose ? classifyGlucose(days.latest.glucose.v) : null, days.latest.bp ? classifyBp(days.latest.bp.sys, days.latest.bp.dia) : null]
      .filter((f) => f && (f.level === "doctor" || f.level === "urgent")).map((f) => `Latest flag: ${f!.message}`),
  ].filter(Boolean) as string[];
  const row = "flex justify-between gap-4 border-b border-line/70 py-1.5 text-sm";

  return (
    <article className="report">
      <div className="print:hidden"><PageHeader title="Doctor report" kicker="Print it or save as PDF for your next visit" back="/app/me" action={<Button onClick={() => window.print()}>Print or save PDF</Button>} /></div>
      <div className="rounded-[var(--radius-panel)] bg-white p-6 ring-1 ring-line/70 print:rounded-none print:p-0 print:ring-0 lg:p-10">
        <header className="flex flex-wrap items-end justify-between gap-3 border-b-2 border-sage pb-3">
          <div>
            <h2 className="font-serif text-2xl text-sage">{p.name}</h2>
            <p className="text-sm text-ink">{[age && `${age} y`, p.sex, p.height_cm && `${p.height_cm} cm`, p.weight_kg && `${p.weight_kg} kg`, bmi(p.height_cm, p.weight_kg) && `BMI ${fmt(bmi(p.height_cm, p.weight_kg), 1)}`].filter(Boolean).join(" · ")}</p>
          </div>
          <p className="text-sm text-muted">{shortDay(days.tz, from)} to {shortDay(days.tz, to)}, {to.getFullYear()}</p>
        </header>

        <section className="mt-5 grid gap-6 sm:grid-cols-2">
          <div>
            <h3 className="font-sans text-sm font-semibold text-ink">Conditions</h3>
            <p className="mt-1 text-sm text-ink">{me.conditions.map((c) => CONDITIONS.find((x) => x.id === c)?.label ?? c).join(", ") || "None recorded"}</p>
            <h3 className="mt-3 font-sans text-sm font-semibold text-ink">Allergies</h3>
            <p className="mt-1 text-sm text-ink">{me.allergies.join(", ") || "None recorded"}</p>
            <h3 className="mt-3 font-sans text-sm font-semibold text-ink">Medicines (as entered by the patient)</h3>
            <ul className="mt-1 text-sm text-ink">{meds.length ? meds.map((m) => <li key={m.name}>{m.name}{m.timing ? `, ${m.timing.slice(0, 5)}` : ""}{m.note ? ` (${m.note})` : ""}</li>) : <li>None recorded</li>}</ul>
          </div>
          <div>
            <h3 className="font-sans text-sm font-semibold text-ink">14-day averages</h3>
            <div className="mt-1">
              <p className={row}><span>Steps per day</span><span className="num">{fmt(avg(days.perDay.map((d) => d.steps)))}</span></p>
              <p className={row}><span>Sleep per night</span><span className="num">{avg(days.sleepByDay.map((s) => s.asleepMin)) ? hm(avg(days.sleepByDay.map((s) => s.asleepMin))!) : "—"}</span></p>
              <p className={row}><span>Resting heart rate</span><span className="num">{fmt(avg(days.restingByDay))} bpm</span></p>
              <p className={row}><span>Breathing rate (sleep)</span><span className="num">{fmt(avg(days.resp), 1)} /min</span></p>
              <p className={row}><span>Glucose, mean</span><span className="num">{g.length ? `${fmt(avg(g))} mg/dL` : "—"}</span></p>
              <p className={row}><span>Glucose, range</span><span className="num">{g.length ? `${Math.min(...g)}–${Math.max(...g)} mg/dL` : "—"}</span></p>
              <p className={row}><span>Protein per day (logged)</span><span className="num">{fmt(avg(days.perDay.map((d) => d.protein)))} g</span></p>
            </div>
          </div>
        </section>

        {summaryLines.length > 0 && (
          <section className="mt-6 rounded-xl bg-neutral p-4 print:border print:border-line">
            <h3 className="font-sans text-sm font-semibold text-ink">Summary of readings</h3>
            <ul className="mt-1 list-disc pl-5 text-sm text-ink">{summaryLines.map((l) => <li key={l}>{l}</li>)}</ul>
          </section>
        )}

        <section className="mt-6 grid gap-6 sm:grid-cols-2 print:break-inside-avoid">
          <div>
            <h3 className="font-sans text-sm font-semibold text-ink">Blood pressure, last {bp.length} readings</h3>
            {bp.length ? <>
              <BpZones readings={bp.map((r) => ({ sys: r.sys, dia: r.dia, label: shortDay(days.tz, new Date(r.at)) }))} />
              <table className="mt-2 w-full text-left text-xs">
                <thead><tr className="text-muted"><th className="py-1 font-medium">Date</th><th className="font-medium">mmHg</th><th className="font-medium">Category</th></tr></thead>
                <tbody>{bp.slice(-8).map((r) => <tr key={r.at} className="border-t border-line/70"><td className="py-1">{new Date(r.at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: days.tz })}</td><td className="num">{r.sys}/{r.dia}</td><td>{BP_ZONE_LABEL[bpZone(r.sys, r.dia)]}</td></tr>)}</tbody>
              </table>
            </> : <p className="text-sm text-muted">No readings.</p>}
          </div>
          <div>
            <h3 className="font-sans text-sm font-semibold text-ink">Glucose time in range (70–140 mg/dL), 14 days</h3>
            {g.length ? <TimeInRange {...tir} /> : <p className="text-sm text-muted">No readings.</p>}
            <h3 className="mt-5 font-sans text-sm font-semibold text-ink">Weight</h3>
            {weights.length > 1 ? <WeightTrend values={weights.map((w) => w.v)} labels={weights.map((w) => shortDay(days.tz, new Date(w.at)))} /> : <p className="text-sm text-muted">{weights[0] ? `${weights[0].v} kg` : "No check-ins."}</p>}
          </div>
        </section>

        <section className="mt-6 print:break-inside-avoid">
          <h3 className="font-sans text-sm font-semibold text-ink">Daily steps</h3>
          <GoalBars values={days.perDay.map((d) => d.steps)} labels={days.perDay.map((d) => d.label)} goal={me.goals.steps} unit="steps" height={70} />
        </section>

        <footer className="mt-6 border-t border-line pt-3 text-xs text-muted">
          From Wellora: readings from connected devices and entries the patient logged. Not a diagnosis. Generated {new Date().toLocaleString("en-IN", { timeZone: days.tz })}.
        </footer>
      </div>
    </article>
  );
}
