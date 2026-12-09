// Verifies row-level security: user B must not read or change user A's rows.
// Uses throwaway users on the LOCAL stack only, then deletes them.
import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";

const env = Object.fromEntries(readFileSync(".env.local", "utf8").split("\n").filter((l) => l.includes("=")).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim()]));
const url = env.NEXT_PUBLIC_SUPABASE_URL;
if (!/127\.0\.0\.1|localhost/.test(url)) throw new Error("rls-check runs against the local stack only");
const admin = createClient(url, env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });

async function makeUser(tag) {
  const email = `rls-${tag}-${randomBytes(4).toString("hex")}@wellora.test`;
  const password = randomBytes(18).toString("base64url");
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  const c = createClient(url, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false } });
  const { error: e2 } = await c.auth.signInWithPassword({ email, password });
  if (e2) throw e2;
  return { id: data.user.id, c };
}

const a = await makeUser("a"), b = await makeUser("b");
const results = [];
const check = (name, ok) => results.push([name, ok]);
try {
  const p = await a.c.from("profiles").select("id, name");
  check("trigger created A's profile", p.data?.length === 1);
  const g = await a.c.from("goals").select("kind");
  check("trigger created 5 starting goals", g.data?.length === 5);

  await a.c.from("water_logs").insert({ amount_ml: 250 });
  await a.c.from("readings").insert({ type: "glucose", value: 110, unit: "mg/dL", taken_at: new Date().toISOString() });
  await a.c.from("conditions").insert({ condition: "pcos" });

  for (const t of ["profiles", "water_logs", "readings", "conditions", "goals"]) {
    const r = await b.c.from(t).select("*").eq(t === "profiles" ? "id" : "user_id", a.id);
    check(`B cannot read A's ${t}`, (r.data ?? []).length === 0);
  }
  const forged = await b.c.from("water_logs").insert({ user_id: a.id, amount_ml: 250 });
  check("B cannot insert rows as A", Boolean(forged.error));
  const upd = await b.c.from("profiles").update({ name: "hacked" }).eq("id", a.id).select();
  check("B cannot update A's profile", (upd.data ?? []).length === 0);
  const anon = createClient(url, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false } });
  const ar = await anon.from("readings").select("*");
  check("anonymous visitors read nothing", (ar.data ?? []).length === 0);
  const ai = await a.c.from("ai_outputs").insert({ user_id: a.id, kind: "chat", input_snapshot: {}, output: {}, model: "x" });
  check("users cannot write AI audit rows", Boolean(ai.error));
  const rules = await a.c.from("condition_rules").select("rule_key");
  check("condition rules readable", (rules.data ?? []).length > 20);
  const dev = await a.c.from("devices").insert({ provider: "x", device_type: "watch", ingest_key_hash: "abc" });
  check("users cannot mint device keys directly", Boolean(dev.error));
} finally {
  await admin.auth.admin.deleteUser(a.id);
  await admin.auth.admin.deleteUser(b.id);
}
let failed = 0;
for (const [n, ok] of results) { console.log(`${ok ? "pass" : "FAIL"}  ${n}`); if (!ok) failed++; }
process.exit(failed ? 1 : 0);
