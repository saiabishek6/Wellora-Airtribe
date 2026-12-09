import "server-only";
import { z } from "zod";
import { aiConnected, claudeJSON } from "@/lib/ai";
import type { ReminderRow } from "@/lib/reminders";

export type ReminderContext = {
  firstName: string;
  slot: string; // local "HH:MM"
  conditions: string[];
  glasses: number;
  waterGoal: number;
  steps: number;
  stepsGoal: number;
  proteinG: number;
  proteinGoal: number;
};

const URL_FOR: Record<ReminderRow["kind"], string> = {
  water: "/app/log?tab=water",
  meal: "/app/log?tab=meal",
  walk: "/app/log?tab=exercise",
  medicine: "/app/today",
  sleep: "/app/rest",
};

/** Plain, fixed wording. Always used for medicines; the fallback for the rest. */
export function templateCopy(r: ReminderRow, c: ReminderContext) {
  const left = Math.max(0, c.waterGoal - c.glasses);
  const body: Record<ReminderRow["kind"], string> = {
    water: c.glasses === 0 ? "Start with one glass of water." : `${c.glasses} of ${c.waterGoal} glasses so far. ${left === 1 ? "One more" : `${left} to go`}.`,
    meal: "Time to eat. Snap a photo of your plate to log it.",
    walk: c.steps < c.stepsGoal ? `${c.steps.toLocaleString("en-IN")} steps so far. A 10-minute walk adds about 1,000.` : "Steps goal met today. A short walk still helps after meals.",
    medicine: `${r.label ?? "Medicine"} at ${c.slot}, as your doctor advised.`,
    sleep: "Time to wind down. Screens off, lights low.",
  };
  return { title: r.label ?? "Wellora", body: body[r.kind], url: URL_FOR[r.kind], tag: r.kind };
}

const Copy = z.object({ body: z.string().describe("The notification text. At most 110 characters.") });

const SYSTEM = `You write one short phone notification for Wellora, a health habits app. Tone: warm, calm, plain English, no exclamation marks, no emoji, no guilt.

Rules:
- At most 110 characters. One or two short sentences.
- Use the numbers given when they help (glasses so far, steps so far). Never invent numbers.
- No medical advice, no diagnosis, no diet rules, no mention of medicines or conditions by name.
- Suggest one small, concrete action that fits the reminder type.`;

/**
 * Claude Haiku words water, meal, walk and wind-down reminders around today's numbers.
 * Medicine reminders keep fixed wording: that text should never vary.
 */
export async function reminderCopy(r: ReminderRow, c: ReminderContext): Promise<{ title: string; body: string; url: string; tag: string; model: string | null }> {
  const base = templateCopy(r, c);
  if (r.kind === "medicine" || !aiConnected()) return { ...base, model: null };
  try {
    const { data, model } = await claudeJSON({
      model: "fast",
      system: SYSTEM,
      schema: Copy,
      maxTokens: 300,
      content: JSON.stringify({
        type: r.kind, label: r.label, local_time: c.slot, name: c.firstName,
        water: { glasses: c.glasses, goal: c.waterGoal },
        steps: { so_far: c.steps, goal: c.stepsGoal },
        protein: { grams: Math.round(c.proteinG), goal: c.proteinGoal },
      }),
    });
    const body = data.body.trim().replace(/\s+/g, " ");
    if (!body || body.length > 140) return { ...base, model: null };
    return { ...base, body, model };
  } catch (e) {
    console.error("reminder wording fell back to template:", e instanceof Error ? e.message : e);
    return { ...base, model: null };
  }
}
