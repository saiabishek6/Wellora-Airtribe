"use client";
import Link from "next/link";
import { useState } from "react";
import { useAppData } from "@/components/app/AppData";
import { Empty, Loading, PageHeader, Panel, fmt } from "@/components/app/ui";
import { C, GoalBars, Glasses, Legend, MacroPlate, ProteinBlocks } from "@/components/charts";
import { IconCamera, IconPlus } from "@/components/icons";
import { Button } from "@/components/ui/Button";
import { supabaseBrowser } from "@/lib/supabase/client";
import { findAllergens, mealFlags } from "@/lib/rules";
import { localHHMM } from "@/lib/time";

const SLOT_ORDER = ["breakfast", "lunch", "snack", "dinner"];

export default function Nourish() {
  const { me, days, loading, refresh } = useAppData();
  const [busy, setBusy] = useState(false);
  if (loading || !me || !days) return <Loading />;
  const t = days.today;
  const week = days.perDay.slice(-7);
  const bySlot = SLOT_ORDER.map((s) => ({
    label: s[0].toUpperCase() + s.slice(1),
    g: Math.round(t.meals.filter((m) => (m.slot ?? "snack") === s).reduce((a, m) => a + Number(m.protein_g ?? 0), 0)),
  })).filter((x) => x.g > 0);

  async function water(delta: 1 | -1) {
    setBusy(true);
    const sb = supabaseBrowser();
    if (delta > 0) await sb.from("water_logs").insert({ amount_ml: 250 });
    else {
      const { data } = await sb.from("water_logs").select("id").gte("taken_at", t.date.toISOString()).order("taken_at", { ascending: false }).limit(1);
      if (data?.[0]) await sb.from("water_logs").delete().eq("id", data[0].id);
    }
    await refresh();
    setBusy(false);
  }

  return (
    <>
      <PageHeader title="Nourish" kicker="Water and food" back="/app/today" action={
        <Link href="/app/log?tab=meal" className="inline-flex min-h-11 items-center gap-2 rounded-full bg-sage px-5 text-sm font-medium text-cream hover:bg-sage-deep">
          <IconCamera size={18} /> Log a meal
        </Link>
      } />
      <div className="grid gap-5 [&>*]:min-w-0 lg:grid-cols-12 lg:gap-6">
        <Panel title="Water" value={t.glasses} unit={`of ${me.goals.water_glasses} glasses`} note={`${fmt(t.waterMl / 1000, 2)} litres today`} className="lg:col-span-6">
          <Glasses filled={t.glasses} total={me.goals.water_glasses} />
          <div className="mt-4 flex gap-2">
            <Button onClick={() => water(1)} disabled={busy} className="bg-moss-deep hover:bg-[#42613A]"><IconPlus size={18} /> Add a glass</Button>
            <Button variant="secondary" onClick={() => water(-1)} disabled={busy || t.glasses === 0}>Remove one</Button>
          </div>
        </Panel>
        <Panel title="Protein by meal" value={fmt(t.protein)} unit={`of ${me.goals.protein_g} g`} note="Each block is one meal; the gold line is your goal" className="lg:col-span-6">
          {bySlot.length ? <ProteinBlocks meals={bySlot} goal={me.goals.protein_g} /> : <p className="text-sm text-muted">No meals logged today.</p>}
        </Panel>

        <section className="lg:col-span-8" aria-labelledby="meals-h">
          <h2 id="meals-h" className="mb-3 font-sans text-sm font-medium text-muted">Today&apos;s meals</h2>
          {t.meals.length ? (
            <ul className="space-y-3">
              {[...t.meals].reverse().map((m) => {
                const allergens = findAllergens(`${m.title ?? ""} ${JSON.stringify(m.items ?? [])}`, me.allergies);
                const flags = mealFlags(m, me.conditions);
                return (
                  <li key={m.id} className="flex items-center gap-4 rounded-[var(--radius-tile)] bg-[#FFFCF6] p-4 ring-1 ring-line/70">
                    <MacroPlate carbs={Number(m.carbs_g ?? 0)} protein={Number(m.protein_g ?? 0)} fat={Number(m.fat_g ?? 0)} size={64} />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-muted">{m.slot ? m.slot[0].toUpperCase() + m.slot.slice(1) : "Meal"} · {localHHMM(days.tz, m.taken_at)}{m.source === "sample" ? " · sample" : m.source === "photo_ai" ? " · from photo" : ""}</p>
                      <p className="truncate font-medium text-ink">{m.title ?? "Meal"}</p>
                      <p className="num text-sm text-muted">{fmt(Number(m.kcal))} kcal · {fmt(Number(m.protein_g))} g protein · {fmt(Number(m.carbs_g))} g carbs{m.gi_band ? ` · ${m.gi_band} GI` : ""}</p>
                      {allergens.length > 0 && <p className="mt-1 text-sm font-medium text-alert">Contains {allergens.join(", ")}: on your allergy list</p>}
                      {flags.map((f) => <p key={f.metric} className="mt-1 text-xs text-gold-ink">{f.message}</p>)}
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <Empty title="Nothing logged yet today" action={<Link href="/app/log?tab=meal" className="text-sm font-medium text-sage underline underline-offset-4">Snap your first meal</Link>}>
              Take a photo and Wellora estimates calories and protein for you to confirm.
            </Empty>
          )}
          <div className="mt-3"><Legend items={[{ color: C.sage, label: "Carbs" }, { color: C.gold, label: "Protein" }, { color: C.moss, label: "Fat" }]} /></div>
        </section>

        <div className="space-y-5 lg:col-span-4 lg:space-y-6">
          <Panel title="Protein this week" note={`Goal ${me.goals.protein_g} g a day`}>
            <GoalBars values={week.map((d) => Math.round(d.protein))} labels={week.map((d) => d.label)} goal={me.goals.protein_g} unit="grams of protein" onColor={C.gold} offColor="#E8CD92" />
          </Panel>
          <Panel title="Water this week" note={`Goal ${me.goals.water_glasses} glasses`}>
            <GoalBars values={week.map((d) => d.glasses)} labels={week.map((d) => d.label)} goal={me.goals.water_glasses} unit="glasses of water" onColor={C.moss} offColor={C.pale} />
          </Panel>
        </div>
      </div>
    </>
  );
}
