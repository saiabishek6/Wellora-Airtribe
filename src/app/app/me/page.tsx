"use client";
import { useNow } from "@/lib/use-now";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useAppData } from "@/components/app/AppData";
import { Loading, PageHeader, Panel, fmt, hm } from "@/components/app/ui";
import { BmiGauge, C, MiniRing } from "@/components/charts";
import { IconBell, IconChevron, IconWatch } from "@/components/icons";
import { Button } from "@/components/ui/Button";
import { Field, Select } from "@/components/ui/Field";
import { bmi } from "@/lib/queries";
import { CONDITIONS } from "@/lib/rules";
import { supabaseBrowser } from "@/lib/supabase/client";

type Device = { id: string; provider: string; device_type: string; label: string | null; connected_at: string; last_sync: string | null };
const TYPE_LABEL: Record<string, string> = { watch: "Watch", cgm: "Glucose sensor (CGM)", bp_cuff: "BP cuff", phone: "Phone", scale: "Scale" };

function Devices() {
  const { refresh } = useAppData();
  const [devices, setDevices] = useState<Device[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [form, setForm] = useState({ device_type: "watch", provider: "healthkit", label: "" });
  const [issued, setIssued] = useState<{ key: string; label: string } | null>(null);
  const load = useCallback(async () => {
    const { data } = await supabaseBrowser().from("devices").select("id, provider, device_type, label, connected_at, last_sync").order("connected_at");
    setDevices((data ?? []) as Device[]);
  }, []);
  useEffect(() => { void (async () => { await load(); })(); }, [load]);

  async function sample() {
    setBusy(true); setMsg(null);
    const res = await fetch("/api/devices/sample", { method: "POST" });
    const j = await res.json().catch(() => ({}));
    setMsg(res.ok ? "Sample watch, glucose sensor, cuff and scale connected with 14 days of readings." : j.message ?? "Sample devices are already connected.");
    await Promise.all([load(), refresh()]);
    setBusy(false);
  }
  async function issue(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    const res = await fetch("/api/devices", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(form) });
    const j = await res.json().catch(() => ({}));
    if (res.ok) { setIssued({ key: j.key, label: form.label }); setForm({ ...form, label: "" }); await load(); }
    else setMsg("Give the device a name of at least 2 letters.");
    setBusy(false);
  }
  async function remove(d: Device) {
    await supabaseBrowser().from("devices").delete().eq("id", d.id);
    await load();
  }

  return (
    <Panel title="Devices" note="Readings arrive through one endpoint, POST /api/readings, with a device key." className="lg:col-span-7">
      {devices === null ? <p className="text-sm text-muted">Loading devices</p> : (
        <ul className="divide-y divide-line/70 rounded-2xl bg-white ring-1 ring-line/70">
          {devices.length === 0 && <li className="px-4 py-3 text-sm text-muted">No devices yet.</li>}
          {devices.map((d) => (
            <li key={d.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <span className="flex min-w-0 items-center gap-3">
                <IconWatch size={20} className="shrink-0 text-sage" />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-ink">{d.label ?? TYPE_LABEL[d.device_type]}</span>
                  <span className="block text-xs text-muted">{TYPE_LABEL[d.device_type]} · {d.provider} · {d.last_sync ? `synced ${new Date(d.last_sync).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}` : "not synced yet"}</span>
                </span>
              </span>
              <Button variant="quiet" onClick={() => remove(d)} aria-label={`Disconnect ${d.label ?? TYPE_LABEL[d.device_type]}`}>Disconnect</Button>
            </li>
          ))}
        </ul>
      )}
      {devices && !devices.some((d) => d.provider === "sample") && (
        <Button variant="secondary" onClick={sample} disabled={busy} className="mt-4">Connect sample devices</Button>
      )}

      <form onSubmit={issue} className="mt-5 grid gap-3 border-t border-line pt-5">
        <p className="text-sm font-medium text-ink">Connect a device or bridge app</p>
        <div className="grid gap-3 sm:grid-cols-3">
          <Select label="Type" value={form.device_type} onChange={(e) => setForm({ ...form, device_type: e.target.value })}>
            {Object.entries(TYPE_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </Select>
          <Select label="Comes through" value={form.provider} onChange={(e) => setForm({ ...form, provider: e.target.value })}>
            <option value="healthkit">Apple Health</option><option value="health_connect">Health Connect</option>
            <option value="dexcom">Dexcom</option><option value="libre">FreeStyle Libre</option><option value="bridge">Other bridge</option>
          </Select>
          <Field label="Name" placeholder="e.g. My Fitbit" value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} required minLength={2} maxLength={60} />
        </div>
        <div><Button type="submit" disabled={busy}>Create device key</Button></div>
      </form>
      {issued && (
        <div role="status" className="mt-4 rounded-2xl bg-mist p-4 text-sm text-ink">
          <p className="font-medium">Key for {issued.label}. Copy it now: it is shown once and stored only as a hash.</p>
          <code className="mt-2 block overflow-x-auto rounded-lg bg-white px-3 py-2 text-xs">{issued.key}</code>
          <div className="mt-2 flex gap-2">
            <Button variant="secondary" className="min-h-10 bg-white" onClick={() => navigator.clipboard.writeText(issued.key)}>Copy key</Button>
            <Button variant="quiet" onClick={() => setIssued(null)}>Done</Button>
          </div>
          <p className="mt-2 text-xs text-muted">Send readings with <code>Authorization: Bearer &lt;key&gt;</code> to <code>/api/readings</code>. The README shows the format.</p>
        </div>
      )}
      {msg && <p role="status" className="mt-3 text-sm text-sage">{msg}</p>}
    </Panel>
  );
}

function DangerZone() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function exportData() {
    const sb = supabaseBrowser();
    const tables = ["profiles", "conditions", "allergies", "medicines", "goals", "devices", "meals", "water_logs", "exercise_logs", "reminders", "ai_outputs"] as const;
    const out: Record<string, unknown> = { exported_at: new Date().toISOString() };
    for (const t of tables) {
      const { data } = await sb.from(t).select(t === "devices" ? "id, provider, device_type, label, connected_at, last_sync" : "*");
      out[t] = data ?? [];
    }
    const readings: unknown[] = [];
    for (let from = 0; ; from += 1000) {
      const { data } = await sb.from("readings").select("type, value, unit, taken_at, duration_min, source, meta").order("taken_at").range(from, from + 999);
      if (!data?.length) break;
      readings.push(...data);
      if (data.length < 1000) break;
    }
    out.readings = readings;
    const url = URL.createObjectURL(new Blob([JSON.stringify(out, null, 2)], { type: "application/json" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: `wellora-export-${new Date().toISOString().slice(0, 10)}.json` });
    a.click();
    URL.revokeObjectURL(url);
  }
  async function signOut() {
    await supabaseBrowser().auth.signOut();
    router.replace("/login");
  }
  async function del() {
    setBusy(true); setErr(null);
    const res = await fetch("/api/account", { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ confirm: typed }) });
    if (res.ok) { await supabaseBrowser().auth.signOut(); router.replace("/"); return; }
    const j = await res.json().catch(() => ({}));
    setErr(j.message ?? "The account was not deleted.");
    setBusy(false);
  }

  return (
    <Panel title="Your data" note="It's yours. Take it with you or remove it.">
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={exportData}>Download my data</Button>
        <Button variant="secondary" onClick={signOut}>Sign out</Button>
      </div>
      <div className="mt-5 border-t border-line pt-4">
        {!open ? (
          <Button variant="quiet" className="text-alert" onClick={() => setOpen(true)}>Delete my account</Button>
        ) : (
          <form onSubmit={(e) => { e.preventDefault(); del(); }} className="grid gap-3">
            <p className="text-sm text-ink">This permanently deletes your profile, readings, meals, photos and reminders. It cannot be undone.</p>
            <Field label='Type DELETE to confirm' value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
            {err && <p role="alert" className="text-sm text-alert">{err}</p>}
            <div className="flex gap-2">
              <Button type="submit" disabled={typed !== "DELETE" || busy} className="bg-alert hover:bg-[#7E3222]">Delete everything</Button>
              <Button type="button" variant="quiet" onClick={() => { setOpen(false); setTyped(""); }}>Keep my account</Button>
            </div>
          </form>
        )}
      </div>
    </Panel>
  );
}

function AdminLink() {
  const [admin, setAdmin] = useState(false);
  useEffect(() => {
    void (async () => {
      const j = await fetch("/api/admin/check").then((r) => r.json()).catch(() => ({ admin: false }));
      setAdmin(Boolean(j.admin));
    })();
  }, []);
  if (!admin) return null;
  return (
    <Link href="/app/admin" className="flex items-center justify-between gap-3 rounded-[var(--radius-panel)] bg-neutral p-5 hover:bg-mist lg:p-6">
      <span>
        <span className="block font-serif text-xl text-sage">Admin console</span>
        <span className="mt-1 block text-sm text-ink">Condition rules, device sync and flagged AI replies</span>
      </span>
      <IconChevron size={20} className="shrink-0 text-sage" />
    </Link>
  );
}

export default function Me() {
  const { me, days } = useAppData();
  const now = useNow();
  if (!me || !days) return <Loading label="Loading" />;
  const p = me.profile;
  const b = bmi(p.height_cm, days.latest.weight?.v ?? p.weight_kg);
  const age = p.dob && now ? Math.floor((now - new Date(p.dob).getTime()) / (365.25 * 864e5)) : null;
  const goals = [
    { label: "Steps", v: Math.round(days.today.steps), goal: me.goals.steps, unit: "", color: C.sage },
    { label: "Protein", v: Math.round(days.today.protein), goal: me.goals.protein_g, unit: "g", color: C.gold },
    { label: "Water", v: days.today.glasses, goal: me.goals.water_glasses, unit: "glasses", color: C.moss },
    { label: "Sleep", v: days.lastNight?.asleepMin ?? 0, goal: me.goals.sleep_min, unit: "", color: C.muted },
  ];

  return (
    <>
      <PageHeader title={p.name ?? "Me"} kicker={[age && `${age} years`, p.sex, p.diet_type].filter(Boolean).join(" · ")} back="/app/today" />
      <div className="grid gap-5 [&>*]:min-w-0 lg:grid-cols-12 lg:gap-6">
        <Panel title="Body" value={fmt(days.latest.weight?.v ?? p.weight_kg, 1)} unit={`kg · ${fmt(p.height_cm)} cm`} note="BMI uses Asian cut-offs" className="lg:col-span-4">
          {b ? <div className="mx-auto max-w-48"><BmiGauge bmi={b} /></div> : <p className="text-sm text-muted">Add height and weight to see BMI.</p>}
        </Panel>
        <Panel title="Health" className="lg:col-span-4">
          <p className="text-xs text-muted">Conditions</p>
          <ul className="mt-1.5 flex flex-wrap gap-2">
            {me.conditions.length ? me.conditions.map((c) => <li key={c} className="rounded-full bg-mist px-3 py-1 text-sm text-sage">{CONDITIONS.find((x) => x.id === c)?.label ?? c}</li>) : <li className="text-sm text-muted">None added</li>}
          </ul>
          <p className="mt-4 text-xs text-muted">Allergies</p>
          <ul className="mt-1.5 flex flex-wrap gap-2">
            {me.allergies.length ? me.allergies.map((a) => <li key={a} className="rounded-full bg-alert-bg px-3 py-1 text-sm text-alert">{a}</li>) : <li className="text-sm text-muted">None added</li>}
          </ul>
          <p className="mt-4 text-sm text-ink">Wakes {p.wake_time?.slice(0, 5) ?? "—"} · sleeps {p.sleep_time?.slice(0, 5) ?? "—"}</p>
          <Link href="/app/onboarding" className="mt-3 inline-block text-sm text-sage underline underline-offset-4">Edit details</Link>
        </Panel>
        <Panel title="Daily goals" note="Today against each goal" className="lg:col-span-4">
          <ul className="grid grid-cols-2 gap-4">
            {goals.map((g) => (
              <li key={g.label} className="flex items-center gap-3">
                <MiniRing p={g.v / g.goal} color={g.color} size={40} label={`${g.label} ${g.v} of ${g.goal}`} />
                <span className="text-sm">
                  <span className="block text-muted">{g.label}</span>
                  <span className="num font-medium text-ink">{g.label === "Sleep" ? hm(g.goal) : `${fmt(g.goal)} ${g.unit}`}</span>
                </span>
              </li>
            ))}
          </ul>
        </Panel>

        <Devices />
        <div className="grid content-start gap-5 lg:col-span-5">
          <Link href="/app/me/report" className="flex items-center justify-between gap-3 rounded-[var(--radius-panel)] bg-sage p-5 text-cream hover:bg-sage-deep lg:p-6">
            <span>
              <span className="block font-serif text-xl">Doctor report</span>
              <span className="mt-1 block text-sm text-cream/85">Two weeks of readings on one printable page</span>
            </span>
            <IconChevron size={20} className="shrink-0" />
          </Link>
          <AdminLink />
          <Link href="/app/reminders" className="flex items-center justify-between gap-3 rounded-[var(--radius-panel)] bg-[#FFFCF6] p-5 ring-1 ring-line/70 hover:ring-moss lg:p-6">
            <span className="flex items-center gap-3"><IconBell size={20} className="text-sage" /><span className="text-sm font-medium text-ink">Reminders and notifications</span></span>
            <IconChevron size={18} className="text-muted" />
          </Link>
          <DangerZone />
        </div>
      </div>
    </>
  );
}
