/**
 * Realistic sample watch + CGM + cuff + scale data for 14 days, in the same shape a
 * real HealthKit / Health Connect / Dexcom bridge will post to /api/readings.
 * Deterministic per user so a re-run produces the same rows (upserts are idempotent).
 */
import { localDayStart } from "./time";

export type IncomingReading = {
  type: "steps" | "hr" | "hrv" | "resp" | "glucose" | "bp_sys" | "bp_dia" | "sleep_stage" | "weight" | "spo2";
  value: number;
  unit: string;
  taken_at: string;
  duration_min?: number;
  meta?: Record<string, unknown>;
};

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

const gauss = (r: () => number) => {
  const u = Math.max(r(), 1e-9), v = r();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
};

export function seedFromString(s: string) {
  let h = 2166136261;
  for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

/** Typical shape of a weekday's steps by local hour. */
const STEP_SHAPE = [0, 0, 0, 0, 0, 0, 0.25, 0.8, 0.9, 0.35, 0.25, 0.5, 0.2, 0.9, 0.45, 0.25, 0.3, 0.25, 1, 0.2, 0.1, 0.02, 0, 0];

export function generateSampleReadings(opts: { seed: number; tz: string; days?: number; now?: Date; weightKg?: number }) {
  const { tz, days = 14 } = opts;
  const now = opts.now ?? new Date();
  const r = rng(opts.seed);
  const out: IncomingReading[] = [];
  const iso = (ms: number) => new Date(ms).toISOString();
  const H = 3600_000;
  let weight = (opts.weightKg ?? 71.8) + 0.9;

  for (let d = days - 1; d >= 0; d--) {
    const day0 = localDayStart(tz, now, -d).getTime();
    const weekend = new Date(day0 + 12 * H).getUTCDay() % 6 === 0;
    const activity = weekend ? 1.15 : 0.72 + r() * 0.5;

    // Steps per hour (pedometer / watch)
    STEP_SHAPE.forEach((w, h) => {
      const at = day0 + h * H;
      if (at + H > now.getTime() || w === 0) return;
      const v = Math.max(0, Math.round(w * 950 * activity * (0.7 + r() * 0.6)));
      out.push({ type: "steps", value: v, unit: "count", taken_at: iso(at), duration_min: 60 });
    });

    // Heart rate every 15 minutes, 06:00–23:00, with an evening walk peak
    for (let m = 6 * 60; m < 23 * 60; m += 15) {
      const at = day0 + m * 60000;
      if (at > now.getTime()) break;
      const h = m / 60;
      const walk = h >= 18 && h < 19 ? 38 : h >= 7.5 && h < 8.5 ? 22 : 0;
      const v = Math.round(64 + 8 * Math.sin(((h - 6) / 17) * Math.PI) + walk + gauss(r) * 4);
      out.push({ type: "hr", value: v, unit: "bpm", taken_at: iso(at) });
    }

    // CGM glucose every 15 minutes, meals at ~8:30, 13:15, 20:00
    const meals = [8.5 + (r() - 0.5) * 0.6, 13.25 + (r() - 0.5) * 0.6, 20 + (r() - 0.5) * 0.8];
    const heights = [52 + gauss(r) * 10, 34 + gauss(r) * 8, 30 + gauss(r) * 8];
    for (let m = 0; m < 24 * 60; m += 15) {
      const at = day0 + m * 60000;
      if (at > now.getTime()) break;
      const t = m / 60;
      let g = 94 + 4 * Math.sin(t * 0.9) + gauss(r) * 2.5;
      meals.forEach((mt, i) => {
        g += heights[i] * Math.exp(-((t - mt - 0.75) ** 2) / (2 * 0.45 ** 2));
      });
      if (t < 5) g -= 6; // overnight dip
      out.push({ type: "glucose", value: Math.round(g), unit: "mg/dL", taken_at: iso(at), meta: { device: "cgm" } });
    }

    // Blood pressure from a cuff, morning and evening
    [7.25, 21].forEach((h) => {
      const at = day0 + h * H;
      if (at > now.getTime()) return;
      const sys = Math.round(122 + gauss(r) * 5 + (h > 12 ? 3 : 0));
      const dia = Math.round(80 + gauss(r) * 3);
      out.push({ type: "bp_sys", value: sys, unit: "mmHg", taken_at: iso(at) });
      out.push({ type: "bp_dia", value: dia, unit: "mmHg", taken_at: iso(at) });
    });

    // Sleep that ended this morning: stages from ~23:00 the night before
    const sleepStart = day0 - 1 * H + (r() - 0.5) * 40 * 60000;
    if (sleepStart + 7 * H < now.getTime()) {
      const cycle: [string, number][] = [
        ["light", 25], ["deep", 45], ["light", 30], ["rem", 20], ["light", 40], ["deep", 30], ["rem", 25],
        ["awake", 5], ["light", 45], ["rem", 30], ["light", 35], ["awake", 5], ["rem", 25], ["light", 40], ["deep", 20],
      ];
      let t = sleepStart;
      const scale = 0.82 + r() * 0.3;
      for (const [stage, min] of cycle) {
        const len = Math.max(4, Math.round(min * scale * (0.85 + r() * 0.3)));
        out.push({ type: "sleep_stage", value: len, unit: "min", taken_at: iso(t), duration_min: len, meta: { stage } });
        t += len * 60000;
      }
      // Overnight averages the watch reports once per night
      out.push({ type: "resp", value: Math.round((14.2 + gauss(r) * 0.5) * 10) / 10, unit: "breaths/min", taken_at: iso(t) });
      out.push({ type: "hrv", value: Math.round(42 + gauss(r) * 6), unit: "ms", taken_at: iso(t) });
      out.push({ type: "spo2", value: Math.round(96 + r() * 2), unit: "%", taken_at: iso(t) });
    }

    // Smart scale every second morning, drifting slowly down
    weight -= 0.07 + gauss(r) * 0.05;
    if (d % 2 === 0) {
      const at = day0 + 7 * H;
      if (at < now.getTime()) out.push({ type: "weight", value: Math.round(weight * 10) / 10, unit: "kg", taken_at: iso(at) });
    }
  }
  return out;
}

/** Sample meal log for the same days, so Nourish charts have something to show. Marked source = 'sample'. */
export function generateSampleMeals(opts: { seed: number; tz: string; days?: number; now?: Date; avoid?: (title: string) => boolean }) {
  const { tz, days = 14 } = opts;
  const now = opts.now ?? new Date();
  const r = rng(opts.seed ^ 0x5eed);
  const H = 3600_000;
  const menu = {
    breakfast: [
      { title: "Moong dal chilla with mint chutney", kcal: 310, protein_g: 18, carbs_g: 34, fat_g: 10, gi_band: "low" },
      { title: "Vegetable poha with peanuts", kcal: 340, protein_g: 9, carbs_g: 55, fat_g: 9, gi_band: "medium" },
      { title: "Besan chilla and curd", kcal: 330, protein_g: 20, carbs_g: 28, fat_g: 13, gi_band: "low" },
      { title: "Oats upma with vegetables", kcal: 300, protein_g: 11, carbs_g: 45, fat_g: 8, gi_band: "medium" },
    ],
    lunch: [
      { title: "2 rotis, rajma, salad", kcal: 520, protein_g: 22, carbs_g: 70, fat_g: 14, gi_band: "medium" },
      { title: "Brown rice, dal, bhindi sabzi", kcal: 540, protein_g: 19, carbs_g: 78, fat_g: 15, gi_band: "medium" },
      { title: "Paneer bhurji, 2 rotis, cucumber raita", kcal: 560, protein_g: 28, carbs_g: 52, fat_g: 24, gi_band: "low" },
    ],
    snack: [
      { title: "Roasted chana", kcal: 150, protein_g: 8, carbs_g: 20, fat_g: 3, gi_band: "low" },
      { title: "Apple and a handful of almonds", kcal: 180, protein_g: 5, carbs_g: 22, fat_g: 9, gi_band: "low" },
      { title: "Sprouts chaat", kcal: 160, protein_g: 9, carbs_g: 24, fat_g: 2, gi_band: "low" },
    ],
    dinner: [
      { title: "Grilled fish, sautéed vegetables", kcal: 420, protein_g: 32, carbs_g: 18, fat_g: 20, gi_band: "low" },
      { title: "Vegetable khichdi with curd", kcal: 450, protein_g: 16, carbs_g: 66, fat_g: 11, gi_band: "medium" },
      { title: "Palak tofu and 1 roti", kcal: 400, protein_g: 21, carbs_g: 32, fat_g: 18, gi_band: "low" },
    ],
  } as const;
  const times = { breakfast: 8.5, lunch: 13.25, snack: 17, dinner: 20 } as const;
  const meals: Record<string, unknown>[] = [];
  const water: { taken_at: string; amount_ml: number }[] = [];
  for (let d = days - 1; d >= 0; d--) {
    const day0 = localDayStart(tz, now, -d).getTime();
    for (const slot of ["breakfast", "lunch", "snack", "dinner"] as const) {
      const at = day0 + times[slot] * H;
      if (at > now.getTime()) continue;
      const options = menu[slot].filter((m) => !opts.avoid?.(m.title));
      if (!options.length) continue;
      const pick = options[Math.floor(r() * options.length)];
      meals.push({ ...pick, slot, taken_at: new Date(at).toISOString(), source: "sample", items: [{ name: pick.title }] });
    }
    const glasses = 5 + Math.floor(r() * 4);
    for (let g = 0; g < glasses; g++) {
      const at = day0 + (7.5 + g * 1.8) * H;
      if (at < now.getTime()) water.push({ taken_at: new Date(at).toISOString(), amount_ml: 250 });
    }
  }
  return { meals, water };
}
