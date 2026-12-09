"use client";
import { useCallback, useEffect, useState } from "react";
import { useAppData } from "@/components/app/AppData";
import { Loading, PageHeader, Panel } from "@/components/app/ui";
import { C, TimeTicks } from "@/components/charts";
import { IconBell, IconCheck, IconPlus } from "@/components/icons";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Field";
import { slotsFor, type ReminderRow } from "@/lib/reminders";
import { supabaseBrowser } from "@/lib/supabase/client";

const KIND_LABEL: Record<ReminderRow["kind"], string> = { water: "Water", meal: "Meals", walk: "Walk", medicine: "Medicine", sleep: "Wind down" };
const KIND_COLOR: Record<ReminderRow["kind"], string> = { water: C.moss, meal: C.gold, walk: C.sage, medicine: C.alert, sleep: C.muted };

function b64ToBytes(b64: string) {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

type PushState = "checking" | "unsupported" | "no_keys" | "denied" | "off" | "on";

function PushCard() {
  const [state, setState] = useState<PushState>("checking");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const vapid = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

  const check = useCallback(async () => {
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return setState("unsupported");
    if (!vapid) return setState("no_keys");
    if (Notification.permission === "denied") return setState("denied");
    const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
    const sub = await reg.pushManager.getSubscription();
    setState(sub ? "on" : "off");
  }, [vapid]);
  useEffect(() => { void (async () => { await check().catch(() => setState("unsupported")); })(); }, [check]);

  async function turnOn() {
    setBusy(true); setMsg(null);
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") { setState(perm === "denied" ? "denied" : "off"); return; }
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(vapid!) });
      const res = await fetch("/api/push/subscribe", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(sub.toJSON()) });
      if (!res.ok) throw new Error("This device could not be saved. Try again.");
      setState("on");
      setMsg("Reminders are on for this device.");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Could not turn on reminders.");
    } finally { setBusy(false); }
  }
  async function turnOff() {
    setBusy(true); setMsg(null);
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (sub) {
      await fetch("/api/push/subscribe", { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint }) });
      await sub.unsubscribe();
    }
    setState("off"); setBusy(false); setMsg("Reminders are off for this device.");
  }
  async function test() {
    setBusy(true); setMsg(null);
    const res = await fetch("/api/push/test", { method: "POST" });
    const j = await res.json().catch(() => ({}));
    setMsg(res.ok ? (j.sent ? "Test sent. It should appear in a few seconds." : "No device received it. Turn reminders off and on again.") : j.message ?? "Test failed.");
    setBusy(false);
  }

  const text: Record<PushState, string> = {
    checking: "Checking this device",
    unsupported: "This browser can't show reminders. On iPhone, add Wellora to your Home Screen first (Share, then Add to Home Screen), then open it from there.",
    no_keys: "Push is not set up on the server yet. Add the VAPID keys to .env.local (see .env.example).",
    denied: "Notifications are blocked for this site. Allow them in your browser's site settings, then come back.",
    off: "Wellora can remind you on this device, even when the app is closed.",
    on: "On for this device. Reminders are checked every 15 minutes and skipped when you've already done the thing.",
  };
  return (
    <Panel title="Reminders on this device" tone="neutral" className="lg:col-span-12">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="flex max-w-xl items-start gap-3 text-sm text-ink">
          <span className={`mt-0.5 grid size-8 shrink-0 place-items-center rounded-full ${state === "on" ? "bg-sage text-cream" : "bg-[#FFFCF6] text-sage"}`} aria-hidden>
            {state === "on" ? <IconCheck size={16} /> : <IconBell size={16} />}
          </span>
          <span><span className="font-medium">{state === "on" ? "On." : state === "off" ? "Off." : ""}</span> {text[state]}</span>
        </p>
        <div className="flex flex-wrap gap-2">
          {state === "off" && <Button onClick={turnOn} disabled={busy}><IconBell size={18} /> Turn on reminders</Button>}
          {state === "on" && (
            <>
              <Button variant="secondary" onClick={test} disabled={busy} className="bg-[#FFFCF6]">Send a test</Button>
              <Button variant="quiet" onClick={turnOff} disabled={busy}>Turn off</Button>
            </>
          )}
        </div>
      </div>
      {msg && <p role="status" className="mt-3 text-sm text-sage">{msg}</p>}
    </Panel>
  );
}

function ReminderEditor({ r, onSaved }: { r: ReminderRow; onSaved: () => void }) {
  const interval = !r.schedule.times?.length && r.schedule.every_min;
  const [enabled, setEnabled] = useState(r.enabled);
  const [times, setTimes] = useState<string[]>(r.schedule.times ?? []);
  const [every, setEvery] = useState(String(r.schedule.every_min ?? 90));
  const [from, setFrom] = useState(r.schedule.from ?? "08:00");
  const [to, setTo] = useState(r.schedule.to ?? "21:00");
  const [saved, setSaved] = useState(false);
  const schedule = interval ? { every_min: Number(every), from, to } : { times: Array.from(new Set(times.filter(Boolean))).sort() };
  const preview = slotsFor({ ...r, schedule });
  const name = r.label ?? KIND_LABEL[r.kind];

  async function save(next?: Partial<{ enabled: boolean }>) {
    const sb = supabaseBrowser();
    await sb.from("reminders").update({ enabled: next?.enabled ?? enabled, schedule }).eq("id", r.id);
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
    onSaved();
  }
  async function remove() {
    await supabaseBrowser().from("reminders").delete().eq("id", r.id);
    onSaved();
  }

  return (
    <section className="rounded-[var(--radius-panel)] bg-[#FFFCF6] p-5 ring-1 ring-line/70 lg:p-6" aria-labelledby={`rem-${r.id}`}>
      <div className="flex items-center justify-between gap-3">
        <h2 id={`rem-${r.id}`} className="flex items-center gap-2 font-sans text-base font-medium text-ink">
          <span aria-hidden className="size-2.5 rounded-full" style={{ background: KIND_COLOR[r.kind] }} />
          {name}
        </h2>
        <button
          role="switch" aria-checked={enabled} aria-label={`${name} reminders`}
          onClick={() => { setEnabled(!enabled); save({ enabled: !enabled }); }}
          className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full transition-colors ${enabled ? "bg-sage" : "bg-[#B9AF9C]"}`}
        >
          <span className={`inline-block size-6 rounded-full bg-cream shadow transition-transform ${enabled ? "translate-x-7" : "translate-x-1"}`} />
          <span className="sr-only">{enabled ? "On" : "Off"}</span>
        </button>
      </div>
      <p className="mt-1 text-xs text-muted">
        {enabled ? `${preview.length} ${preview.length === 1 ? "time" : "times"} a day` : "Off"}
        {r.kind === "medicine" ? " · fixed wording, never changed by AI" : ""}
      </p>
      <div className={`mt-3 ${enabled ? "" : "opacity-50"}`}>
        <TimeTicks times={preview} color={KIND_COLOR[r.kind]} label={`${name}: ${preview.join(", ") || "no times"}`} />
      </div>

      <div className="mt-4 grid gap-3">
        {interval ? (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <div className="col-span-2 sm:col-span-1">
              <Select label="Every" value={every} onChange={(e) => setEvery(e.target.value)}>
                {[60, 90, 120, 180].map((m) => <option key={m} value={m}>{m / 60} {m === 60 ? "hour" : "hours"}</option>)}
              </Select>
            </div>
            <label className="block text-sm font-medium text-ink">From
              <input type="time" value={from} onChange={(e) => setFrom(e.target.value)} className="mt-1.5 block h-12 w-full rounded-xl border border-line bg-white px-3 text-base" />
            </label>
            <label className="block text-sm font-medium text-ink">Until
              <input type="time" value={to} onChange={(e) => setTo(e.target.value)} className="mt-1.5 block h-12 w-full rounded-xl border border-line bg-white px-3 text-base" />
            </label>
          </div>
        ) : (
          <fieldset>
            <legend className="text-sm font-medium text-ink">Times</legend>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {times.map((t, i) => (
                <span key={i} className="inline-flex items-center rounded-xl border border-line bg-white pl-3">
                  <input type="time" aria-label={`${name} time ${i + 1}`} value={t} onChange={(e) => setTimes(times.map((x, j) => (j === i ? e.target.value : x)))} className="h-11 bg-transparent text-base" />
                  <button type="button" onClick={() => setTimes(times.filter((_, j) => j !== i))} aria-label={`Remove ${t}`} className="grid size-11 place-items-center text-muted hover:text-alert">×</button>
                </span>
              ))}
              <button type="button" onClick={() => setTimes([...times, "12:00"])} className="inline-flex h-11 items-center gap-1 rounded-xl border border-dashed border-[#B9AF9C] px-3 text-sm text-sage hover:border-moss">
                <IconPlus size={16} /> Add time
              </button>
            </div>
          </fieldset>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="secondary" onClick={() => save()}>Save times</Button>
          <Button variant="quiet" onClick={remove}>Delete</Button>
          {saved && <span role="status" className="flex items-center gap-1 text-sm text-sage"><IconCheck size={16} /> Saved</span>}
        </div>
      </div>
    </section>
  );
}

export default function RemindersPage() {
  const { me } = useAppData();
  const [rows, setRows] = useState<ReminderRow[] | null>(null);
  const [kind, setKind] = useState<ReminderRow["kind"]>("water");

  const load = useCallback(async () => {
    const { data } = await supabaseBrowser().from("reminders").select("id, kind, label, schedule, enabled, last_sent").order("created_at");
    setRows((data ?? []) as ReminderRow[]);
  }, []);
  useEffect(() => { void (async () => { await load(); })(); }, [load]);

  if (!me || !rows) return <Loading label="Loading reminders" />;

  async function add() {
    await supabaseBrowser().from("reminders").insert({ kind, label: KIND_LABEL[kind], schedule: { times: ["12:00"] }, enabled: true });
    load();
  }

  return (
    <>
      <PageHeader title="Reminders" kicker="Gentle nudges, only when they help" back="/app/today" />
      <div className="grid gap-5 [&>*]:min-w-0 lg:grid-cols-12 lg:gap-6">
        <PushCard />
        <div className="grid gap-5 lg:col-span-12 lg:grid-cols-2 lg:gap-6">
          {rows.map((r) => <ReminderEditor key={r.id} r={r} onSaved={load} />)}
          <section className="rounded-[var(--radius-panel)] border-2 border-dashed border-[#C9BFAD] p-5 lg:p-6">
            <h2 className="font-sans text-base font-medium text-ink">Add a reminder</h2>
            <div className="mt-3 flex flex-wrap items-end gap-3">
              <div className="min-w-40 flex-1">
                <Select label="Type" value={kind} onChange={(e) => setKind(e.target.value as ReminderRow["kind"])}>
                  {Object.entries(KIND_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                </Select>
              </div>
              <Button onClick={add}><IconPlus size={18} /> Add</Button>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
