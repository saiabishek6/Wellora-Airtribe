import { currentUserId, supabaseServer } from "@/lib/supabase/server";
import { createDevice } from "@/lib/server/devices";
import { generateSampleMeals, generateSampleReadings, seedFromString } from "@/lib/sample-data";
import { findAllergens } from "@/lib/rules";
import { DEFAULT_TZ } from "@/lib/time";

/**
 * Connects a sample watch + CGM for the signed-in user and sends 14 days of readings
 * through the real /api/readings endpoint with the device's own key, exactly as a
 * HealthKit / Health Connect / Dexcom bridge will later.
 */
export async function POST(req: Request) {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "unauthorised" }, { status: 401 });

  const supabase = await supabaseServer();
  const [{ data: profile }, { data: allergies }] = await Promise.all([
    supabase.from("profiles").select("timezone, weight_kg").eq("id", userId).single(),
    supabase.from("allergies").select("allergen"),
  ]);
  const { count } = await supabase.from("devices").select("id", { count: "exact", head: true }).eq("provider", "sample");
  if (count) return Response.json({ error: "already_connected", message: "Sample devices are already connected." }, { status: 409 });

  const tz = profile?.timezone ?? DEFAULT_TZ;
  const seed = seedFromString(userId);

  const { key } = await createDevice(userId, "sample", "watch", "Sample watch and CGM");
  const readings = generateSampleReadings({ seed, tz, weightKg: profile?.weight_kg ?? undefined });

  const origin = new URL(req.url).origin;
  let accepted = 0;
  for (let i = 0; i < readings.length; i += 2000) {
    const res = await fetch(`${origin}/api/readings`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({ readings: readings.slice(i, i + 2000) }),
    });
    const out = await res.json();
    if (!res.ok) return Response.json({ error: "ingest_failed", detail: out }, { status: 502 });
    accepted += out.accepted;
  }

  // Sample meal and water history (clearly marked as sample), skipping anything with the user's allergens.
  const allergens = (allergies ?? []).map((a) => a.allergen as string);
  const { meals, water } = generateSampleMeals({ seed, tz, avoid: (t) => findAllergens(t, allergens).length > 0 });
  await supabase.from("meals").delete().eq("source", "sample");
  await supabase.from("meals").insert(meals.map((m) => ({ ...m, user_id: userId })));
  await supabase.from("water_logs").insert(water.map((w) => ({ ...w, user_id: userId })));

  return Response.json({ accepted, meals: meals.length, water: water.length });
}
