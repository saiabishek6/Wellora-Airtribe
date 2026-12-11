"use client";
import { useNow } from "@/lib/use-now";
import { useEffect, useRef, useState } from "react";
import { useAppData } from "@/components/app/AppData";
import { CoachChart } from "@/components/app/CoachChart";
import { Loading, PageHeader } from "@/components/app/ui";
import { IconSend } from "@/components/icons";
import { Button } from "@/components/ui/Button";
import type { CoachChart as ChartId } from "@/lib/coach-charts";
import { supabaseBrowser } from "@/lib/supabase/client";

type Msg = { role: "user" | "coach"; text: string; chart?: ChartId; next?: string; source?: "claude" | "rules" | "error"; error?: string };
type Insight = { title: string; points: { text: string; chart: ChartId; tone: "went_well" | "watch" | "try" }[]; created_at?: string };

const TONE: Record<Insight["points"][number]["tone"], string> = { went_well: "Went well", watch: "To watch", try: "To try" };
const STARTERS = ["What should I eat for dinner tonight?", "How was my sleep this week?", "Why does my sugar rise after lunch?", "How can I get more protein as a vegetarian?"];

function AiOff() {
  return (
    <p className="rounded-xl bg-neutral px-4 py-3 text-sm text-ink">
      <strong className="font-medium">AI not connected.</strong> The coach needs <code>ANTHROPIC_API_KEY</code> on the server. Safety answers still work: questions about emergencies or medicines are answered by Wellora&apos;s rules.
    </p>
  );
}

function WeeklyInsight({ ai }: { ai: boolean | null }) {
  const [insight, setInsight] = useState<Insight | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const now = useNow();
  useEffect(() => {
    void (async () => {
      const { data } = await supabaseBrowser().from("ai_outputs").select("output, created_at").eq("kind", "insight").order("created_at", { ascending: false }).limit(1);
      if (data?.[0]) setInsight({ ...(data[0].output as Insight), created_at: data[0].created_at as string });
    })();
  }, []);
  async function write() {
    setBusy(true); setErr(null);
    const res = await fetch("/api/ai/insight", { method: "POST" });
    const j = await res.json().catch(() => ({}));
    if (res.ok) setInsight(j); else setErr(j.message ?? "The insight could not be written.");
    setBusy(false);
  }
  const stale = !insight?.created_at || (now !== null && now - new Date(insight.created_at).getTime() > 6 * 864e5);
  return (
    <section aria-labelledby="week-h" className="rounded-[var(--radius-panel)] bg-neutral p-5 lg:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="week-h" className="font-sans text-sm font-medium text-ink">Your week</h2>
          {insight && <p className="mt-1 font-serif text-xl text-sage">{insight.title}</p>}
          {insight?.created_at && <p className="mt-0.5 text-xs text-muted">Written {new Date(insight.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short" })} by Claude from your data</p>}
        </div>
        {ai !== false && (stale || !insight) && (
          <Button onClick={write} disabled={busy} variant={insight ? "secondary" : "primary"} className={insight ? "bg-[#FFFCF6]" : ""}>{busy ? "Reading your week" : insight ? "Write a fresh one" : "Write my weekly insight"}</Button>
        )}
      </div>
      {ai === false && !insight && <p className="mt-2 text-sm text-muted">Weekly insights are written by Claude once the AI is connected.</p>}
      {err && <p role="alert" className="mt-3 text-sm text-alert">{err}</p>}
      {insight && (
        <ol className="mt-4 grid gap-4 lg:grid-cols-3">
          {insight.points.map((p, i) => (
            <li key={i} className="min-w-0">
              <p className="text-xs font-medium text-gold-ink">{TONE[p.tone]}</p>
              <p className="mt-1 text-sm text-ink">{p.text}</p>
              <CoachChart id={p.chart} />
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

export default function Coach() {
  const { me } = useAppData();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [ai, setAi] = useState<boolean | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/ai/status").then((r) => r.json()).then((j) => setAi(Boolean(j.connected))).catch(() => setAi(false));
    void (async () => {
        const { data } = await supabaseBrowser().from("ai_outputs").select("input_snapshot, output, created_at").eq("kind", "chat").order("created_at", { ascending: false }).limit(4);
        const past = ((data ?? []) as { input_snapshot: unknown; output: unknown }[]).reverse().flatMap((row) => {
          const q = (row.input_snapshot as { message?: string }).message ?? "";
          const o = (row.output as { shown?: { reply: string; chart: ChartId; next_step: string } }).shown;
          return o ? [{ role: "user" as const, text: q }, { role: "coach" as const, text: o.reply, chart: o.chart, next: o.next_step, source: "claude" as const }] : [];
        });
        setMsgs((m) => (m.length ? m : past));
    })();
  }, []);
  useEffect(() => { endRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }); }, [msgs.length, busy]);

  if (!me) return <Loading label="Loading" />;

  async function ask(q: string) {
    const question = q.trim();
    if (!question || busy) return;
    setText("");
    const history = msgs.slice(-8).map((m) => ({ role: m.role, text: m.text }));
    setMsgs((m) => [...m, { role: "user", text: question }]);
    setBusy(true);
    const res = await fetch("/api/coach", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ message: question, history }) });
    const j = await res.json().catch(() => ({}));
    setBusy(false);
    if (res.ok) setMsgs((m) => [...m, { role: "coach", text: j.reply, chart: j.chart, next: j.next_step, source: j.source }]);
    else setMsgs((m) => [...m, { role: "coach", text: "", source: "error", error: j.error === "ai_not_connected" ? "ai_not_connected" : j.message ?? "The coach could not answer just now. Try again." }]);
  }

  return (
    <>
      <PageHeader title="Coach" kicker="Answers from your own numbers" back="/app/today" />
      <div className="grid gap-5 [&>*]:min-w-0 lg:grid-cols-12 lg:gap-6">
        <div className="lg:col-span-12"><WeeklyInsight ai={ai} /></div>

        <section aria-labelledby="chat-h" className="flex flex-col rounded-[var(--radius-panel)] bg-[#FFFCF6] p-5 ring-1 ring-line/70 lg:col-span-8 lg:p-6">
          <h2 id="chat-h" className="font-sans text-sm font-medium text-ink">Ask the coach</h2>
          <p className="mt-0.5 text-xs text-muted">Not a doctor. For medicines or a diagnosis, ask your doctor.</p>
          <div className="mt-4 grid gap-4" aria-live="polite" aria-busy={busy}>
            {msgs.length === 0 && ai === false && <AiOff />}
            {msgs.map((m, i) =>
              m.role === "user" ? (
                <p key={i} className="ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-sage px-4 py-3 text-sm text-cream">{m.text}</p>
              ) : m.source === "error" ? (
                <div key={i} className="max-w-[92%]">{m.error === "ai_not_connected" ? <AiOff /> : <p className="rounded-xl bg-warn-bg px-4 py-3 text-sm text-ink">{m.error}</p>}</div>
              ) : (
                <div key={i} className="max-w-[92%]">
                  <div className={`rounded-2xl rounded-bl-md px-4 py-3 text-sm text-ink ${m.source === "rules" ? "bg-alert-bg" : "bg-neutral"}`}>
                    {m.text.split(/\n{2,}/).map((para, j) => <p key={j} className={j ? "mt-2" : ""}>{para}</p>)}
                    {m.next && <p className="mt-3 border-t border-line pt-2"><span className="font-medium text-sage">Today:</span> {m.next}</p>}
                  </div>
                  <p className="mt-1 text-[11px] text-muted">{m.source === "rules" ? "Safety answer from Wellora's rules, not AI" : "Claude, from your last 7 days"}</p>
                  {m.chart && <CoachChart id={m.chart} />}
                </div>
              ),
            )}
            {busy && <p className="text-sm text-muted" role="status">Looking at your numbers…</p>}
            <div ref={endRef} />
          </div>
          <form className="mt-5 flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); ask(text); }}>
            <label className="min-w-0 flex-1">
              <span className="sr-only">Your question</span>
              <textarea
                value={text} onChange={(e) => setText(e.target.value)} rows={2} maxLength={1000} placeholder="Ask about your food, sleep, steps or readings"
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); ask(text); } }}
                className="block w-full resize-none rounded-2xl border border-line bg-white px-4 py-3 text-base text-ink placeholder:text-muted"
              />
            </label>
            <Button type="submit" disabled={busy || !text.trim()} aria-label="Send" className="size-12 shrink-0 px-0"><IconSend size={20} /></Button>
          </form>
        </section>

        <aside className="lg:col-span-4" aria-labelledby="try-h">
          <h2 id="try-h" className="font-sans text-sm font-medium text-ink">Try asking</h2>
          <ul className="mt-3 grid gap-2">
            {STARTERS.map((s) => (
              <li key={s}>
                <button onClick={() => ask(s)} disabled={busy} className="w-full rounded-2xl bg-[#FFFCF6] px-4 py-3 text-left text-sm text-ink ring-1 ring-line/70 hover:ring-moss">{s}</button>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs text-muted">
            The coach sees a summary of your last 7 days: steps, sleep, meals, water and readings. It never sees your name or email, and its suggestions are checked against your allergy list.
          </p>
        </aside>
      </div>
    </>
  );
}
