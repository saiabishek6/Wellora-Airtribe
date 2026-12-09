import { z } from "zod";
import { aiErrorResponse, claudeJSON } from "@/lib/ai";
import { findAllergens } from "@/lib/rules";
import { healthContext } from "@/lib/server/context";
import { currentUserId, supabaseAdmin } from "@/lib/supabase/server";

/**
 * Today's plan, written by Claude Sonnet from the person's data and condition
 * rules, then filtered by the rules engine: any item naming an allergen is
 * dropped and recorded in blocked_by_rules.
 */

const Plan = z.object({
  headline: z.string().describe("One sentence on the focus for today, grounded in their numbers."),
  items: z.array(z.object({
    time: z.string().describe("Local time HH:MM, 24-hour."),
    kind: z.enum(["meal", "move", "water", "medicine", "rest", "check"]),
    title: z.string().describe("Short, e.g. 'Moong dal chilla with curd'."),
    detail: z.string().describe("One sentence: portion or how-to, and why it helps them."),
    protein_g: z.number().describe("Estimated protein for meal items, else 0."),
  })),
});

const SYSTEM = `You write a one-day plan for a Wellora user in India. Output 7 to 10 items from now until bedtime, in time order.

Rules (a separate rules engine checks your output and drops anything unsafe):
- Times must be between now_local and the person's sleep time.
- Meals: Indian home food that fits their diet type, never containing an allergen, within meal_limits (carb cap per meal, low-GI preference, low salt) and condition_rules. Spread protein so the day reaches the protein goal given what they already ate today.
- Movement: realistic for their recent steps and active minutes (a little more than their average, not a leap). For diabetes, a 10-minute walk after meals.
- Water: enough to reach the glasses goal from today's count.
- Medicine items only say "as prescribed" with the time they already take it; never name doses or suggest changes. Hypothyroid: tablet on waking, keep calcium and iron 4 hours away.
- Rest: a wind-down item before sleep if sleep has been short.
- No medical claims. Plain, warm wording. No exclamation marks.`;

export async function POST() {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "unauthorised" }, { status: 401 });
  const ctx = await healthContext();
  if (!ctx) return Response.json({ error: "unauthorised" }, { status: 401 });

  try {
    const { data, model } = await claudeJSON({
      model: "smart",
      system: SYSTEM,
      schema: Plan,
      maxTokens: 3000,
      effort: "medium",
      content: `My data (JSON):\n${JSON.stringify(ctx.summary)}\n\nWrite my plan for the rest of today.`,
    });

    const blocked: { rule: string; allergen: string; item: string }[] = [];
    const items = data.items
      .filter((i) => {
        const hits = findAllergens(`${i.title} ${i.detail}`, ctx.me.allergies);
        hits.forEach((a) => blocked.push({ rule: "allergen", allergen: a, item: i.title }));
        return hits.length === 0;
      })
      .filter((i) => /^\d{2}:\d{2}$/.test(i.time))
      .sort((a, b) => a.time.localeCompare(b.time));

    const { data: saved } = await supabaseAdmin().from("ai_outputs").insert({
      user_id: userId, kind: "plan", model,
      input_snapshot: ctx.summary,
      output: { headline: data.headline, items },
      blocked_by_rules: blocked,
    }).select("id, created_at").single();

    return Response.json({ id: saved?.id, created_at: saved?.created_at, headline: data.headline, items, blocked, model });
  } catch (err) {
    return aiErrorResponse(err);
  }
}
