import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import type { Metadata } from "next";
import { Loading, Panel } from "@/components/app/ui";
import { CONDITIONS } from "@/lib/rules";
import { supabaseAdmin } from "@/lib/supabase/server";
import { currentAdmin } from "@/lib/server/admin";
import { saveRuleValue, setApproval } from "./actions";

export const metadata: Metadata = { title: "Admin console" };

type Rule = { id: string; condition: string; rule_key: string; value: Record<string, unknown>; approved_by: string | null; approved_on: string | null };
type Device = { id: string; user_id: string; provider: string; device_type: string; label: string | null; last_sync: string | null };
type Flagged = { id: string; user_id: string; kind: string; model: string; output: Record<string, unknown>; blocked_by_rules: unknown[]; created_at: string };

const MESSAGES: Record<string, string> = {
  "saved=value": "Rule saved. It is back to pending doctor review until someone signs it off again.",
  "saved=approved": "Sign-off recorded. The app now shows this rule as approved.",
  "saved=pending": "Sign-off cleared. The rule shows as pending doctor review.",
  "error=invalid_json": "That value isn't valid JSON. Nothing was saved.",
  "error=locked": "Safety thresholds are set in the rules engine code, not here. Nothing was saved.",
  "error=approval_incomplete": "Enter the doctor's name and the date to record a sign-off.",
  "error=not_found": "That rule no longer exists.",
  "error=save_failed": "The database refused the change. Try again.",
  "error=not_admin": "Only admins can change rules.",
};

/** Request time for this dynamic, per-request page (it reads cookies, so it is never prerendered). */
const requestTime = () => Date.now();

const conditionName = (id: string) => (id === "all" ? "Safety thresholds (everyone)" : CONDITIONS.find((c) => c.id === id)?.label ?? id);
const fmtTime = (iso: string | null) =>
  iso ? new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(new Date(iso)) : "Never";

function excerpt(kind: string, out: Record<string, unknown>): string {
  const pick = (k: string) => (typeof out[k] === "string" ? (out[k] as string) : "");
  const points = Array.isArray(out.points) ? (out.points as { text?: string }[]).map((p) => p.text).filter(Boolean).join(" ") : "";
  const text = pick("shown") || pick("reply") || pick("title") || pick("headline") || points || JSON.stringify(out);
  return `${kind === "photo" ? "Meal: " : ""}${text}`.slice(0, 240);
}
function blockedLabel(b: unknown): string {
  if (b && typeof b === "object") {
    const o = b as Record<string, unknown>;
    return [o.rule, o.allergen ?? o.title ?? o.item].filter(Boolean).join(": ") || JSON.stringify(o);
  }
  return String(b);
}

async function Console({ query }: { query: Promise<Record<string, string | string[] | undefined>> }) {
  await connection();
  const me = await currentAdmin();
  if (!me) notFound();
  const q = await query;
  const flash = Object.entries(q).map(([k, v]) => MESSAGES[`${k}=${v}`]).find(Boolean);
  const isError = Boolean(q.error);

  const db = supabaseAdmin();
  const now = requestTime(), day = 864e5;
  const since24 = new Date(now - day).toISOString();
  const days = Array.from({ length: 14 }, (_, i) => {
    const end = new Date(now - (13 - i) * day);
    return { from: new Date(end.getTime() - day).toISOString(), to: end.toISOString(), label: end.toISOString().slice(5, 10) };
  });

  const [users, ai7, rulesRes, devicesRes, flaggedRes, perDay] = await Promise.all([
    db.from("profiles").select("id", { count: "exact", head: true }),
    db.from("ai_outputs").select("id", { count: "exact", head: true }).gte("created_at", new Date(now - 7 * day).toISOString()),
    db.from("condition_rules").select("id, condition, rule_key, value, approved_by, approved_on").order("condition").order("rule_key"),
    db.from("devices").select("id, user_id, provider, device_type, label, last_sync").order("last_sync", { ascending: false, nullsFirst: false }).limit(100),
    db.from("ai_outputs").select("id, user_id, kind, model, output, blocked_by_rules, created_at").neq("blocked_by_rules", "[]").order("created_at", { ascending: false }).limit(30),
    Promise.all(days.map((d) => db.from("readings").select("id", { count: "exact", head: true }).gte("taken_at", d.from).lt("taken_at", d.to))),
  ]);
  const rules = (rulesRes.data ?? []) as Rule[];
  const devices = (devicesRes.data ?? []) as Device[];
  const flagged = (flaggedRes.data ?? []) as Flagged[];
  const counts = perDay.map((r) => r.count ?? 0);
  const deviceCounts = await Promise.all(devices.map((d) =>
    db.from("readings").select("id", { count: "exact", head: true }).eq("device_id", d.id).gte("taken_at", since24).then((r) => r.count ?? 0)));
  const max = Math.max(1, ...counts);
  const pending = rules.filter((r) => !r.approved_by).length;
  const stale = devices.filter((d) => !d.last_sync || now - new Date(d.last_sync).getTime() > day).length;
  const groups = Array.from(new Set(rules.map((r) => r.condition))).sort((a, b) => (a === "all" ? -1 : b === "all" ? 1 : a.localeCompare(b)));

  return (
    <>
      <header>
        <p className="text-sm text-muted">Signed in as {me.email}</p>
        <h1 className="mt-1 text-4xl text-sage">Admin console</h1>
      </header>
      {flash && (
        <p role={isError ? "alert" : "status"} className={`mt-5 rounded-2xl px-4 py-3 text-sm ${isError ? "bg-alert-bg text-alert" : "bg-mist text-sage"}`}>{flash}</p>
      )}

      <section aria-labelledby="overview-h" className="mt-8 grid gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] [&>*]:min-w-0">
        <h2 id="overview-h" className="sr-only">Overview</h2>
        <dl className="grid grid-cols-2 gap-3">
          {[
            ["People", users.count ?? 0],
            ["AI replies, 7 days", ai7.count ?? 0],
            ["Rules pending review", `${pending} of ${rules.length}`],
            ["Devices not synced in 24 h", `${stale} of ${devices.length}`],
          ].map(([k, v]) => (
            <div key={k} className="rounded-[var(--radius-panel)] bg-[#FFFCF6] p-4 ring-1 ring-line/70">
              <dt className="text-sm text-muted">{k}</dt>
              <dd className="num mt-1 text-2xl font-semibold text-sage">{typeof v === "number" ? v.toLocaleString("en-IN") : v}</dd>
            </div>
          ))}
        </dl>
        <Panel title="Readings received per day" note="All users, last 14 days">
          <div role="img" aria-label={`Readings per day: ${counts.map((c, i) => `${days[i].label} ${c}`).join(", ")}`} className="mt-4 flex h-28 items-end gap-1.5">
            {counts.map((c, i) => (
              <div key={i} className="flex h-full flex-1 flex-col justify-end">
                <div className="rounded-t-md bg-sage" style={{ height: `${Math.max(c ? 4 : 1, (c / max) * 100)}%`, opacity: c ? 1 : 0.25 }} />
              </div>
            ))}
          </div>
          <div aria-hidden className="mt-1.5 flex justify-between text-xs text-muted"><span>{days[0].label}</span><span>{days[13].label}</span></div>
        </Panel>
      </section>

      <section id="rules" aria-labelledby="rules-h" className="mt-12 scroll-mt-6">
        <h2 id="rules-h" className="text-2xl text-sage">Condition rules</h2>
        <p className="mt-2 max-w-3xl text-sm text-ink">
          The Plan screen and the AI read these rules live. Every rule stays <strong>pending doctor review</strong> until a doctor&apos;s name and date are recorded. Changing a value clears its sign-off. Safety thresholds are enforced in code (<code>src/lib/rules.ts</code>), so here they can be signed off but not edited.
        </p>
        <div className="mt-6 grid gap-6">
          {groups.map((g) => (
            <div key={g} className="rounded-[var(--radius-panel)] bg-[#FFFCF6] p-5 ring-1 ring-line/70 lg:p-6">
              <h3 className="font-serif text-xl text-sage">{conditionName(g)}</h3>
              <ul className="mt-3 divide-y divide-line">
                {rules.filter((r) => r.condition === g).map((r) => (
                  <li key={r.id} className="grid gap-4 py-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] [&>*]:min-w-0">
                    <div>
                      <p className="flex flex-wrap items-center gap-2 text-sm">
                        <span className="font-medium text-ink">{r.rule_key.replaceAll("_", " ")}</span>
                        {r.approved_by ? (
                          <span className="rounded-full bg-mist px-2.5 py-0.5 text-xs text-sage">Approved by {r.approved_by}, {r.approved_on}</span>
                        ) : (
                          <span className="rounded-full bg-[#F6E9CC] px-2.5 py-0.5 text-xs text-[#8A6217]">Pending doctor review</span>
                        )}
                      </p>
                      {g === "all" ? (
                        <pre className="mt-2 overflow-x-auto rounded-xl bg-neutral/60 px-3 py-2 text-xs text-ink" tabIndex={0} aria-label={`${r.rule_key} value`}>{JSON.stringify(r.value)}</pre>
                      ) : (
                        <form action={saveRuleValue} className="mt-2 grid gap-2">
                          <input type="hidden" name="id" value={r.id} />
                          <label className="text-xs text-muted" htmlFor={`v-${r.id}`}>Value (JSON)</label>
                          <textarea id={`v-${r.id}`} name="value" rows={3} defaultValue={JSON.stringify(r.value, null, 1)}
                            className="w-full rounded-xl border border-line bg-white px-3 py-2 font-mono text-xs text-ink" />
                          <button className="justify-self-start rounded-full bg-neutral px-4 py-2 text-sm font-medium text-sage hover:bg-mist">Save value</button>
                        </form>
                      )}
                    </div>
                    <div className="grid content-start gap-2">
                      <form action={setApproval} className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
                        <input type="hidden" name="id" value={r.id} />
                        <label className="grid gap-1 text-xs text-muted">Doctor
                          <input name="approved_by" defaultValue={r.approved_by ?? ""} placeholder="Dr name, registration no." className="h-10 rounded-xl border border-line bg-white px-3 text-sm text-ink" />
                        </label>
                        <label className="grid gap-1 text-xs text-muted">Date
                          <input name="approved_on" type="date" defaultValue={r.approved_on ?? ""} className="h-10 rounded-xl border border-line bg-white px-3 text-sm text-ink" />
                        </label>
                        <button className="rounded-full bg-sage px-4 py-2 text-sm font-medium text-cream hover:bg-sage-deep sm:col-span-2 sm:justify-self-start">Record sign-off</button>
                      </form>
                      {r.approved_by && (
                        <form action={setApproval}>
                          <input type="hidden" name="id" value={r.id} />
                          <input type="hidden" name="clear" value="1" />
                          <button className="text-sm text-sage underline underline-offset-4">Mark as pending again</button>
                        </form>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="devices-h" className="mt-12">
        <h2 id="devices-h" className="text-2xl text-sage">Device sync health</h2>
        <p className="mt-2 text-sm text-ink">Every connected device across all users. A device that hasn&apos;t sent anything in 24 hours is marked stale.</p>
        {devices.length === 0 ? (
          <p className="mt-4 rounded-2xl bg-neutral/60 px-4 py-3 text-sm text-ink">No devices connected yet.</p>
        ) : (
          <div className="mt-4 overflow-x-auto rounded-[var(--radius-panel)] bg-[#FFFCF6] ring-1 ring-line/70" tabIndex={0} aria-label="Device sync table">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="text-left text-muted"><tr>
                <th scope="col" className="px-4 py-3 font-medium">Status</th><th scope="col" className="px-4 py-3 font-medium">Device</th>
                <th scope="col" className="px-4 py-3 font-medium">User</th><th scope="col" className="px-4 py-3 font-medium">Last sync</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Readings, 24 h</th>
              </tr></thead>
              <tbody className="divide-y divide-line">
                {devices.map((d, i) => {
                  const ok = d.last_sync && now - new Date(d.last_sync).getTime() <= day;
                  return (
                    <tr key={d.id}>
                      <td className="px-4 py-3"><span className="inline-flex items-center gap-2"><span aria-hidden className={`size-2.5 rounded-full ${ok ? "bg-moss" : "bg-gold"}`} />{ok ? "Syncing" : d.last_sync ? "Stale" : "Never synced"}</span></td>
                      <td className="px-4 py-3 text-ink">{d.label ?? d.device_type} <span className="text-muted">({d.provider})</span></td>
                      <td className="px-4 py-3 font-mono text-xs text-muted">{d.user_id.slice(0, 8)}</td>
                      <td className="px-4 py-3 text-ink">{fmtTime(d.last_sync)}</td>
                      <td className="num px-4 py-3 text-right text-ink">{deviceCounts[i].toLocaleString("en-IN")}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section aria-labelledby="flagged-h" className="mt-12 mb-6">
        <h2 id="flagged-h" className="text-2xl text-sage">Flagged AI replies</h2>
        <p className="mt-2 text-sm text-ink">AI output the rules engine changed or blocked before the user saw it, newest first. Users are shown by the first part of their ID only.</p>
        {flagged.length === 0 ? (
          <p className="mt-4 rounded-2xl bg-neutral/60 px-4 py-3 text-sm text-ink">Nothing flagged yet.</p>
        ) : (
          <ul className="mt-4 grid gap-3">
            {flagged.map((f) => (
              <li key={f.id} className="rounded-[var(--radius-panel)] bg-[#FFFCF6] p-4 ring-1 ring-line/70">
                <p className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">
                  <span>{fmtTime(f.created_at)}</span><span className="capitalize">{f.kind}</span><span>{f.model}</span><span className="font-mono">user {f.user_id.slice(0, 8)}</span>
                </p>
                <p className="mt-2 text-sm text-ink">{excerpt(f.kind, f.output)}</p>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {f.blocked_by_rules.map((b, i) => <li key={i} className="rounded-full bg-alert-bg px-2.5 py-0.5 text-xs text-alert">{blockedLabel(b)}</li>)}
                </ul>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

export default function AdminPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <Suspense fallback={<Loading label="Loading the admin console" />}>
      <Console query={searchParams} />
    </Suspense>
  );
}
