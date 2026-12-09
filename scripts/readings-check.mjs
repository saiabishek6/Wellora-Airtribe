// Exercises /api/readings the way a device bridge would. LOCAL stack + dev server only.
// Usage: node scripts/readings-check.mjs <email of an existing local user>
import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";
import { createHash, randomBytes } from "node:crypto";

const env = Object.fromEntries(readFileSync(".env.local", "utf8").split("\n").filter((l) => l.includes("=")).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim()]));
if (!/127\.0\.0\.1|localhost/.test(env.NEXT_PUBLIC_SUPABASE_URL)) throw new Error("local stack only");
const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const email = process.argv[2];
const { data: list } = await admin.auth.admin.listUsers();
const user = list.users.find((u) => u.email === email);
if (!user) throw new Error(`no local user ${email}`);

const key = `wlr_dev_${randomBytes(24).toString("base64url")}`;
const { data: dev } = await admin.from("devices").insert({ user_id: user.id, provider: "test_bridge", device_type: "cgm", label: "Endpoint test", ingest_key_hash: createHash("sha256").update(key).digest("hex") }).select("id").single();
const post = (body, k = key) => fetch("http://localhost:3000/api/readings", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${k}` }, body: JSON.stringify(body) }).then(async (r) => ({ status: r.status, body: await r.json() }));

const at = new Date(Date.now() - 60_000).toISOString();
const results = [];
const check = (n, ok, extra = "") => results.push([n, ok, extra]);
try {
  let r = await post({ readings: [{ type: "glucose", value: 11.2, unit: "mmol/L", taken_at: at }] });
  check("mmol/L accepted", r.status === 200 && r.body.accepted === 1);
  const { data: g } = await admin.from("readings").select("value, unit").eq("device_id", dev.id).single();
  check("converted to mg/dL", Number(g.value) === 202 && g.unit === "mg/dL", `${g.value} ${g.unit}`);
  check("rules flag the 202 mg/dL reading", r.body.flags?.[0]?.level === "doctor", r.body.flags?.[0]?.message);
  r = await post({ readings: [{ type: "glucose", value: 11.2, unit: "mmol/L", taken_at: at }] });
  const { count } = await admin.from("readings").select("id", { count: "exact", head: true }).eq("device_id", dev.id);
  check("re-sending the same reading does not duplicate", count === 1);
  r = await post({ readings: [{ type: "hr", value: 900, taken_at: at }] });
  check("implausible value rejected", r.status === 200 && r.body.accepted === 0 && r.body.rejected.length === 1);
  r = await post({ readings: [{ type: "bp_sys", value: 186, taken_at: at }, { type: "bp_dia", value: 118, taken_at: at }] });
  check("BP crisis escalates to urgent", r.body.flags?.[0]?.level === "urgent", r.body.flags?.[0]?.message);
  r = await post({ readings: [{ type: "glucose", value: 100, taken_at: at }] }, "wlr_dev_not-a-real-key");
  check("unknown device key refused", r.status === 401);
  r = await post({ nope: true });
  check("malformed body refused", r.status === 400);
} finally {
  await admin.from("readings").delete().eq("device_id", dev.id);
  await admin.from("readings").delete().eq("source", "test_bridge").eq("user_id", user.id);
  await admin.from("devices").delete().eq("id", dev.id);
}
let failed = 0;
for (const [n, ok, x] of results) { console.log(`${ok ? "pass" : "FAIL"}  ${n}${x ? `  (${x})` : ""}`); if (!ok) failed++; }
process.exit(failed ? 1 : 0);
