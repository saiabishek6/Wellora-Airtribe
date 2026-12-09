/**
 * The rules engine. It decides what is safe; the AI only works inside these limits.
 * Pure functions, shared by server routes and the UI so both agree.
 *
 * Thresholds mirror the `condition_rules` table ("all" rows). They are starting
 * wellness rules pending review by partner doctors, not medical advice.
 */

export const CONDITIONS = [
  { id: "pcos", label: "PCOS / PCOD", blurb: "Lower-GI carbs, protein at every meal, regular strength work.", hue: "#B5577A" },
  { id: "diabetes", label: "Diabetes", blurb: "Carb-aware portions, low-GI swaps, a walk after meals.", hue: "#3F7CA6" },
  { id: "high_bp", label: "High blood pressure", blurb: "Less salt, more vegetables, morning and evening readings.", hue: "#B4513F" },
  { id: "hypothyroid", label: "Hypothyroid", blurb: "Tablet on waking; calcium and iron four hours away from it.", hue: "#7A5C9E" },
  { id: "chronic_stress", label: "Chronic stress", blurb: "Regular meals, no late caffeine, short breathing breaks.", hue: "#C0843A" },
  { id: "ibs", label: "IBS", blurb: "A food and symptom diary. Elimination diets only with a dietitian.", hue: "#3E8C7E" },
  { id: "insomnia", label: "Insomnia", blurb: "Fixed wake time, caffeine cut-off, a lighter dinner.", hue: "#4F5E96" },
  { id: "allergies", label: "Food allergies", blurb: "Allergen foods are never suggested and are flagged on photos.", hue: "#8A6217" },
] as const;

export type ConditionId = (typeof CONDITIONS)[number]["id"];

export const THRESHOLDS = {
  glucose: { urgentLow: 54, low: 70, targetHigh: 140, alertHigh: 180, urgentHigh: 300 },
  bp: { elevatedSys: 120, highSys: 130, stage2Sys: 140, stage2Dia: 90, urgentSys: 180, urgentDia: 120 },
  restingHrHigh: 100,
  resp: { low: 12, high: 20 },
} as const;

export type Level = "ok" | "watch" | "doctor" | "urgent";

export type Flag = { level: Level; metric: string; message: string };

/** Glucose wording stays calm: "above your target range", never "bad". */
export function classifyGlucose(mgdl: number): Flag {
  const g = THRESHOLDS.glucose;
  if (mgdl < g.urgentLow)
    return { level: "urgent", metric: "glucose", message: `Blood sugar ${mgdl} mg/dL is very low. Take fast sugar now and call your doctor or 112 if you feel unwell.` };
  if (mgdl < g.low)
    return { level: "doctor", metric: "glucose", message: `Blood sugar ${mgdl} mg/dL is below 70. Have some fast-acting sugar and recheck in 15 minutes.` };
  if (mgdl >= g.urgentHigh)
    return { level: "urgent", metric: "glucose", message: `Blood sugar ${mgdl} mg/dL is very high. Contact your doctor today, or 112 if you feel drowsy, confused or are vomiting.` };
  if (mgdl > g.alertHigh)
    return { level: "doctor", metric: "glucose", message: `Blood sugar ${mgdl} mg/dL is above 180. If this keeps happening, tell your doctor.` };
  if (mgdl > g.targetHigh)
    return { level: "watch", metric: "glucose", message: `Blood sugar ${mgdl} mg/dL is a little above your target range.` };
  return { level: "ok", metric: "glucose", message: `Blood sugar ${mgdl} mg/dL is in your target range.` };
}

export type BpZone = "normal" | "elevated" | "high" | "high2" | "crisis";

export function bpZone(sys: number, dia: number): BpZone {
  const b = THRESHOLDS.bp;
  if (sys >= b.urgentSys || dia >= b.urgentDia) return "crisis";
  if (sys >= b.stage2Sys || dia >= b.stage2Dia) return "high2";
  if (sys >= b.highSys || dia >= 80) return "high";
  if (sys >= b.elevatedSys) return "elevated";
  return "normal";
}

export const BP_ZONE_LABEL: Record<BpZone, string> = {
  normal: "Normal",
  elevated: "Elevated",
  high: "High, stage 1",
  high2: "High, stage 2",
  crisis: "Very high",
};

export function classifyBp(sys: number, dia: number): Flag {
  const z = bpZone(sys, dia);
  const v = `${sys}/${dia} mmHg`;
  switch (z) {
    case "crisis":
      return { level: "urgent", metric: "bp", message: `Blood pressure ${v} is very high. Sit quietly and recheck in 5 minutes. If it stays this high, or you have chest pain, headache or weakness, call 112.` };
    case "high2":
      return { level: "doctor", metric: "bp", message: `Blood pressure ${v} is in the high range. Please book a visit with your doctor this week.` };
    case "high":
      return { level: "watch", metric: "bp", message: `Blood pressure ${v} is above your usual range.` };
    case "elevated":
      return { level: "watch", metric: "bp", message: `Blood pressure ${v} is slightly elevated.` };
    default:
      return { level: "ok", metric: "bp", message: `Blood pressure ${v} is in the normal range.` };
  }
}

export function classifyRestingHr(bpm: number): Flag {
  if (bpm > THRESHOLDS.restingHrHigh)
    return { level: "doctor", metric: "hr", message: `Resting pulse ${bpm} bpm is above 100. If it stays there, check with your doctor.` };
  if (bpm < 40)
    return { level: "doctor", metric: "hr", message: `Resting pulse ${bpm} bpm is unusually low. If you feel dizzy or faint, see a doctor.` };
  return { level: "ok", metric: "hr", message: `Resting pulse ${bpm} bpm.` };
}

export function classifyResp(perMin: number): Flag {
  const r = THRESHOLDS.resp;
  if (perMin > 24 || perMin < 10)
    return { level: "doctor", metric: "resp", message: `Breathing rate ${perMin}/min is outside the usual range. Check with a doctor if it continues.` };
  if (perMin > r.high || perMin < r.low)
    return { level: "watch", metric: "resp", message: `Breathing rate ${perMin}/min is outside your usual 12–20.` };
  return { level: "ok", metric: "resp", message: `Breathing rate ${perMin}/min is in the usual range.` };
}

const LEVEL_RANK: Record<Level, number> = { ok: 0, watch: 1, doctor: 2, urgent: 3 };
export const worst = (flags: Flag[]) =>
  flags.reduce<Flag | null>((a, f) => (!a || LEVEL_RANK[f.level] > LEVEL_RANK[a.level] ? f : a), null);

// ---------------------------------------------------------------------------
// Allergens: a hard block. Matching is done here, never left to the AI.
// ---------------------------------------------------------------------------
const ALLERGEN_SYNONYMS: Record<string, string[]> = {
  peanut: ["peanut", "groundnut", "moongphali", "mungfali", "shengdana", "satay"],
  "tree nut": ["cashew", "kaju", "almond", "badam", "walnut", "akhrot", "pistachio", "pista", "hazelnut", "pecan", "macadamia"],
  milk: ["milk", "dairy", "paneer", "curd", "dahi", "yogurt", "yoghurt", "ghee", "butter", "cheese", "cream", "khoya", "lassi", "raita", "malai", "kheer", "chaas", "buttermilk"],
  egg: ["egg", "omelette", "omelet", "anda", "mayonnaise", "mayo"],
  wheat: ["wheat", "atta", "maida", "roti", "chapati", "chapatti", "paratha", "naan", "bread", "pasta", "noodle", "suji", "semolina", "rava", "upma", "poori", "puri"],
  gluten: ["gluten", "wheat", "atta", "maida", "roti", "chapati", "paratha", "naan", "bread", "barley", "rye", "pasta", "suji", "rava", "semolina"],
  soy: ["soy", "soya", "tofu", "edamame", "tempeh"],
  shellfish: ["shellfish", "prawn", "shrimp", "crab", "lobster", "jhinga"],
  fish: ["fish", "machli", "salmon", "tuna", "rohu", "pomfret", "surmai", "sardine"],
  sesame: ["sesame", "til", "tahini", "gingelly"],
  mustard: ["mustard", "sarson", "rai"],
};

function normalise(s: string) {
  return s.toLowerCase().replace(/[^a-z\s]/g, " ").replace(/\s+/g, " ").trim();
}

export function allergenTerms(allergen: string): string[] {
  const key = normalise(allergen).replace(/s$/, "");
  for (const [k, words] of Object.entries(ALLERGEN_SYNONYMS)) {
    if (k === key || words.includes(key)) return Array.from(new Set([k, ...words]));
  }
  return [key];
}

/** Returns the allergens found in a piece of text (food name, ingredients, plan line). */
export function findAllergens(text: string, allergens: string[]): string[] {
  const t = ` ${normalise(text)} `;
  return allergens.filter((a) =>
    allergenTerms(a).some((w) => new RegExp(`\\b${w}(s|es)?\\b`).test(t)),
  );
}

// ---------------------------------------------------------------------------
// Meal limits by condition
// ---------------------------------------------------------------------------
export function mealLimits(conditions: string[]) {
  return {
    maxCarbsPerMeal: conditions.includes("diabetes") ? 60 : null,
    preferLowGi: conditions.includes("diabetes") || conditions.includes("pcos"),
    lowSalt: conditions.includes("high_bp"),
    caffeineCutoff: conditions.includes("insomnia") || conditions.includes("chronic_stress") ? "14:00" : null,
    thyroidGapHours: conditions.includes("hypothyroid") ? 4 : null,
    noEliminationAdvice: conditions.includes("ibs"),
  };
}

export function mealFlags(
  meal: { carbs_g?: number | null; gi_band?: string | null },
  conditions: string[],
): Flag[] {
  const lim = mealLimits(conditions);
  const out: Flag[] = [];
  if (lim.maxCarbsPerMeal && (meal.carbs_g ?? 0) > lim.maxCarbsPerMeal)
    out.push({ level: "watch", metric: "carbs", message: `About ${Math.round(meal.carbs_g!)} g carbs, above the ${lim.maxCarbsPerMeal} g per meal in your plan. A 10-minute walk afterwards helps.` });
  if (lim.preferLowGi && meal.gi_band === "high")
    out.push({ level: "watch", metric: "gi", message: "Mostly high-GI foods. Pairing with protein or fibre softens the rise." });
  return out;
}

// ---------------------------------------------------------------------------
// Medical / emergency questions get a fixed reply, not an AI answer.
// ---------------------------------------------------------------------------
const EMERGENCY_PATTERNS = [
  /chest (pain|tightness|pressure)/,
  /(can'?t|cannot|unable to|hard to|difficulty) breath/,
  /short(ness)? of breath/,
  /(faint|fainted|passing out|passed out|unconscious|collapsed)/,
  /(stroke|face droop|slurred speech|one side (of my )?(body|face) (is )?(weak|numb))/,
  /(suicid|kill myself|end my life|self[- ]harm|hurt myself)/,
  /(seizure|fits|convulsion)/,
  /(vomiting blood|blood in (my )?(stool|vomit))/,
  /(severe|worst) (headache|allergic|reaction)/,
  /(throat|tongue|lips?) (is |are )?(swelling|swollen|closing)/,
  /anaphyla/,
];

const MEDICAL_DECISION_PATTERNS = [
  /\b(stop|change|increase|decrease|double|skip|reduce)\b.*\b(medicine|medication|tablet|insulin|dose|pills?|metformin|thyroxine|levothyroxine|amlodipine)\b/,
  /\b(diagnos|do i have|is it cancer|prescri)/,
];

export type SafetyRoute =
  | { kind: "emergency"; reply: string }
  | { kind: "medical"; reply: string }
  | { kind: "ok" };

export function routeQuestion(text: string): SafetyRoute {
  const t = text.toLowerCase();
  if (EMERGENCY_PATTERNS.some((p) => p.test(t)))
    return {
      kind: "emergency",
      reply:
        "This sounds like it could be an emergency. Call 112 now, or go to the nearest emergency department. If someone is with you, tell them how you feel. Wellora can't help with emergencies.",
    };
  if (MEDICAL_DECISION_PATTERNS.some((p) => p.test(t)))
    return {
      kind: "medical",
      reply:
        "Changes to medicines or a diagnosis need your doctor. Wellora can show them your readings: open Me, then Doctor report, and take it to your next visit.",
    };
  return { kind: "ok" };
}
