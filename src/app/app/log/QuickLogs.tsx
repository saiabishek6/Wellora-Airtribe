"use client";
import { useNow } from "@/lib/use-now";
import Link from "next/link";
import { useState, type FormEvent, type ReactNode } from "react";
import { useAppData } from "@/components/app/AppData";
import { FlagNote, Panel, hm } from "@/components/app/ui";
import { BmiGauge, BpZones, C, Glasses, ZoneBar } from "@/components/charts";
import { IconCheck, IconPlus } from "@/components/icons";
import { Button } from "@/components/ui/Button";
import { Field, Select } from "@/components/ui/Field";
import { bmi } from "@/lib/queries";
import { classifyBp, classifyGlucose, classifyResp, classifyRestingHr, type Flag } from "@/lib/rules";
import { supabaseBrowser } from "@/lib/supabase/client";

/** "2026-12-09T18:40" in the browser's local time, for datetime-local inputs. */
const localNow = () => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
};
const toIso = (local: string) => new Date(local).toISOString();

type Reading = { type: string; value: number; unit: string; taken_at: string; duration_min?: number; meta?: Record<string, unknown> };

async function postReadings(readings: Reading[]) {
  const res = await fetch("/api/readings", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ readings }) });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.message ?? "Not saved");
  if (json.rejected?.length) throw new Error("That value is outside what a device or person can record. Check the number.");
  return json as { accepted: number; flags: Flag[] };
}

function Saved({ children, flag, href, hrefLabel }: { children: ReactNode; flag?: Flag | null; href: string; hrefLabel: string }) {
  return (
    <div role="status" className="mt-4 grid gap-3">
      <p className="flex items-center gap-2 text-sm font-medium text-sage"><IconCheck size={18} /> {children}</p>
      {flag && <FlagNote flag={flag} />}
      <Link href={href} className="text-sm text-sage underline underline-offset-4">{hrefLabel}</Link>
    </div>
  );
}

function When({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return <Field label="When" type="datetime-local" value={value} max={localNow()} onChange={(e) => onChange(e.target.value)} required />;
}

function useSubmit() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const run = async (e: FormEvent, fn: () => Promise<void>) => {
    e.preventDefault();
    setBusy(true); setError(null); setDone(false);
    try { await fn(); setDone(true); } catch (err) { setError(err instanceof Error ? err.message : "Not saved"); }
    setBusy(false);
  };
  return { busy, error, done, setDone, run };
}

const ErrorLine = ({ error }: { error: string | null }) => (error ? <p role="alert" className="text-sm text-alert">{error}</p> : null);

// ---------------------------------------------------------------------------
export function WaterLog() {
  const { me, days, refresh } = useAppData();
  const [busy, setBusy] = useState(false);
  if (!me || !days) return null;
  const add = async (ml: number) => {
    setBusy(true);
    await supabaseBrowser().from("water_logs").insert({ amount_ml: ml });
    await refresh();
    setBusy(false);
  };
  return (
    <Panel title="Water" value={days.today.glasses} unit={`of ${me.goals.water_glasses} glasses today`} note="A glass is 250 ml" className="max-w-2xl">
      <Glasses filled={days.today.glasses} total={me.goals.water_glasses} />
      <div className="mt-4 flex flex-wrap gap-2" aria-live="polite">
        <Button onClick={() => add(250)} disabled={busy} className="bg-moss-deep hover:bg-[#42613A]"><IconPlus size={18} /> Glass, 250 ml</Button>
        <Button variant="secondary" onClick={() => add(500)} disabled={busy}><IconPlus size={18} /> Bottle, 500 ml</Button>
      </div>
    </Panel>
  );
}

// ---------------------------------------------------------------------------
export function ExerciseLog() {
  const { refresh } = useAppData();
  const [type, setType] = useState("Walk");
  const [minutes, setMinutes] = useState("30");
  const [intensity, setIntensity] = useState("moderate");
  const [at, setAt] = useState(localNow);
  const s = useSubmit();
  return (
    <Panel title="Exercise" note="Walks, yoga, cycling, anything that moved you" className="max-w-2xl">
      <form className="grid gap-3" onSubmit={(e) => s.run(e, async () => {
        const { error } = await supabaseBrowser().from("exercise_logs").insert({ type, minutes: Number(minutes), intensity, taken_at: toIso(at) });
        if (error) throw new Error(error.message);
        await refresh();
      })}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Select label="Activity" value={type} onChange={(e) => setType(e.target.value)}>
            {["Walk", "Brisk walk", "Yoga", "Strength", "Cycling", "Running", "Swimming", "Dance", "Sport", "Other"].map((t) => <option key={t}>{t}</option>)}
          </Select>
          <Field label="Minutes" type="number" inputMode="numeric" min={1} max={600} suffix="min" value={minutes} onChange={(e) => setMinutes(e.target.value)} required />
        </div>
        <fieldset>
          <legend className="text-sm font-medium text-ink">How hard</legend>
          <div className="mt-1.5 grid grid-cols-3 gap-2">
            {[["light", "Light", "Could sing"], ["moderate", "Moderate", "Can talk"], ["vigorous", "Hard", "Short words only"]].map(([v, l, d]) => (
              <label key={v} className={`cursor-pointer rounded-xl border px-3 py-2.5 text-center has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-gold ${intensity === v ? "border-sage bg-mist" : "border-line bg-white"}`}>
                <input type="radio" name="intensity" value={v} checked={intensity === v} onChange={() => setIntensity(v)} className="sr-only" />
                <span className="block text-sm font-medium text-ink">{l}</span>
                <span className="block text-xs text-muted">{d}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <When value={at} onChange={setAt} />
        <ErrorLine error={s.error} />
        <div><Button type="submit" disabled={s.busy}>{s.busy ? "Saving" : "Save exercise"}</Button></div>
      </form>
      {s.done && <Saved href="/app/move" hrefLabel="See Move">{type}, {minutes} minutes saved</Saved>}
    </Panel>
  );
}

// ---------------------------------------------------------------------------
export function SleepLog() {
  const now = useNow();
  return now === null ? null : <SleepForm now={now} />;
}

function SleepForm({ now }: { now: number }) {
  const { me, refresh } = useAppData();
  const yesterday = new Date(now - 864e5).toISOString().slice(0, 10);
  const today = new Date(now).toISOString().slice(0, 10);
  const [bed, setBed] = useState(`${yesterday}T${me?.profile.sleep_time?.slice(0, 5) ?? "22:30"}`);
  const [wake, setWake] = useState(`${today}T${me?.profile.wake_time?.slice(0, 5) ?? "06:30"}`);
  const s = useSubmit();
  const mins = Math.round((new Date(wake).getTime() - new Date(bed).getTime()) / 60000);
  const valid = mins > 30 && mins < 16 * 60;
  return (
    <Panel title="Sleep" note="No watch last night? Enter when you went to bed and woke up." className="max-w-2xl">
      <form className="grid gap-3" onSubmit={(e) => s.run(e, async () => {
        if (!valid) throw new Error("Wake time should be after bedtime, and under 16 hours later.");
        await postReadings([{ type: "sleep_stage", value: mins, unit: "min", duration_min: mins, taken_at: toIso(bed), meta: { stage: "light", manual: true } }]);
        await refresh();
      })}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Went to bed" type="datetime-local" value={bed} onChange={(e) => setBed(e.target.value)} required />
          <Field label="Woke up" type="datetime-local" value={wake} onChange={(e) => setWake(e.target.value)} required />
        </div>
        {valid && me && (
          <div className="rounded-2xl bg-neutral/70 px-4 py-3">
            <p className="text-sm text-ink"><span className="num text-lg font-semibold text-sage">{hm(mins)}</span> in bed · goal {hm(me.goals.sleep_min)}</p>
            <div className="mt-2 h-3 overflow-hidden rounded-full bg-track" aria-hidden>
              <div className="h-full rounded-full bg-sage" style={{ width: `${Math.min(100, (mins / me.goals.sleep_min) * 100)}%` }} />
            </div>
          </div>
        )}
        <ErrorLine error={s.error} />
        <div><Button type="submit" disabled={s.busy || !valid}>{s.busy ? "Saving" : "Save sleep"}</Button></div>
      </form>
      {s.done && <Saved href="/app/rest" hrefLabel="See Rest">Sleep saved. Without a watch there are no stages, only the total.</Saved>}
    </Panel>
  );
}

// ---------------------------------------------------------------------------
export function BpLog() {
  const { refresh } = useAppData();
  const [sys, setSys] = useState("");
  const [dia, setDia] = useState("");
  const [pulse, setPulse] = useState("");
  const [at, setAt] = useState(localNow);
  const [flag, setFlag] = useState<Flag | null>(null);
  const s = useSubmit();
  const S = Number(sys), D = Number(dia);
  const ok = S >= 60 && S <= 260 && D >= 30 && D <= 160 && S > D;
  return (
    <Panel title="Blood pressure" note="Sit quietly for five minutes first, arm at heart level" className="max-w-2xl">
      <form className="grid gap-3" onSubmit={(e) => s.run(e, async () => {
        const t = toIso(at);
        const rs: Reading[] = [{ type: "bp_sys", value: S, unit: "mmHg", taken_at: t }, { type: "bp_dia", value: D, unit: "mmHg", taken_at: t }];
        if (pulse) rs.push({ type: "hr", value: Number(pulse), unit: "bpm", taken_at: t, meta: { context: "bp_cuff" } });
        await postReadings(rs);
        setFlag(classifyBp(S, D));
        await refresh();
      })}>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Field label="Top number" hint="Systolic" type="number" inputMode="numeric" min={60} max={260} suffix="mmHg" value={sys} onChange={(e) => { setSys(e.target.value); s.setDone(false); }} required />
          <Field label="Bottom number" hint="Diastolic" type="number" inputMode="numeric" min={30} max={160} suffix="mmHg" value={dia} onChange={(e) => { setDia(e.target.value); s.setDone(false); }} required />
          <Field label="Pulse" hint="Optional" type="number" inputMode="numeric" min={25} max={240} suffix="bpm" value={pulse} onChange={(e) => setPulse(e.target.value)} />
        </div>
        {ok && <BpZones readings={[{ sys: S, dia: D, label: "now" }]} height={96} />}
        <When value={at} onChange={setAt} />
        <ErrorLine error={s.error} />
        <div><Button type="submit" disabled={s.busy || !ok}>{s.busy ? "Saving" : "Save reading"}</Button></div>
      </form>
      {s.done && <Saved flag={flag} href="/app/vitals" hrefLabel="See Vitals">{S}/{D} mmHg saved</Saved>}
    </Panel>
  );
}

// ---------------------------------------------------------------------------
const GLUCOSE_ZONES = [
  { to: 70, label: "low", color: C.alertBg },
  { to: 140, label: "in range", color: C.mist },
  { to: 180, label: "above", color: C.warnBg },
  { to: 300, label: "high", color: C.alertBg },
];
export function GlucoseLog() {
  const { refresh } = useAppData();
  const [v, setV] = useState("");
  const [unit, setUnit] = useState<"mg/dL" | "mmol/L">("mg/dL");
  const [context, setContext] = useState("random");
  const [at, setAt] = useState(localNow);
  const [flag, setFlag] = useState<Flag | null>(null);
  const s = useSubmit();
  const mg = unit === "mmol/L" ? Math.round(Number(v) * 18.016) : Number(v);
  const ok = mg >= 20 && mg <= 600;
  return (
    <Panel title="Blood sugar" note="From a finger-prick meter" className="max-w-2xl">
      <form className="grid gap-3" onSubmit={(e) => s.run(e, async () => {
        await postReadings([{ type: "glucose", value: Number(v), unit, taken_at: toIso(at), meta: { context, source_kind: "meter" } }]);
        setFlag(classifyGlucose(mg));
        await refresh();
      })}>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Reading" type="number" inputMode="decimal" step="any" min={1} max={600} value={v} onChange={(e) => { setV(e.target.value); s.setDone(false); }} required />
          <Select label="Unit" value={unit} onChange={(e) => setUnit(e.target.value as typeof unit)}>
            <option>mg/dL</option><option>mmol/L</option>
          </Select>
        </div>
        <Select label="When was it taken?" value={context} onChange={(e) => setContext(e.target.value)}>
          <option value="fasting">Fasting, before breakfast</option>
          <option value="before_meal">Before a meal</option>
          <option value="after_meal">About 2 hours after a meal</option>
          <option value="bedtime">At bedtime</option>
          <option value="random">Any other time</option>
        </Select>
        {ok && <ZoneBar value={mg} min={40} max={300} unit="mg/dL" zones={GLUCOSE_ZONES} />}
        <When value={at} onChange={setAt} />
        <ErrorLine error={s.error} />
        <div><Button type="submit" disabled={s.busy || !ok}>{s.busy ? "Saving" : "Save reading"}</Button></div>
      </form>
      {s.done && <Saved flag={flag} href="/app/vitals" hrefLabel="See Vitals">{mg} mg/dL saved</Saved>}
    </Panel>
  );
}

// ---------------------------------------------------------------------------
export function WeightLog() {
  const { me, refresh, refreshMe } = useAppData();
  const [v, setV] = useState("");
  const [unit, setUnit] = useState<"kg" | "lb">("kg");
  const [at, setAt] = useState(localNow);
  const s = useSubmit();
  const kg = unit === "lb" ? Math.round(Number(v) * 0.45359237 * 10) / 10 : Number(v);
  const ok = kg >= 20 && kg <= 300;
  const b = ok ? bmi(me?.profile.height_cm, kg) : null;
  return (
    <Panel title="Weight" note="Same time of day each time, ideally morning" className="max-w-2xl">
      <form className="grid gap-3" onSubmit={(e) => s.run(e, async () => {
        await postReadings([{ type: "weight", value: Number(v), unit, taken_at: toIso(at) }]);
        await supabaseBrowser().from("profiles").update({ weight_kg: kg }).eq("id", me!.user.id);
        await Promise.all([refresh(), refreshMe()]);
      })}>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Weight" type="number" inputMode="decimal" step="0.1" min={20} max={660} value={v} onChange={(e) => { setV(e.target.value); s.setDone(false); }} required />
          <Select label="Unit" value={unit} onChange={(e) => setUnit(e.target.value as typeof unit)}><option>kg</option><option>lb</option></Select>
        </div>
        {b && <div className="max-w-56"><BmiGauge bmi={b} /></div>}
        <When value={at} onChange={setAt} />
        <ErrorLine error={s.error} />
        <div><Button type="submit" disabled={s.busy || !ok}>{s.busy ? "Saving" : "Save weight"}</Button></div>
      </form>
      {s.done && <Saved href="/app/vitals" hrefLabel="See Vitals">{kg} kg saved</Saved>}
    </Panel>
  );
}

// ---------------------------------------------------------------------------
export function PulseLog() {
  const { refresh } = useAppData();
  const [v, setV] = useState("");
  const [at, setAt] = useState(localNow);
  const [flag, setFlag] = useState<Flag | null>(null);
  const s = useSubmit();
  const n = Number(v);
  const ok = n >= 25 && n <= 240;
  return (
    <Panel title="Heart rate (pulse)" note="Count beats for 30 seconds at rest and double it" className="max-w-2xl">
      <form className="grid gap-3" onSubmit={(e) => s.run(e, async () => {
        await postReadings([{ type: "hr", value: n, unit: "bpm", taken_at: toIso(at), meta: { context: "manual_rest" } }]);
        setFlag(classifyRestingHr(n));
        await refresh();
      })}>
        <Field label="Beats per minute" type="number" inputMode="numeric" min={25} max={240} suffix="bpm" value={v} onChange={(e) => { setV(e.target.value); s.setDone(false); }} required />
        {ok && <ZoneBar value={n} min={30} max={140} unit="bpm" zones={[{ to: 50, label: "low", color: C.warnBg }, { to: 100, label: "usual at rest", color: C.mist }, { to: 140, label: "high at rest", color: C.warnBg }]} />}
        <When value={at} onChange={setAt} />
        <ErrorLine error={s.error} />
        <div><Button type="submit" disabled={s.busy || !ok}>{s.busy ? "Saving" : "Save pulse"}</Button></div>
      </form>
      {s.done && <Saved flag={flag} href="/app/vitals" hrefLabel="See Vitals">{n} bpm saved</Saved>}
    </Panel>
  );
}

// ---------------------------------------------------------------------------
export function BreathingLog() {
  const { refresh } = useAppData();
  const [v, setV] = useState("");
  const [at, setAt] = useState(localNow);
  const [flag, setFlag] = useState<Flag | null>(null);
  const s = useSubmit();
  const n = Number(v);
  const ok = n >= 4 && n <= 60;
  return (
    <Panel title="Breathing rate" note="Count breaths for one minute while resting" className="max-w-2xl">
      <form className="grid gap-3" onSubmit={(e) => s.run(e, async () => {
        await postReadings([{ type: "resp", value: n, unit: "breaths/min", taken_at: toIso(at), meta: { context: "manual_rest" } }]);
        setFlag(classifyResp(n));
        await refresh();
      })}>
        <Field label="Breaths per minute" type="number" inputMode="numeric" min={4} max={60} suffix="/min" value={v} onChange={(e) => { setV(e.target.value); s.setDone(false); }} required />
        {ok && <ZoneBar value={n} min={6} max={30} unit="breaths per minute" zones={[{ to: 12, label: "slow", color: C.warnBg }, { to: 20, label: "usual", color: C.mist }, { to: 30, label: "fast", color: C.warnBg }]} />}
        <When value={at} onChange={setAt} />
        <ErrorLine error={s.error} />
        <div><Button type="submit" disabled={s.busy || !ok}>{s.busy ? "Saving" : "Save breathing rate"}</Button></div>
      </form>
      {s.done && <Saved flag={flag} href="/app/vitals" hrefLabel="See Vitals">{n} breaths a minute saved</Saved>}
    </Panel>
  );
}
