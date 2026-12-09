import { z } from "zod";
import { aiErrorResponse, claudeJSON } from "@/lib/ai";
import { findAllergens, mealFlags, mealLimits } from "@/lib/rules";
import { currentUserId, supabaseAdmin, supabaseServer } from "@/lib/supabase/server";

/**
 * Meal photo -> estimate. Claude Haiku looks at the plate; the rules engine then
 * checks the result against the person's allergies and conditions. Nothing is saved
 * as a meal here: the person reviews the estimate and confirms it in the app.
 *
 *   POST /api/ai/meal-photo  { path: "<uid>/<file>.jpg", slot?: "lunch", note?: "half portion" }
 */

const Body = z.object({
  path: z.string().min(3).max(200),
  slot: z.enum(["breakfast", "lunch", "snack", "dinner"]).optional(),
  note: z.string().max(300).optional(),
});

const Estimate = z.object({
  is_food: z.boolean().describe("False if the photo does not show food or drink."),
  title: z.string().describe("Short everyday name for the whole meal, e.g. 'Rajma chawal with salad'."),
  items: z.array(
    z.object({
      name: z.string(),
      portion: z.string().describe("Visible portion in household terms, e.g. '1 katori (150 g)' or '2 rotis'."),
      kcal: z.number(),
      protein_g: z.number(),
      carbs_g: z.number(),
      fat_g: z.number(),
      likely_ingredients: z.array(z.string()).describe("Common ingredients for this dish, including hidden ones such as ghee, peanuts, cashew paste, besan, curd, wheat."),
    }),
  ),
  gi_band: z.enum(["low", "medium", "high"]).describe("Overall glycaemic load of the plate."),
  confidence: z.enum(["low", "medium", "high"]),
  note: z.string().describe("One plain sentence on what was hard to judge, or an empty string."),
});

const SYSTEM = `You estimate the nutrition of a meal from one photo for Wellora, a health app used mostly in India.

Rules:
- Describe only what is on the plate. Identify each dish, estimate the visible portion in household measures, and give kcal, protein, carbs and fat per item.
- Prefer Indian home-cooking norms for oil and ghee unless the photo shows otherwise. Use typical restaurant values only when it is clearly restaurant food.
- List likely ingredients per dish, including hidden ones that matter for allergies (peanuts in poha or chutney, cashew in gravies, besan, curd, wheat, egg in baked goods).
- Be honest about uncertainty: lower the confidence when portions are hidden, the dish is ambiguous, or the photo is dark.
- Do not give medical, diet or weight-loss advice. Do not comment on whether the person should eat it. Another part of the app handles that.
- If the photo is not food, set is_food to false and return an empty items list.`;

export async function POST(req: Request) {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "unauthorised" }, { status: 401 });

  let body: z.infer<typeof Body>;
  try {
    body = Body.parse(await req.json());
  } catch {
    return Response.json({ error: "invalid_body", message: "Send { path } for an uploaded meal photo." }, { status: 400 });
  }
  if (!body.path.startsWith(`${userId}/`)) return Response.json({ error: "forbidden" }, { status: 403 });

  const sb = await supabaseServer();
  const [{ data: file, error: dlErr }, { data: conds }, { data: allergies }, { data: profile }] = await Promise.all([
    sb.storage.from("meal-photos").download(body.path),
    sb.from("conditions").select("condition"),
    sb.from("allergies").select("allergen"),
    sb.from("profiles").select("diet_type").eq("id", userId).maybeSingle(),
  ]);
  if (dlErr || !file) return Response.json({ error: "photo_not_found", message: "Upload the photo again." }, { status: 404 });

  const mediaType = (file.type || "image/jpeg") as "image/jpeg" | "image/png" | "image/webp";
  const b64 = Buffer.from(await file.arrayBuffer()).toString("base64");
  const conditions = (conds ?? []).map((c) => c.condition as string);
  const allergenList = (allergies ?? []).map((a) => a.allergen as string);

  try {
    const { data: est, model } = await claudeJSON({
      model: "fast",
      system: SYSTEM,
      maxTokens: 2500,
      schema: Estimate,
      content: [
        { type: "image", source: { type: "base64", media_type: mediaType, data: b64 } },
        {
          type: "text",
          text: [
            body.slot ? `Meal: ${body.slot}.` : "",
            body.note ? `The person added: "${body.note}".` : "",
            "Estimate this meal.",
          ].filter(Boolean).join(" "),
        },
      ],
    });

    const totals = est.items.reduce(
      (a, i) => ({ kcal: a.kcal + i.kcal, protein_g: a.protein_g + i.protein_g, carbs_g: a.carbs_g + i.carbs_g, fat_g: a.fat_g + i.fat_g }),
      { kcal: 0, protein_g: 0, carbs_g: 0, fat_g: 0 },
    );
    const round = (n: number) => Math.round(n);
    const meal = {
      title: est.title,
      items: est.items,
      kcal: round(totals.kcal),
      protein_g: round(totals.protein_g),
      carbs_g: round(totals.carbs_g),
      fat_g: round(totals.fat_g),
      gi_band: est.gi_band,
    };

    // The rules engine has the last word on safety.
    const searchable = [est.title, ...est.items.flatMap((i) => [i.name, ...i.likely_ingredients])].join(" ; ");
    const allergensFound = findAllergens(searchable, allergenList);
    const flags = mealFlags(meal, conditions);
    const limits = mealLimits(conditions);

    const { data: saved } = await supabaseAdmin()
      .from("ai_outputs")
      .insert({
        user_id: userId,
        kind: "photo",
        input_snapshot: { path: body.path, slot: body.slot ?? null, note: body.note ?? null, conditions, allergies: allergenList, diet: profile?.diet_type ?? null },
        output: { estimate: est, meal },
        model,
        blocked_by_rules: allergensFound.map((a) => ({ rule: "allergen", allergen: a })),
      })
      .select("id")
      .single();

    return Response.json({
      ai_output_id: saved?.id ?? null,
      model,
      is_food: est.is_food,
      confidence: est.confidence,
      note: est.note,
      meal,
      allergens: allergensFound,
      flags,
      limits: { maxCarbsPerMeal: limits.maxCarbsPerMeal, preferLowGi: limits.preferLowGi },
    });
  } catch (err) {
    return aiErrorResponse(err);
  }
}
