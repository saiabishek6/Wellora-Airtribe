import { timingSafeEqual } from "node:crypto";
import { dueSlot, type ReminderRow } from "@/lib/reminders";
import { pushConfigured, pushToUser } from "@/lib/server/push";
import { reminderCopy } from "@/lib/server/reminder-copy";
import { supabaseAdmin } from "@/lib/supabase/server";
import { DEFAULT_TZ, localDayStart } from "@/lib/time";

/**
 * Called every 15 minutes by Supabase pg_cron (private.dispatch_reminders) with
 * Authorization: Bearer CRON_SECRET. Sends each reminder whose time fell in the
 * last 15 minutes in the person's own time zone, skipping ones already done.
 */

function authorised(req: Request) {
  const secret = process.env.CRON_SECRET ?? "";
  const got = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!secret || got.length !== secret.length) return false;
  return timingSafeEqual(Buffer.from(got), Buffer.from(secret));
}

export async function POST(req: Request) {
  if (!authorised(req)) return Response.json({ error: "unauthorised" }, { status: 401 });
  if (!pushConfigured()) return Response.json({ error: "push_not_configured" }, { status: 503 });

  const now = new Date();
  const admin = supabaseAdmin();

  // Only people with at least one device subscribed can receive anything.
  const { data: subs } = await admin.from("push_subscriptions").select("user_id");
  const userIds = Array.from(new Set((subs ?? []).map((s) => s.user_id as string)));
  if (!userIds.length) return Response.json({ checked: 0, sent: 0 });

  const [{ data: reminders }, { data: profiles }] = await Promise.all([
    admin.from("reminders").select("id, user_id, kind, label, schedule, enabled, last_sent").eq("enabled", true).in("user_id", userIds),
    admin.from("profiles").select("id, name, timezone").in("id", userIds),
  ]);
  const tzOf = new Map((profiles ?? []).map((p) => [p.id as string, (p.timezone as string) || DEFAULT_TZ]));
  const nameOf = new Map((profiles ?? []).map((p) => [p.id as string, ((p.name as string) ?? "").split(/\s+/)[0] || "there"]));

  const due = (reminders ?? [])
    .map((r) => ({ r: r as ReminderRow & { user_id: string }, slot: dueSlot(r as ReminderRow, tzOf.get(r.user_id) ?? DEFAULT_TZ, now) }))
    .filter((x): x is { r: ReminderRow & { user_id: string }; slot: string } => Boolean(x.slot));

  const results: { id: string; kind: string; status: string }[] = [];
  for (const { r, slot } of due) {
    const tz = tzOf.get(r.user_id) ?? DEFAULT_TZ;
    const dayStart = localDayStart(tz, now).toISOString();
    const [{ data: water }, { data: steps }, { data: meals }, { data: goals }] = await Promise.all([
      admin.from("water_logs").select("amount_ml, taken_at").eq("user_id", r.user_id).gte("taken_at", dayStart).order("taken_at", { ascending: false }),
      admin.from("readings").select("value").eq("user_id", r.user_id).eq("type", "steps").gte("taken_at", dayStart),
      admin.from("meals").select("protein_g, taken_at").eq("user_id", r.user_id).gte("taken_at", dayStart).order("taken_at", { ascending: false }),
      admin.from("goals").select("kind, target, from_date").eq("user_id", r.user_id).order("from_date", { ascending: false }),
    ]);
    const goal = (k: string, d: number) => Number(goals?.find((g) => g.kind === k)?.target ?? d);
    const ml = (water ?? []).reduce((a, w) => a + Number(w.amount_ml), 0);
    const ctx = {
      firstName: nameOf.get(r.user_id) ?? "there",
      slot,
      conditions: [],
      glasses: Math.floor(ml / 250),
      waterGoal: goal("water_glasses", 8),
      steps: Math.round((steps ?? []).reduce((a, s) => a + Number(s.value), 0)),
      stepsGoal: goal("steps", 8000),
      proteinG: (meals ?? []).reduce((a, m) => a + Number(m.protein_g ?? 0), 0),
      proteinGoal: goal("protein_g", 60),
    };

    // Skip what is already done, so reminders never nag.
    const minsSince = (iso?: string) => (iso ? (now.getTime() - new Date(iso).getTime()) / 60000 : Infinity);
    let skip: string | null = null;
    if (r.kind === "water" && ctx.glasses >= ctx.waterGoal) skip = "water goal met";
    else if (r.kind === "water" && minsSince(water?.[0]?.taken_at) < 45) skip = "drank recently";
    else if (r.kind === "meal" && minsSince(meals?.[0]?.taken_at) < 60) skip = "meal just logged";

    await admin.from("reminders").update({ last_sent: now.toISOString() }).eq("id", r.id);
    if (skip) {
      results.push({ id: r.id, kind: r.kind, status: `skipped: ${skip}` });
      continue;
    }

    const copy = await reminderCopy(r, ctx);
    const sent = await pushToUser(r.user_id, { title: copy.title, body: copy.body, url: copy.url, tag: copy.tag });
    if (copy.model) {
      await admin.from("ai_outputs").insert({
        user_id: r.user_id, kind: "reminder", model: copy.model,
        input_snapshot: { reminder_id: r.id, kind: r.kind, slot, glasses: ctx.glasses, steps: ctx.steps },
        output: { title: copy.title, body: copy.body },
      });
    }
    results.push({ id: r.id, kind: r.kind, status: `sent to ${sent.sent} of ${sent.devices} devices` });
  }

  return Response.json({ checked: reminders?.length ?? 0, due: due.length, results });
}
