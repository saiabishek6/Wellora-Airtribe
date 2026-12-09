import { z } from "zod";
import { currentUserId, supabaseAdmin } from "@/lib/supabase/server";
import { deviceForKey } from "@/lib/server/devices";
import { classifyBp, classifyGlucose, type Flag } from "@/lib/rules";

/**
 * Device data endpoint. Watches, CGMs, cuffs and scales (or a bridge app that reads
 * HealthKit / Health Connect / Dexcom) POST readings here in one standard format.
 *
 *   POST /api/readings
 *   Authorization: Bearer wlr_dev_...        (a device ingest key)  or a signed-in session
 *   { "readings": [ { "type": "glucose", "value": 6.1, "unit": "mmol/L", "taken_at": "2026-12-09T08:15:00Z" } ] }
 *
 * Units are normalised (mmol/L -> mg/dL, lb -> kg, seconds -> minutes) and rows are
 * upserted, so a bridge can safely resend the same window.
 */

const Reading = z.object({
  type: z.enum(["steps", "hr", "hrv", "resp", "glucose", "bp_sys", "bp_dia", "sleep_stage", "weight", "spo2"]),
  value: z.number().finite(),
  unit: z.string().max(20).optional(),
  taken_at: z.iso.datetime({ offset: true }),
  duration_min: z.number().nonnegative().max(1440).optional(),
  meta: z.record(z.string(), z.unknown()).optional(),
});
const Body = z.object({ readings: z.array(Reading).min(1).max(5000) });

const CANONICAL_UNIT: Record<string, string> = {
  steps: "count", hr: "bpm", hrv: "ms", resp: "breaths/min", glucose: "mg/dL",
  bp_sys: "mmHg", bp_dia: "mmHg", sleep_stage: "min", weight: "kg", spo2: "%",
};

const PLAUSIBLE: Record<string, [number, number]> = {
  steps: [0, 60000], hr: [25, 240], hrv: [1, 300], resp: [4, 60], glucose: [20, 600],
  bp_sys: [60, 260], bp_dia: [30, 160], sleep_stage: [0, 1440], weight: [20, 300], spo2: [50, 100],
};

function normalise(r: z.infer<typeof Reading>) {
  let value = r.value;
  const unit = (r.unit ?? "").toLowerCase();
  if (r.type === "glucose" && unit.startsWith("mmol")) value = Math.round(value * 18.016);
  if (r.type === "weight" && (unit === "lb" || unit === "lbs")) value = Math.round(value * 0.45359237 * 10) / 10;
  if (r.type === "sleep_stage" && unit === "s") value = value / 60;
  const duration = r.type === "sleep_stage" ? (r.duration_min ?? value) : r.duration_min;
  return { ...r, value, unit: CANONICAL_UNIT[r.type], duration_min: duration };
}

export async function POST(req: Request) {
  const auth = req.headers.get("authorization") ?? "";
  const bearer = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";

  let userId: string | null = null;
  let deviceId: string | null = null;
  let source = "manual";
  if (bearer.startsWith("wlr_dev_")) {
    const device = await deviceForKey(bearer);
    if (!device) return Response.json({ error: "unknown_device", message: "This device key is not recognised. Reconnect the device in Wellora." }, { status: 401 });
    userId = device.user_id;
    deviceId = device.id;
    source = device.provider;
  } else {
    userId = await currentUserId();
  }
  if (!userId) return Response.json({ error: "unauthorised", message: "Send a device key or sign in." }, { status: 401 });

  let body: z.infer<typeof Body>;
  try {
    body = Body.parse(await req.json());
  } catch (e) {
    const issues = e instanceof z.ZodError ? e.issues.slice(0, 5) : undefined;
    return Response.json({ error: "invalid_body", message: "Expected { readings: [...] } in the documented format.", issues }, { status: 400 });
  }

  type Row = { user_id: string; device_id: string | null; source: string; type: string; value: number; unit: string; taken_at: string; duration_min: number | null; meta: Record<string, unknown> };
  const rows: Row[] = [];
  const rejected: { index: number; reason: string }[] = [];
  for (const [i, raw] of body.readings.entries()) {
    const r = normalise(raw);
    const [lo, hi] = PLAUSIBLE[r.type];
    if (r.value < lo || r.value > hi) {
      rejected.push({ index: i, reason: `${r.type} ${r.value} ${r.unit} is outside the plausible range` });
      continue;
    }
    rows.push({
      user_id: userId, device_id: deviceId, source,
      type: r.type, value: r.value, unit: r.unit, taken_at: r.taken_at,
      duration_min: r.duration_min ?? null, meta: r.meta ?? {},
    });
  }

  const db = supabaseAdmin();
  for (let i = 0; i < rows.length; i += 1000) {
    const { error } = await db.from("readings").upsert(rows.slice(i, i + 1000), { onConflict: "user_id,type,taken_at,source" });
    if (error) return Response.json({ error: "db_error", message: error.message }, { status: 500 });
  }
  if (deviceId) await db.from("devices").update({ last_sync: new Date().toISOString() }).eq("id", deviceId);

  // The rules engine looks at the newest glucose and BP in this batch and says if anything needs attention.
  const flags: Flag[] = [];
  const newest = (t: string) => rows.filter((r) => r.type === t).sort((a, b) => b.taken_at.localeCompare(a.taken_at))[0];
  const g = newest("glucose");
  if (g) flags.push(classifyGlucose(g.value));
  const s = newest("bp_sys");
  const d = s && rows.find((r) => r.type === "bp_dia" && r.taken_at === s.taken_at);
  if (s && d) flags.push(classifyBp(s.value, d.value));

  return Response.json({ accepted: rows.length, rejected, flags: flags.filter((f) => f.level !== "ok") });
}
