"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useAppData } from "@/components/app/AppData";
import { Loading, PageHeader } from "@/components/app/ui";
import { IconCamera, IconDrop, IconHeart, IconLungs, IconMove, IconRest, IconScale, IconVitals, IconWater } from "@/components/icons";
import { MealLog } from "./MealLog";
import { BpLog, BreathingLog, ExerciseLog, GlucoseLog, PulseLog, SleepLog, WaterLog, WeightLog } from "./QuickLogs";

const TABS = [
  { id: "meal", label: "Meal", Icon: IconCamera },
  { id: "water", label: "Water", Icon: IconWater },
  { id: "exercise", label: "Exercise", Icon: IconMove },
  { id: "sleep", label: "Sleep", Icon: IconRest },
  { id: "bp", label: "Blood pressure", Icon: IconVitals },
  { id: "glucose", label: "Blood sugar", Icon: IconDrop },
  { id: "weight", label: "Weight", Icon: IconScale },
  { id: "pulse", label: "Pulse", Icon: IconHeart },
  { id: "breathing", label: "Breathing", Icon: IconLungs },
] as const;
type TabId = (typeof TABS)[number]["id"];

function LogInner() {
  const { me, loading } = useAppData();
  const params = useSearchParams();
  const router = useRouter();
  const initial = (TABS.find((t) => t.id === params.get("tab"))?.id ?? "meal") as TabId;
  const [tab, setTab] = useState<TabId>(initial);
  const [ai, setAi] = useState<boolean | null>(null);
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});

  const [shownInitial, setShownInitial] = useState(initial);
  if (initial !== shownInitial) { setShownInitial(initial); setTab(initial); }
  useEffect(() => {
    fetch("/api/ai/status").then((r) => r.json()).then((j) => setAi(Boolean(j.connected))).catch(() => setAi(false));
  }, []);

  if (loading || !me) return <Loading label="Loading" />;

  const select = (id: TabId, focus = false) => {
    setTab(id);
    router.replace(`/app/log?tab=${id}`, { scroll: false });
    if (focus) refs.current[id]?.focus();
  };
  const onKey = (e: KeyboardEvent) => {
    const i = TABS.findIndex((t) => t.id === tab);
    const next = e.key === "ArrowRight" || e.key === "ArrowDown" ? i + 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? TABS.length - 1 : null;
    if (next === null) return;
    e.preventDefault();
    select(TABS[(next + TABS.length) % TABS.length].id, true);
  };

  return (
    <>
      <PageHeader title="Log" kicker="Add what your devices don't track" back="/app/today" />
      <div role="tablist" aria-label="What to log" onKeyDown={onKey} className="-mx-1 mb-6 grid grid-cols-3 gap-2 px-1 sm:grid-cols-5 lg:grid-cols-9">
        {TABS.map(({ id, label, Icon }) => {
          const on = id === tab;
          return (
            <button
              key={id} ref={(el) => { refs.current[id] = el; }} role="tab" id={`tab-${id}`} aria-selected={on} aria-controls={`panel-${id}`} tabIndex={on ? 0 : -1}
              onClick={() => select(id)}
              className={`flex min-h-[72px] flex-col items-center justify-center gap-1.5 rounded-2xl px-2 text-center text-xs font-medium transition-colors ${on ? "bg-sage text-cream" : "bg-[#FFFCF6] text-ink ring-1 ring-line/70 hover:ring-moss"}`}
            >
              <Icon size={22} />
              <span className="leading-tight">{label}</span>
            </button>
          );
        })}
      </div>
      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {tab === "meal" && <MealLog aiConnected={ai} />}
        {tab === "water" && <WaterLog />}
        {tab === "exercise" && <ExerciseLog />}
        {tab === "sleep" && <SleepLog />}
        {tab === "bp" && <BpLog />}
        {tab === "glucose" && <GlucoseLog />}
        {tab === "weight" && <WeightLog />}
        {tab === "pulse" && <PulseLog />}
        {tab === "breathing" && <BreathingLog />}
      </div>
    </>
  );
}

export default function LogPage() {
  return (
    <Suspense fallback={<Loading label="Loading" />}>
      <LogInner />
    </Suspense>
  );
}
