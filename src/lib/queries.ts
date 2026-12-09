/**
 * Data the screens need, read with the browser client (RLS scopes every query to
 * the signed-in user). Pure shaping lives here so Today, Move, Nourish, Vitals and
 * Rest all compute numbers the same way.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { DEFAULT_TZ, localDayStart, localHour, weekdayLetter, localHHMM } from "./time";
import type { Stage } from "@/components/charts";

export type Profile = {
  id: string; name: string | null; dob: string | null; sex: string | null;
  height_cm: number | null; weight_kg: number | null; diet_type: string | null;
  wake_time: string | null; sleep_time: string | null; timezone: string;
  onboarded_at: string | null; consent_at: string | null;
};

export type Goals = { steps: number; protein_g: number; water_glasses: number; sleep_min: number; active_min: number };

type Reading = { type: string; value: number; taken_at: string; duration_min: number | null; meta: Record<string, unknown> };
type Meal = { id: string; taken_at: string; slot: string | null; title: string | null; kcal: number | null; protein_g: number | null; carbs_g: number | null; fat_g: number | null; gi_band: string | null; source: string; photo_path: string | null; items: unknown };

export async function loadProfile(sb: SupabaseClient) {
  const { data: auth } = await sb.auth.getUser();
  if (!auth.user) return null;
  const [{ data: profile }, { data: conditions }, { data: allergies }, { data: goals }] = await Promise.all([
    sb.from("profiles").select("*").eq("id", auth.user.id).single(),
    sb.from("conditions").select("condition"),
    sb.from("allergies").select("allergen, severity"),
    sb.from("goals").select("kind, target, from_date").order("from_date", { ascending: false }),
  ]);
  const g: Goals = { steps: 8000, protein_g: 60, water_glasses: 8, sleep_min: 450, active_min: 30 };
  const seen = new Set<string>();
  for (const row of goals ?? []) {
    if (seen.has(row.kind)) continue;
    seen.add(row.kind);
    (g as Record<string, number>)[row.kind] = Number(row.target);
  }
  return {
    user: auth.user,
    profile: profile as Profile,
    conditions: (conditions ?? []).map((c) => c.condition as string),
    allergies: (allergies ?? []).map((a) => a.allergen as string),
    goals: g,
  };
}
export type Me = NonNullable<Awaited<ReturnType<typeof loadProfile>>>;

/** Everything for the last `days` days, shaped per local day. Day index 0 = oldest, last = today. */
export async function loadDays(sb: SupabaseClient, tz = DEFAULT_TZ, days = 14) {
  const now = new Date();
  const start = localDayStart(tz, now, -(days - 1));
  const sleepFrom = new Date(start.getTime() - 6 * 3600_000); // last night's sleep began before midnight
  const since = start.toISOString();

  const [readingsRes, mealsRes, waterRes, exRes] = await Promise.all([
    fetchAllReadings(sb, sleepFrom.toISOString()),
    sb.from("meals").select("id, taken_at, slot, title, kcal, protein_g, carbs_g, fat_g, gi_band, source, photo_path, items").gte("taken_at", since).order("taken_at"),
    sb.from("water_logs").select("taken_at, amount_ml").gte("taken_at", since),
    sb.from("exercise_logs").select("taken_at, type, minutes, intensity").gte("taken_at", since).order("taken_at"),
  ]);

  const dayStarts = Array.from({ length: days }, (_, i) => localDayStart(tz, now, -(days - 1 - i)).getTime());
  const dayIndex = (iso: string) => {
    const t = new Date(iso).getTime();
    for (let i = days - 1; i >= 0; i--) if (t >= dayStarts[i]) return i;
    return -1;
  };
  const readings = readingsRes as Reading[];
  const meals = (mealsRes.data ?? []) as Meal[];
  const water = waterRes.data ?? [];
  const exercise = exRes.data ?? [];

  const perDay = dayStarts.map((ms, i) => ({
    date: new Date(ms), label: weekdayLetter(tz, new Date(ms + 12 * 3600_000)), index: i,
    steps: 0, hours: Array(24).fill(0) as number[], glasses: 0, waterMl: 0,
    protein: 0, kcal: 0, carbs: 0, fat: 0, meals: [] as Meal[],
    activeMin: 0, exercise: [] as typeof exercise,
  }));

  for (const r of readings) {
    if (r.type !== "steps") continue;
    const i = dayIndex(r.taken_at);
    if (i < 0) continue;
    perDay[i].steps += Number(r.value);
    perDay[i].hours[Math.floor(localHour(tz, r.taken_at))] += Number(r.value);
  }
  for (const w of water) {
    const i = dayIndex(w.taken_at);
    if (i < 0) continue;
    perDay[i].glasses += 1;
    perDay[i].waterMl += w.amount_ml;
  }
  for (const m of meals) {
    const i = dayIndex(m.taken_at);
    if (i < 0) continue;
    const d = perDay[i];
    d.meals.push(m);
    d.protein += Number(m.protein_g ?? 0);
    d.kcal += Number(m.kcal ?? 0);
    d.carbs += Number(m.carbs_g ?? 0);
    d.fat += Number(m.fat_g ?? 0);
  }
  for (const e of exercise) {
    const i = dayIndex(e.taken_at);
    if (i < 0) continue;
    perDay[i].activeMin += e.minutes;
    perDay[i].exercise.push(e);
  }

  // Active minutes from the watch: hours with steady walking count when nothing was logged.
  for (const d of perDay) {
    if (d.activeMin === 0) d.activeMin = d.hours.reduce((a, s) => a + (s > 700 ? Math.min(60, Math.round(s / 100)) : 0), 0);
  }

  const today = perDay[days - 1];
  const todayStart = dayStarts[days - 1];
  const of = (type: string) => readings.filter((r) => r.type === type);

  // Glucose today, as (local hour, value)
  const glucoseToday = of("glucose").filter((r) => new Date(r.taken_at).getTime() >= todayStart)
    .map((r) => ({ t: localHour(tz, r.taken_at), v: Number(r.value) }));
  const glucoseAll = of("glucose").filter((r) => new Date(r.taken_at).getTime() >= dayStarts[0]);
  const tir = (vals: number[]) => {
    if (!vals.length) return { inRange: 0, above: 0, below: 0 };
    const n = vals.length;
    const below = Math.round((vals.filter((v) => v < 70).length / n) * 100);
    const above = Math.round((vals.filter((v) => v > 140).length / n) * 100);
    return { inRange: 100 - below - above, above, below };
  };

  // Heart rate today by hour; resting = 10th percentile of the day
  const hrToday = of("hr").filter((r) => new Date(r.taken_at).getTime() >= todayStart);
  const hrBuckets: { label: string; min: number; max: number }[] = [];
  for (let h = 0; h < 24; h++) {
    const vals = hrToday.filter((r) => Math.floor(localHour(tz, r.taken_at)) === h).map((r) => Number(r.value));
    if (vals.length) hrBuckets.push({ label: localHHMM(tz, new Date(todayStart + h * 3600_000)), min: Math.min(...vals), max: Math.max(...vals) });
  }
  const restingFor = (vals: number[]) => {
    if (!vals.length) return null;
    const s = [...vals].sort((a, b) => a - b);
    return s[Math.floor(s.length * 0.1)];
  };
  const restingByDay = perDay.map((d, i) => restingFor(of("hr").filter((r) => dayIndex(r.taken_at) === i).map((r) => Number(r.value))));

  // BP pairs, newest last
  const sys = of("bp_sys"), dia = of("bp_dia");
  const bp = sys.map((s) => ({ s, d: dia.find((x) => x.taken_at === s.taken_at) }))
    .filter((p) => p.d)
    .map((p) => ({ sys: Number(p.s.value), dia: Number(p.d!.value), at: p.s.taken_at }))
    .sort((a, b) => a.at.localeCompare(b.at));

  // Sleep: group stage segments into nights by the local day they end on
  const stages = of("sleep_stage").sort((a, b) => a.taken_at.localeCompare(b.taken_at));
  const nights = new Map<number, { stage: Stage; min: number; at: string }[]>();
  for (const s of stages) {
    const end = new Date(new Date(s.taken_at).getTime() + Number(s.duration_min ?? s.value) * 60000);
    const i = dayIndex(end.toISOString());
    if (i < 0) continue;
    if (!nights.has(i)) nights.set(i, []);
    nights.get(i)!.push({ stage: String((s.meta as { stage?: string })?.stage ?? "light") as Stage, min: Number(s.duration_min ?? s.value), at: s.taken_at });
  }
  const sleepByDay = perDay.map((_, i) => {
    const segs = nights.get(i) ?? [];
    const asleep = segs.filter((s) => s.stage !== "awake").reduce((a, s) => a + s.min, 0);
    return { segs, asleepMin: asleep };
  });
  const lastNight = sleepByDay[days - 1].segs.length ? sleepByDay[days - 1] : sleepByDay[days - 2];
  const lastNightSpan = lastNight?.segs.length
    ? {
        start: localHHMM(tz, lastNight.segs[0].at),
        end: localHHMM(tz, new Date(new Date(lastNight.segs.at(-1)!.at).getTime() + lastNight.segs.at(-1)!.min * 60000)),
      }
    : null;

  const nightly = (type: string) => perDay.map((_, i) => {
    const v = of(type).filter((r) => dayIndex(r.taken_at) === i).map((r) => Number(r.value));
    return v.length ? v[v.length - 1] : null;
  });

  const weight = of("weight").map((r) => ({ v: Number(r.value), at: r.taken_at }));

  return {
    tz, perDay, today, glucoseToday, glucoseAll, tir, hrBuckets, restingByDay, bp, sleepByDay, lastNight, lastNightSpan,
    resp: nightly("resp"), hrv: nightly("hrv"), spo2: nightly("spo2"), weight,
    latest: {
      glucose: of("glucose").at(-1) ? { v: Number(of("glucose").at(-1)!.value), at: of("glucose").at(-1)!.taken_at } : null,
      hr: hrToday.at(-1) ? Number(hrToday.at(-1)!.value) : null,
      bp: bp.at(-1) ?? null,
      weight: weight.at(-1) ?? null,
    },
    hasDeviceData: readings.length > 0,
  };
}
export type Days = Awaited<ReturnType<typeof loadDays>>;

/** PostgREST caps responses at 1000 rows; page through them. */
async function fetchAllReadings(sb: SupabaseClient, since: string): Promise<Reading[]> {
  const out: Reading[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await sb
      .from("readings")
      .select("type, value, taken_at, duration_min, meta")
      .gte("taken_at", since)
      .order("taken_at")
      .range(from, from + 999);
    if (error || !data?.length) break;
    out.push(...(data as Reading[]));
    if (data.length < 1000) break;
  }
  return out;
}

export function bmi(heightCm?: number | null, weightKg?: number | null) {
  if (!heightCm || !weightKg) return null;
  return weightKg / (heightCm / 100) ** 2;
}

export const firstName = (p?: Profile | null) => (p?.name ?? "").trim().split(/\s+/)[0] || "there";
