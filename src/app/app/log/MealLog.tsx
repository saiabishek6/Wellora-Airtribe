"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useAppData } from "@/components/app/AppData";
import { FlagNote, Panel } from "@/components/app/ui";
import { C, Legend, MacroPlate, MiniRing } from "@/components/charts";
import { IconAlert, IconCamera, IconCheck } from "@/components/icons";
import { Button } from "@/components/ui/Button";
import { Field, Select } from "@/components/ui/Field";
import { findAllergens, mealFlags, type Flag } from "@/lib/rules";
import { supabaseBrowser } from "@/lib/supabase/client";

type Slot = "breakfast" | "lunch" | "snack" | "dinner";
type Item = { name: string; portion: string; kcal: number; protein_g: number; carbs_g: number; fat_g: number };
type Draft = { title: string; slot: Slot; kcal: string; protein_g: string; carbs_g: string; fat_g: string; gi_band: "" | "low" | "medium" | "high" };
type AiResult = {
  ai_output_id: string | null; is_food: boolean; confidence: "low" | "medium" | "high"; note: string;
  meal: { title: string; items: Item[]; kcal: number; protein_g: number; carbs_g: number; fat_g: number; gi_band: "low" | "medium" | "high" };
  allergens: string[]; flags: Flag[];
};
type Phase =
  | { k: "idle" }
  | { k: "uploading" }
  | { k: "thinking" }
  | { k: "result"; r: AiResult }
  | { k: "manual"; reason?: "ai_not_connected" | "error" | "not_food"; message?: string }
  | { k: "saved"; title: string };

const slotNow = (): Slot => {
  const h = new Date().getHours();
  return h < 11 ? "breakfast" : h < 15 ? "lunch" : h < 18 ? "snack" : "dinner";
};
const empty = (): Draft => ({ title: "", slot: slotNow(), kcal: "", protein_g: "", carbs_g: "", fat_g: "", gi_band: "" });

/** Downscale on the phone so uploads are quick and well under the 6 MB bucket limit. */
async function shrink(file: File): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 1280 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * scale);
    c.height = Math.round(bmp.height * scale);
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("encode"))), "image/jpeg", 0.85));
  } catch {
    return file;
  }
}

export function MealLog({ aiConnected }: { aiConnected: boolean | null }) {
  const { me, days, refresh } = useAppData();
  const [phase, setPhase] = useState<Phase>({ k: "idle" });
  const [draft, setDraft] = useState<Draft>(empty);
  const [note, setNote] = useState("");
  const [preview, setPreview] = useState<string | null>(null);
  const [path, setPath] = useState<string | null>(null);
  const [ack, setAck] = useState(false);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  useEffect(() => { if (phase.k === "result" || phase.k === "manual" || phase.k === "saved") resultRef.current?.focus(); }, [phase.k]);

  if (!me) return null;
  const allergyHits = findAllergens(`${draft.title} ${phase.k === "result" ? phase.r.meal.items.map((i) => i.name).join(" ") : ""}`, me.allergies);
  const allAllergens = Array.from(new Set([...(phase.k === "result" ? phase.r.allergens : []), ...allergyHits]));
  const num = (s: string) => (s.trim() === "" ? null : Number(s));
  const liveFlags = mealFlags({ carbs_g: num(draft.carbs_g), gi_band: draft.gi_band || null }, me.conditions);
  const proteinSoFar = days?.today.protein ?? 0;

  async function onPhoto(file: File) {
    setErr(null);
    setAck(false);
    if (preview) URL.revokeObjectURL(preview);
    setPreview(URL.createObjectURL(file));
    setPhase({ k: "uploading" });
    const sb = supabaseBrowser();
    const blob = await shrink(file);
    const p = `${me!.user.id}/${crypto.randomUUID()}.jpg`;
    const { error } = await sb.storage.from("meal-photos").upload(p, blob, { contentType: blob.type || "image/jpeg" });
    if (error) {
      setPhase({ k: "idle" });
      setErr(`The photo did not upload: ${error.message}`);
      return;
    }
    setPath(p);
    if (aiConnected === false) {
      setDraft(empty());
      setPhase({ k: "manual", reason: "ai_not_connected" });
      return;
    }
    setPhase({ k: "thinking" });
    const res = await fetch("/api/ai/meal-photo", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ path: p, slot: draft.slot, note: note || undefined }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setDraft(empty());
      setPhase({ k: "manual", reason: json.error === "ai_not_connected" ? "ai_not_connected" : "error", message: json.message });
      return;
    }
    const r = json as AiResult;
    if (!r.is_food) {
      setDraft(empty());
      setPhase({ k: "manual", reason: "not_food" });
      return;
    }
    setDraft({
      title: r.meal.title, slot: draft.slot,
      kcal: String(r.meal.kcal), protein_g: String(r.meal.protein_g), carbs_g: String(r.meal.carbs_g), fat_g: String(r.meal.fat_g),
      gi_band: r.meal.gi_band,
    });
    setPhase({ k: "result", r });
  }

  async function save() {
    setSaving(true);
    setErr(null);
    const sb = supabaseBrowser();
    const fromAi = phase.k === "result";
    const { error } = await sb.from("meals").insert({
      slot: draft.slot,
      title: draft.title.trim() || "Meal",
      items: fromAi ? phase.r.meal.items : [],
      kcal: num(draft.kcal), protein_g: num(draft.protein_g), carbs_g: num(draft.carbs_g), fat_g: num(draft.fat_g),
      gi_band: draft.gi_band || null,
      photo_path: path,
      ai_output_id: fromAi ? phase.r.ai_output_id : null,
      source: fromAi ? "photo_ai" : "manual",
    });
    setSaving(false);
    if (error) return setErr(`Not saved: ${error.message}`);
    await refresh();
    setPhase({ k: "saved", title: draft.title.trim() || "Meal" });
  }

  async function discard() {
    if (path) await supabaseBrowser().storage.from("meal-photos").remove([path]);
    setPath(null);
    if (preview) URL.revokeObjectURL(preview);
    setPreview(null);
    setDraft(empty());
    setPhase({ k: "idle" });
  }

  const busy = phase.k === "uploading" || phase.k === "thinking";
  const editing = phase.k === "result" || phase.k === "manual";
  const blocked = allAllergens.length > 0 && !ack;
  const p = Number(draft.protein_g) || 0;

  return (
    <div className="grid gap-5 [&>*]:min-w-0 lg:grid-cols-12 lg:gap-6">
      <Panel title="Photo of your plate" note="Claude estimates the portions. You check and save." className="lg:col-span-5">
        <input
          ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" className="sr-only" tabIndex={-1} aria-hidden
          onChange={(e) => { const f = e.target.files?.[0]; if (f) onPhoto(f); e.target.value = ""; }}
        />
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="Your meal photo" className="aspect-[4/3] w-full rounded-2xl object-cover" />
        ) : (
          <button
            type="button" onClick={() => fileRef.current?.click()} disabled={busy}
            className="grid aspect-[4/3] w-full place-items-center rounded-2xl border-2 border-dashed border-[#C9BFAD] bg-neutral/50 text-sage hover:border-moss"
          >
            <span className="grid justify-items-center gap-2">
              <IconCamera size={36} />
              <span className="text-sm font-medium">Take or choose a photo</span>
              <span className="text-xs text-muted">JPEG, PNG or WebP</span>
            </span>
          </button>
        )}
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Select label="Meal" value={draft.slot} onChange={(e) => setDraft({ ...draft, slot: e.target.value as Slot })}>
            <option value="breakfast">Breakfast</option><option value="lunch">Lunch</option>
            <option value="snack">Snack</option><option value="dinner">Dinner</option>
          </Select>
          <Field label="Anything to add?" placeholder="e.g. half portion" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} />
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          {preview && !busy && phase.k !== "saved" && <Button variant="secondary" onClick={() => fileRef.current?.click()}>Use another photo</Button>}
          {!preview && <Button onClick={() => fileRef.current?.click()} disabled={busy}><IconCamera size={18} /> Add photo</Button>}
          {phase.k === "idle" && (
            <Button variant="quiet" onClick={() => { setDraft(empty()); setPhase({ k: "manual" }); }}>Log without a photo</Button>
          )}
        </div>
        {aiConnected === false && phase.k === "idle" && (
          <p className="mt-4 rounded-xl bg-neutral px-4 py-3 text-xs text-ink">
            <strong className="font-medium">AI not connected.</strong> Photo estimates start working once <code>ANTHROPIC_API_KEY</code> is set on the server. You can still save the photo and type the numbers.
          </p>
        )}
        {err && <p role="alert" className="mt-3 text-sm text-alert">{err}</p>}
      </Panel>

      <div ref={resultRef} tabIndex={-1} className="outline-none lg:col-span-7" aria-live="polite">
        {phase.k === "idle" && (
          <section className="grid h-full min-h-48 place-items-center rounded-[var(--radius-panel)] bg-neutral/60 p-6 text-center text-sm text-muted">
            <p className="max-w-xs">Your estimate shows here: each dish, its portion, and how the plate splits into carbs, protein and fat.</p>
          </section>
        )}
        {busy && (
          <section className="grid h-full min-h-48 place-items-center rounded-[var(--radius-panel)] bg-neutral/60 p-6 text-center" role="status">
            <div className="grid justify-items-center gap-3">
              <span className="size-8 animate-spin rounded-full border-3 border-track border-t-sage motion-reduce:animate-none" aria-hidden />
              <p className="text-sm text-ink">{phase.k === "uploading" ? "Uploading your photo" : "Claude is looking at your plate"}</p>
            </div>
          </section>
        )}
        {phase.k === "saved" && (
          <section className="rounded-[var(--radius-panel)] bg-mist p-6">
            <p className="flex items-center gap-2 font-medium text-sage"><IconCheck size={20} /> Saved: {phase.title}</p>
            <p className="mt-1 text-sm text-ink">It now counts towards today&apos;s protein ring.</p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Link href="/app/nourish" className="inline-flex min-h-12 items-center rounded-full bg-sage px-6 text-sm font-medium text-cream hover:bg-sage-deep">See Nourish</Link>
              <Button variant="secondary" onClick={() => { setPreview(null); setPath(null); setNote(""); setDraft(empty()); setPhase({ k: "idle" }); }}>Log another meal</Button>
            </div>
          </section>
        )}
        {editing && (
          <section className="rounded-[var(--radius-panel)] bg-[#FFFCF6] p-5 ring-1 ring-line/70 lg:p-6">
            {phase.k === "manual" && phase.reason === "ai_not_connected" && (
              <p className="mb-4 rounded-xl bg-neutral px-4 py-3 text-sm text-ink">
                <strong className="font-medium">AI not connected</strong>, so there is no estimate for this photo. Your photo is saved with the meal; type what you know below.
              </p>
            )}
            {phase.k === "manual" && phase.reason === "not_food" && (
              <p className="mb-4 rounded-xl bg-warn-bg px-4 py-3 text-sm text-ink">This photo doesn&apos;t look like food. Try another photo, or type the meal in.</p>
            )}
            {phase.k === "manual" && phase.reason === "error" && (
              <p className="mb-4 rounded-xl bg-warn-bg px-4 py-3 text-sm text-ink">The estimate failed{phase.message ? `: ${phase.message}` : ""}. You can type the meal in instead.</p>
            )}

            {phase.k === "result" && (
              <>
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <h2 className="font-sans text-sm font-medium text-ink">Claude&apos;s estimate</h2>
                    <p className="mt-0.5 text-xs text-muted">
                      Confidence: <span className="font-medium text-ink">{phase.r.confidence}</span>
                      {phase.r.note ? ` · ${phase.r.note}` : ""}
                    </p>
                  </div>
                  <MacroPlate carbs={Number(draft.carbs_g) || 0} protein={p} fat={Number(draft.fat_g) || 0} size={96} />
                </div>
                <Legend items={[{ color: C.moss, label: "Carbs" }, { color: C.sage, label: "Protein" }, { color: C.gold, label: "Fat" }]} />
                <ul className="mt-4 divide-y divide-line/70 rounded-2xl bg-white ring-1 ring-line/70">
                  {phase.r.meal.items.map((it, i) => (
                    <li key={i} className="flex items-baseline justify-between gap-3 px-4 py-3 text-sm">
                      <span className="min-w-0"><span className="font-medium text-ink">{it.name}</span> <span className="text-muted">· {it.portion}</span></span>
                      <span className="num shrink-0 text-muted">{Math.round(it.kcal)} kcal · {Math.round(it.protein_g)} g protein</span>
                    </li>
                  ))}
                </ul>
              </>
            )}

            {allAllergens.length > 0 && (
              <div role="alert" className="mt-4 flex gap-3 rounded-2xl bg-alert-bg px-4 py-3 text-sm text-ink">
                <IconAlert size={20} className="mt-0.5 shrink-0 text-alert" />
                <div>
                  <p className="font-medium text-alert">May contain {allAllergens.join(", ")}, which is on your allergy list.</p>
                  <p className="mt-1">Check the ingredients before you eat this. Wellora won&apos;t log it until you confirm.</p>
                  <label className="mt-2 flex items-center gap-2">
                    <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} className="size-4 accent-[#1F4D3A]" />
                    I&apos;ve checked. Log it anyway.
                  </label>
                </div>
              </div>
            )}

            <form className="mt-5 grid gap-3" onSubmit={(e) => { e.preventDefault(); if (!blocked) save(); }}>
              <Field label="What was it?" required value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="e.g. Rajma chawal" />
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Field label="Energy" suffix="kcal" inputMode="numeric" type="number" min={0} max={5000} value={draft.kcal} onChange={(e) => setDraft({ ...draft, kcal: e.target.value })} />
                <Field label="Protein" suffix="g" inputMode="decimal" type="number" min={0} max={300} step="any" value={draft.protein_g} onChange={(e) => setDraft({ ...draft, protein_g: e.target.value })} />
                <Field label="Carbs" suffix="g" inputMode="decimal" type="number" min={0} max={800} step="any" value={draft.carbs_g} onChange={(e) => setDraft({ ...draft, carbs_g: e.target.value })} />
                <Field label="Fat" suffix="g" inputMode="decimal" type="number" min={0} max={300} step="any" value={draft.fat_g} onChange={(e) => setDraft({ ...draft, fat_g: e.target.value })} />
              </div>
              <Select label="How fast does it raise blood sugar?" value={draft.gi_band} onChange={(e) => setDraft({ ...draft, gi_band: e.target.value as Draft["gi_band"] })}>
                <option value="">Not sure</option><option value="low">Slowly (low GI)</option>
                <option value="medium">Moderately (medium GI)</option><option value="high">Quickly (high GI)</option>
              </Select>
              {liveFlags.map((f) => <FlagNote key={f.metric} flag={f} />)}
              {p > 0 && (
                <div className="flex items-center gap-3 rounded-2xl bg-neutral/70 px-4 py-3">
                  <MiniRing p={(proteinSoFar + p) / me.goals.protein_g} color={C.gold} size={40} label={`Protein ${Math.round(proteinSoFar + p)} of ${me.goals.protein_g} g`} />
                  <p className="text-sm text-ink">
                    With this meal, protein today reaches <span className="num font-semibold text-sage">{Math.round(proteinSoFar + p)}</span> of {me.goals.protein_g} g.
                  </p>
                </div>
              )}
              <div className="mt-2 flex flex-wrap gap-3">
                <Button type="submit" disabled={saving || blocked || !draft.title.trim()}><IconCheck size={18} /> {saving ? "Saving" : "Save meal"}</Button>
                <Button type="button" variant="secondary" onClick={discard}>Discard</Button>
              </div>
            </form>
          </section>
        )}
      </div>
    </div>
  );
}
