import { z } from "zod";
import { aiErrorResponse, claudeJSON } from "@/lib/ai";
import { CHARTS } from "@/lib/coach-charts";
import { findAllergens, routeQuestion } from "@/lib/rules";
import { healthContext } from "@/lib/server/context";
import { currentUserId, supabaseAdmin } from "@/lib/supabase/server";

/**
 * The Coach. The rules engine reads every question first: emergencies and
 * medicine or diagnosis questions get fixed answers and never reach Claude.
 * Everything else goes to Claude Sonnet with a 7-day summary of the person's data.
 */


const Body = z.object({
  message: z.string().trim().min(1).max(1000),
  history: z.array(z.object({ role: z.enum(["user", "coach"]), text: z.string().max(2000) })).max(12).optional(),
});

const Answer = z.object({
  reply: z.string().describe("The answer, 1 to 4 short paragraphs of plain text. No markdown headings, no bullet symbols."),
  chart: z.enum(CHARTS).describe("The one chart from the person's own data that best supports the answer, or none."),
  next_step: z.string().describe("One small, concrete action for today, or an empty string."),
});

const SYSTEM = `You are the Wellora coach: a calm, practical health-habits guide for people in India managing conditions such as PCOS, type 2 diabetes, high blood pressure, hypothyroidism, chronic stress, IBS and insomnia. Brand voice: "Small steps. Lasting change." Warm, specific, never preachy, no exclamation marks, no emoji.

You receive the person's 7-day data summary as JSON, followed by the conversation. Ground every answer in their numbers when relevant, and say which numbers you used.

Hard rules (a separate rules engine enforces safety; stay inside it):
- Never diagnose, never suggest starting, stopping or changing a medicine or dose. For those, tell them to ask their doctor and mention the doctor report under Me.
- Never suggest a food containing any of their allergens. Respect their diet type (veg, eggetarian, vegan, non-veg).
- Respect meal_limits and condition_rules: e.g. carb cap per meal for diabetes, low-GI preference for PCOS and diabetes, low salt for high BP, caffeine cut-off for insomnia or stress, 4-hour gap between thyroid tablet and calcium or iron, no elimination diets for IBS.
- If rules_engine_flag is "doctor" or "urgent", acknowledge it plainly and point them to their doctor first.
- Prefer Indian foods and household measures (katori, roti, dal, curd, sprouts, paneer).
- If the data does not answer the question, say so instead of guessing.
- Pick the one chart that best shows what you are talking about; "none" if nothing fits.`;

export async function POST(req: Request) {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "unauthorised" }, { status: 401 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "invalid_body" }, { status: 400 });
  const { message, history = [] } = parsed.data;

  // Safety routing happens before any AI call.
  const route = routeQuestion(message);
  if (route.kind !== "ok") {
    return Response.json({ reply: route.reply, chart: "none", next_step: "", source: "rules", route: route.kind });
  }

  const ctx = await healthContext();
  if (!ctx) return Response.json({ error: "unauthorised" }, { status: 401 });

  try {
    const convo = history.map((h) => `${h.role === "user" ? "Person" : "Coach"}: ${h.text}`).join("\n");
    const { data, model } = await claudeJSON({
      model: "smart",
      system: SYSTEM,
      schema: Answer,
      maxTokens: 2000,
      effort: "low",
      content: `My data (JSON):\n${JSON.stringify(ctx.summary)}\n\n${convo ? `Conversation so far:\n${convo}\n\n` : ""}My question: ${message}`,
    });

    // Last check: if the reply names an allergen anyway, the rules engine replaces it.
    const hits = findAllergens(`${data.reply} ${data.next_step}`, ctx.me.allergies);
    const blocked = hits.length > 0;
    const answer = blocked
      ? { reply: `I started to suggest something with ${hits.join(", ")}, which is on your allergy list, so I've held that answer back. Ask again and I'll suggest options without it.`, chart: "none" as const, next_step: "" }
      : data;

    await supabaseAdmin().from("ai_outputs").insert({
      user_id: userId, kind: "chat", model,
      input_snapshot: { message, history_len: history.length, summary: ctx.summary },
      output: { ...data, shown: answer },
      blocked_by_rules: hits.map((a) => ({ rule: "allergen", allergen: a })),
    });
    return Response.json({ ...answer, source: "claude", model });
  } catch (err) {
    return aiErrorResponse(err);
  }
}
