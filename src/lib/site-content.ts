/**
 * Public website copy and the fixed sample numbers its charts draw.
 * Sample numbers are fictional and labelled as such wherever they appear.
 */
import type { ConditionId } from "./rules";

export type ConditionPage = {
  id: ConditionId;
  slug: string;
  name: string;
  title: string;
  description: string;
  intro: string;
  tracks: string[];
  food: string;
  reminders: string;
  chart: "protein" | "glucose" | "bp" | "thyroid" | "hrv" | "diary" | "sleep" | "allergen";
  chartCaption: string;
  wont: string;
};

export const CONDITION_PAGES: ConditionPage[] = [
  {
    id: "pcos", slug: "pcos", name: "PCOS / PCOD",
    title: "PCOS and PCOD: daily habits, tracked gently",
    description: "Wellora helps with PCOS and PCOD habits: protein at every meal, lower-GI carbs, regular movement and weight trends, drawn as simple charts.",
    intro: "With PCOS, steady habits do more than strict diets: protein at each meal, carbs that rise slowly, and regular movement. Wellora shows how close each day gets, meal by meal.",
    tracks: ["Protein per meal against your daily goal", "Meal photos estimated for carbs, protein and fat", "Steps and strength sessions", "Weight check-ins and BMI on Asian cut-offs"],
    food: "Lower-GI carbs and protein at every meal, about 1 g of protein per kg of body weight.",
    reminders: "Regular meal times and a nudge for two strength sessions a week.",
    chart: "protein", chartCaption: "Protein, meal by meal, against a 70 g goal",
    wont: "Wellora does not diagnose PCOS or suggest hormones or supplements. Those decisions stay with your gynaecologist.",
  },
  {
    id: "diabetes", slug: "diabetes", name: "Diabetes",
    title: "Type 2 diabetes: see how meals and walks move your sugar",
    description: "Connect a glucose sensor or log finger-prick readings. Wellora shows time in range, meal spikes and how a 10-minute walk changes the curve.",
    intro: "A glucose curve means more next to the meal that caused it. Wellora puts your readings, meals and walks on one timeline, so you can see what helps.",
    tracks: ["Continuous glucose from a sensor, or meter readings you log", "Time in range, 70 to 140 mg/dL", "Carbs per meal from photos or entries", "Walks after meals"],
    food: "Carb-aware portions, at most about 60 g of carbs per meal, with low-GI swaps.",
    reminders: "A 10-minute walk after each main meal. Highs and lows are flagged in plain words.",
    chart: "glucose", chartCaption: "A sample day of glucose, with meals marked",
    wont: "Wellora never changes insulin or tablet doses and is not an alarm. Readings below 54 or above 300 mg/dL tell you to contact a doctor now.",
  },
  {
    id: "high_bp", slug: "high-blood-pressure", name: "High blood pressure",
    title: "High blood pressure: readings you can actually read",
    description: "Log cuff readings or connect a cuff. Wellora places each reading in the normal, elevated or high zone, morning and evening.",
    intro: "Blood pressure varies through the day, so single readings mislead. Wellora collects morning and evening readings and shows them against the standard zones.",
    tracks: ["Systolic and diastolic readings, with pulse", "Zone for each reading: normal, elevated, high", "Salt-aware meal suggestions", "Steps and resting heart rate"],
    food: "Less salt, more vegetables, with a daily sodium target of about 2,000 mg.",
    reminders: "Morning and evening readings, and your tablet times if you add them.",
    chart: "bp", chartCaption: "A week of sample readings against the zones",
    wont: "Wellora does not adjust medicines. A reading of 180/120 or higher tells you to seek care straight away.",
  },
  {
    id: "hypothyroid", slug: "hypothyroid", name: "Hypothyroid",
    title: "Hypothyroid: tablet timing and steady routines",
    description: "Wellora reminds you to take your thyroid tablet on waking and keeps calcium and iron at least four hours away from it.",
    intro: "Thyroid tablets work best on an empty stomach, away from calcium and iron. Wellora times your day around the tablet and tracks weight and sleep over weeks.",
    tracks: ["Tablet time each morning", "Meals that keep calcium and iron four hours away", "Weight trend", "Sleep and energy through steps"],
    food: "Calcium and iron kept at least 4 hours away from the thyroid tablet.",
    reminders: "Tablet on waking, before tea or breakfast.",
    chart: "thyroid", chartCaption: "Tablet on waking, then a four-hour gap before calcium",
    wont: "Wellora does not interpret TSH results or change your dose.",
  },
  {
    id: "chronic_stress", slug: "chronic-stress", name: "Chronic stress",
    title: "Chronic stress: recovery you can see",
    description: "Heart rate variability, resting heart rate and sleep, drawn as simple trends, with short breathing breaks and a caffeine cut-off.",
    intro: "Stress shows up in the body before you notice it: a lower heart rate variability, a higher resting heart rate, shorter sleep. Wellora draws those trends and suggests small breaks.",
    tracks: ["Heart rate variability each night", "Resting heart rate", "Sleep duration and stages", "Caffeine timing in meals"],
    food: "Regular meals and no caffeine after 2 pm.",
    reminders: "Short breathing breaks during the day.",
    chart: "hrv", chartCaption: "A week of sample heart rate variability, in milliseconds",
    wont: "Wellora is not a mental health service. If you feel unsafe, call Tele-MANAS on 14416.",
  },
  {
    id: "ibs", slug: "ibs", name: "IBS",
    title: "IBS: a food and symptom diary that finds patterns",
    description: "Log meals with a photo and note symptoms. Wellora keeps regular meal and water habits and leaves elimination diets to a dietitian.",
    intro: "IBS triggers are personal. A steady diary of meals, water and symptoms, kept over weeks, is what a dietitian needs to help you.",
    tracks: ["Meals by photo or entry", "Water through the day", "Regular meal times", "A pattern view to take to your dietitian"],
    food: "A food and symptom diary. Elimination diets only with a dietitian.",
    reminders: "Regular meals and water.",
    chart: "diary", chartCaption: "Water through a sample day, glass by glass",
    wont: "Wellora does not recommend cutting out food groups on its own.",
  },
  {
    id: "insomnia", slug: "insomnia", name: "Insomnia",
    title: "Insomnia: a steadier night, one habit at a time",
    description: "Sleep stages from your watch, a fixed wake time, a caffeine cut-off and a wind-down reminder an hour before bed.",
    intro: "Sleep improves through routine more than effort. Wellora shows each night's stages and keeps the habits that help: a fixed wake time, no late caffeine, screens off before bed.",
    tracks: ["Sleep stages from a watch, or bed and wake times you enter", "Time asleep against your goal", "Breathing rate at night", "Caffeine timing"],
    food: "No caffeine after 2 pm and a lighter dinner.",
    reminders: "A wind-down reminder an hour before bed, and the same wake time every day.",
    chart: "sleep", chartCaption: "A sample night, stage by stage",
    wont: "Wellora does not suggest sleeping tablets or supplements.",
  },
  {
    id: "allergies", slug: "food-allergies", name: "Food allergies",
    title: "Food allergies: never suggested, always flagged",
    description: "Tell Wellora your allergies once. Foods that contain them are never suggested, and meal photos are checked for them, including common Indian names.",
    intro: "Allergens hide in Indian cooking: peanuts in poha, cashew in gravies, besan in batters. Wellora checks every plan and meal photo against your list, including local names.",
    tracks: ["Your allergy list, with severity", "Every AI suggestion checked before you see it", "Meal photos checked for likely hidden ingredients", "A confirmation step before a flagged meal is logged"],
    food: "Allergen foods are never suggested.",
    reminders: "None needed: the check runs on every plan and photo.",
    chart: "allergen", chartCaption: "What a flagged meal photo looks like",
    wont: "Wellora's checks are a second pair of eyes, not a guarantee. Always read labels and ask when eating out.",
  },
];

export const conditionBySlug = (slug: string) => CONDITION_PAGES.find((c) => c.slug === slug);

// ---------------------------------------------------------------------------
// Fixed sample day for the website charts
// ---------------------------------------------------------------------------
const bump = (t: number, c: number, h: number) => h * Math.exp(-((t - c - 0.75) ** 2) / (2 * 0.45 ** 2));
export const SAMPLE_GLUCOSE = Array.from({ length: 65 }, (_, i) => {
  const t = 6 + i * 0.25;
  const wiggle = Math.sin(i * 1.7) * 3 + Math.cos(i * 0.9) * 2;
  return { t, v: Math.round(92 + bump(t, 8.25, 46) + bump(t, 13.25, 38) + bump(t, 20, 30) + wiggle) };
});
export const SAMPLE_MEALS = [{ t: 8.25, label: "B" }, { t: 13.25, label: "L" }, { t: 16.5, label: "S" }, { t: 20, label: "D" }];
export const SAMPLE_HOURLY = [0, 0, 0, 0, 0, 0, 180, 720, 860, 310, 240, 520, 190, 880, 450, 260, 310, 220, 940, 160, 80, 0, 0, 0];
export const SAMPLE_WEEK = { steps: [7420, 8910, 5230, 8130, 6880, 9620, 7240], labels: ["M", "T", "W", "T", "F", "S", "S"] };
export const SAMPLE_BP = [
  { sys: 128, dia: 84, label: "Mon" }, { sys: 124, dia: 82, label: "Tue" }, { sys: 131, dia: 85, label: "Wed" },
  { sys: 122, dia: 79, label: "Thu" }, { sys: 119, dia: 77, label: "Fri" }, { sys: 121, dia: 78, label: "Sat" }, { sys: 117, dia: 76, label: "Sun" },
];
export const SAMPLE_HRV = [38, 41, 36, 44, 47, 45, 49];
export const SAMPLE_WEIGHT = { values: [69.4, 69.1, 69.2, 68.8, 68.7, 68.5], labels: ["1 Nov", "", "", "", "", "29 Nov"] };
export const SAMPLE_SLEEP: { stage: "awake" | "rem" | "light" | "deep"; min: number }[] = [
  { stage: "light", min: 22 }, { stage: "deep", min: 48 }, { stage: "light", min: 36 }, { stage: "rem", min: 20 },
  { stage: "light", min: 40 }, { stage: "deep", min: 30 }, { stage: "light", min: 38 }, { stage: "awake", min: 6 },
  { stage: "rem", min: 32 }, { stage: "light", min: 44 }, { stage: "rem", min: 28 }, { stage: "light", min: 30 }, { stage: "awake", min: 4 },
];
