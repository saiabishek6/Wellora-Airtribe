import { z } from "zod";
import { aiErrorResponse, claudeJSON } from "@/lib/ai";
import { findAllergens } from "@/lib/rules";
import { healthContext } from "@/lib/server/context";
import { currentUserId, supabaseAdmin } from "@/lib/supabase/server";
import { CHARTS } from "@/lib/coach-charts";

/** Weekly insight: three observations from the last 7 days, each tied to a chart. */

const Insight = z.object({
  title: z.string().describe("One line summing up the week, e.g. 'Steadier sugar, shorter sleep'."),
  points: z.array(z.object({
    text: z.string().describe("One or two sentences with the specific numbers that show it."),
    chart: z.enum(CHARTS),
    tone: z.enum(["went_well", "watch", "try"]),
  })).describe("Exactly three points: one that went well, one to watch, one small thing to try."),
});

const SYSTEM = `You review one week of a Wellora user's data and write three short observations: one thing that went well, one to watch, and one small thing to try next week. Use their actual numbers. Calm, specific, no exclamation marks, no emoji. Never diagnose or mention medicine changes. Never suggest foods with their allergens. If data is missing for something, do not comment on it.`;

export async function POST() {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "unauthorised" }, { status: 401 });
  const ctx = await healthContext();
  if (!ctx) return Response.json({ error: "unauthorised" }, { status: 401 });
  try {
    const { data, model } = await claudeJSON({
      model: "smart", system: SYSTEM, schema: Insight, maxTokens: 1500, effort: "low",
      content: `My week (JSON):\n${JSON.stringify(ctx.summary)}`,
    });
    const blocked = data.points.flatMap((p) => findAllergens(p.text, ctx.me.allergies).map((a) => ({ rule: "allergen", allergen: a })));
    const output = { title: data.title, points: data.points.filter((p) => findAllergens(p.text, ctx.me.allergies).length === 0) };
    const { data: saved } = await supabaseAdmin().from("ai_outputs").insert({
      user_id: userId, kind: "insight", model, input_snapshot: ctx.summary, output, blocked_by_rules: blocked,
    }).select("id, created_at").single();
    return Response.json({ ...output, id: saved?.id, created_at: saved?.created_at, model });
  } catch (err) {
    return aiErrorResponse(err);
  }
}
