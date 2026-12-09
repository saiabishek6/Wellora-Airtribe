"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/Button";
import { Choice, Field } from "@/components/ui/Field";
import { BmiGauge } from "@/components/charts";
import { IconBack, IconCheck, IconWatch } from "@/components/icons";
import { useAppData } from "@/components/app/AppData";
import { supabaseBrowser } from "@/lib/supabase/client";
import { CONDITIONS, allergenTerms } from "@/lib/rules";
import { bmi as calcBmi } from "@/lib/queries";
import { defaultReminders, proteinGoal } from "@/lib/plan-defaults";

const STEPS = [
  { title: "About you", why: "Your age and sex set sensible starting goals. Only you can see them." },
  { title: "Your body", why: "Height and weight give your BMI. We use the Asian cut-offs (23 and 25), which suit most Indian bodies better." },
  { title: "Your health conditions", why: "Conditions change what we suggest and which charts come first. Allergies are a hard block: those foods are never suggested." },
  { title: "Food and routine", why: "Diet type filters meal ideas. Wake and sleep times decide when reminders are allowed." },
  { title: "Devices and consent", why: "Readings from a watch or glucose sensor fill the rings and curves without typing." },
] as const;

const ALLERGEN_SUGGESTIONS = ["Peanut", "Milk", "Egg", "Wheat", "Gluten", "Tree nut", "Shellfish", "Fish", "Soy", "Sesame"];

export default function Onboarding() {
  const router = useRouter();
  const { me, refresh, loading } = useAppData();
  const sb = supabaseBrowser();
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [dob, setDob] = useState("");
  const [sex, setSex] = useState<"female" | "male" | "other" | "">("");
  const [height, setHeight] = useState("");
  const [weight, setWeight] = useState("");
  const [conditions, setConditions] = useState<string[]>([]);
  const [allergies, setAllergies] = useState<string[]>([]);
  const [allergyInput, setAllergyInput] = useState("");
  const [diet, setDiet] = useState("veg");
  const [wake, setWake] = useState("06:30");
  const [sleep, setSleep] = useState("22:30");
  const [meds, setMeds] = useState<{ name: string; timing: string }[]>([]);
  const [device, setDevice] = useState<"none" | "connecting" | "done" | "error">("none");
  const [deviceMsg, setDeviceMsg] = useState("");
  const [consent, setConsent] = useState(false);

  // Prefill when returning to setup (adjusts state during render when `me` arrives or changes).
  const [prefilledFrom, setPrefilledFrom] = useState<typeof me>(null);
  if (me && me !== prefilledFrom) {
    setPrefilledFrom(me);
    const p = me.profile;
    setName(p.name ?? "");
    setDob(p.dob ?? "");
    setSex((p.sex as typeof sex) ?? "");
    setHeight(p.height_cm ? String(p.height_cm) : "");
    setWeight(p.weight_kg ? String(p.weight_kg) : "");
    setConditions(me.conditions.filter((c) => c !== "allergies"));
    setAllergies(me.allergies);
    setDiet(p.diet_type ?? "veg");
    setWake(p.wake_time?.slice(0, 5) ?? "06:30");
    setSleep(p.sleep_time?.slice(0, 5) ?? "22:30");
  }

  const bmi = useMemo(() => calcBmi(Number(height), Number(weight)), [height, weight]);
  const uid = me?.user.id;

  async function save(): Promise<boolean> {
    if (!uid) return false;
    setError(null);
    const run = async () => {
      if (step === 0) {
        if (!name.trim()) throw new Error("Add the name you'd like us to use.");
        const { error } = await sb.from("profiles").update({ name: name.trim(), dob: dob || null, sex: sex || null }).eq("id", uid);
        if (error) throw error;
      }
      if (step === 1) {
        const h = Number(height), w = Number(weight);
        if (!(h >= 80 && h <= 250)) throw new Error("Height should be between 80 and 250 cm.");
        if (!(w >= 20 && w <= 300)) throw new Error("Weight should be between 20 and 300 kg.");
        const { error } = await sb.from("profiles").update({ height_cm: h, weight_kg: w }).eq("id", uid);
        if (error) throw error;
        await sb.from("readings").upsert(
          { type: "weight", value: w, unit: "kg", taken_at: new Date().toISOString(), source: "manual", user_id: uid },
          { onConflict: "user_id,type,taken_at,source" },
        );
      }
      if (step === 2) {
        const all = [...conditions, ...(allergies.length ? ["allergies"] : [])];
        await sb.from("conditions").delete().eq("user_id", uid);
        if (all.length) {
          const { error } = await sb.from("conditions").insert(all.map((c) => ({ condition: c })));
          if (error) throw error;
        }
        await sb.from("allergies").delete().eq("user_id", uid);
        if (allergies.length) {
          const { error } = await sb.from("allergies").insert(allergies.map((a) => ({ allergen: a, severity: "severe" })));
          if (error) throw error;
        }
      }
      if (step === 3) {
        const { error } = await sb.from("profiles").update({ diet_type: diet, wake_time: wake, sleep_time: sleep }).eq("id", uid);
        if (error) throw error;
        const clean = meds.filter((m) => m.name.trim().length >= 2);
        await sb.from("medicines").delete().eq("user_id", uid);
        if (clean.length) await sb.from("medicines").insert(clean.map((m) => ({ name: m.name.trim(), timing: m.timing || null })));
      }
      if (step === 4) {
        if (!consent) throw new Error("Please tick the consent box to finish setup.");
        const w = Number(weight);
        await sb.from("goals").upsert(
          { kind: "protein_g", target: proteinGoal(w, conditions), from_date: new Date().toISOString().slice(0, 10), user_id: uid },
          { onConflict: "user_id,kind,from_date" },
        );
        await sb.from("reminders").delete().eq("user_id", uid);
        await sb.from("reminders").insert(defaultReminders({ wake, sleep, conditions, hasMeds: meds.some((m) => m.name.trim()) }));
        const now = new Date().toISOString();
        const { error } = await sb.from("profiles").update({ consent_at: now, onboarded_at: now }).eq("id", uid);
        if (error) throw error;
      }
    };
    setBusy(true);
    try {
      await run();
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function next() {
    if (!(await save())) return;
    if (step < STEPS.length - 1) {
      setStep(step + 1);
      document.getElementById("step-title")?.focus();
    } else {
      await refresh();
      router.replace("/app/today");
    }
  }

  async function connectSample() {
    setDevice("connecting");
    setDeviceMsg("");
    // Save conditions first so sample meals skip allergens.
    const res = await fetch("/api/devices/sample", { method: "POST" });
    const out = await res.json().catch(() => ({}));
    if (res.ok) {
      setDevice("done");
      setDeviceMsg(`${out.accepted.toLocaleString("en-IN")} readings from the last 14 days arrived through the device endpoint.`);
    } else if (res.status === 409) {
      setDevice("done");
      setDeviceMsg("Sample devices are already connected.");
    } else {
      setDevice("error");
      setDeviceMsg(out.message ?? "The sample devices could not connect. Try again.");
    }
  }

  function addAllergy(raw: string) {
    const a = raw.trim().replace(/\s+/g, " ");
    if (a.length < 2) return;
    const label = a[0].toUpperCase() + a.slice(1).toLowerCase();
    if (!allergies.some((x) => x.toLowerCase() === label.toLowerCase())) setAllergies([...allergies, label]);
    setAllergyInput("");
  }

  if (loading && !me) return <p className="p-8 text-muted">Loading…</p>;

  const s = STEPS[step];
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <aside className="hidden bg-neutral px-14 py-12 lg:flex lg:flex-col">
        <Logo size={36} />
        <ol className="mt-16 space-y-5" aria-label="Setup steps">
          {STEPS.map((x, i) => (
            <li key={x.title} className={`flex items-center gap-3 text-sm ${i === step ? "font-medium text-sage" : i < step ? "text-ink" : "text-muted"}`} aria-current={i === step ? "step" : undefined}>
              <span className={`grid size-7 place-items-center rounded-full text-xs ${i < step ? "bg-sage text-cream" : i === step ? "border-2 border-sage text-sage" : "border border-[#B9AF9C]"}`}>
                {i < step ? <IconCheck size={14} /> : i + 1}
              </span>
              {x.title}
            </li>
          ))}
        </ol>
        <p className="mt-auto max-w-sm text-sm text-muted">{s.why}</p>
      </aside>

      <main className="flex flex-col px-6 pt-6 pb-10 sm:px-10 lg:px-16 lg:pt-14">
        <div className="flex items-center justify-between lg:hidden">
          <Logo size={28} />
          <span className="text-xs text-muted">Setup {step + 1} of {STEPS.length}</span>
        </div>
        <div className="mt-4 flex gap-1.5 lg:hidden" aria-hidden>
          {STEPS.map((_, i) => <span key={i} className={`h-1.5 flex-1 rounded-full ${i <= step ? "bg-sage" : "bg-track"}`} />)}
        </div>

        <div className="mt-8 w-full max-w-lg">
          <h1 id="step-title" tabIndex={-1} className="text-3xl outline-none">{s.title}</h1>
          <p className="mt-2 text-sm text-muted lg:hidden">{s.why}</p>

          <div className="mt-8 space-y-5">
            {step === 0 && (
              <>
                <Field label="What should we call you?" value={name} onChange={(e) => setName(e.target.value)} autoComplete="given-name" required />
                <Field label="Date of birth" type="date" value={dob} onChange={(e) => setDob(e.target.value)} max={new Date().toISOString().slice(0, 10)} hint="Optional. Used for age-based ranges." />
                <fieldset>
                  <legend className="text-sm font-medium text-ink">Sex</legend>
                  <div className="mt-2 grid grid-cols-3 gap-2">
                    {(["female", "male", "other"] as const).map((v) => (
                      <Choice key={v} type="radio" name="sex" label={v === "other" ? "Other" : v[0].toUpperCase() + v.slice(1)} checked={sex === v} onChange={() => setSex(v)} />
                    ))}
                  </div>
                </fieldset>
              </>
            )}

            {step === 1 && (
              <>
                <div className="grid grid-cols-2 gap-4">
                  <Field label="Height" type="number" inputMode="decimal" min={80} max={250} step="0.5" suffix="cm" value={height} onChange={(e) => setHeight(e.target.value)} />
                  <Field label="Weight" type="number" inputMode="decimal" min={20} max={300} step="0.1" suffix="kg" value={weight} onChange={(e) => setWeight(e.target.value)} />
                </div>
                <div className="flex items-center gap-5 rounded-[var(--radius-tile)] bg-neutral p-5" aria-live="polite">
                  {bmi ? (
                    <>
                      <BmiGauge bmi={bmi} size={140} />
                      <p className="text-sm text-ink">
                        Your BMI is <strong className="num font-semibold">{bmi.toFixed(1)}</strong>.{" "}
                        {bmi < 18.5 ? "That is below the healthy range." : bmi < 23 ? "That is in the healthy range." : bmi < 25 ? "That is a little above the healthy range." : "That is above the healthy range."}{" "}
                        BMI is a rough guide; your plan looks at much more than this.
                      </p>
                    </>
                  ) : (
                    <p className="text-sm text-muted">Enter height and weight to see your BMI.</p>
                  )}
                </div>
              </>
            )}

            {step === 2 && (
              <>
                <fieldset>
                  <legend className="text-sm font-medium text-ink">Pick all that apply</legend>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    {CONDITIONS.filter((c) => c.id !== "allergies").map((c) => (
                      <Choice key={c.id} label={c.label} detail={c.blurb} swatch={c.hue} checked={conditions.includes(c.id)}
                        onChange={(v) => setConditions(v ? [...conditions, c.id] : conditions.filter((x) => x !== c.id))} />
                    ))}
                  </div>
                </fieldset>
                <fieldset>
                  <legend className="text-sm font-medium text-ink">Food allergies</legend>
                  <p className="text-xs text-muted">These foods will never be suggested, and meal photos that contain them are flagged.</p>
                  {allergies.length > 0 && (
                    <ul className="mt-3 flex flex-wrap gap-2">
                      {allergies.map((a) => (
                        <li key={a}>
                          <button type="button" onClick={() => setAllergies(allergies.filter((x) => x !== a))}
                            className="inline-flex min-h-10 items-center gap-2 rounded-full bg-sage px-4 text-sm text-cream" aria-label={`Remove ${a}`}>
                            {a}
                            <svg aria-hidden viewBox="0 0 12 12" className="size-3" stroke="currentColor" strokeWidth="2"><path d="M3 3l6 6M9 3l-6 6" /></svg>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="mt-3 flex gap-2">
                    <div className="flex-1">
                      <Field label="Add an allergy" value={allergyInput} onChange={(e) => setAllergyInput(e.target.value)}
                        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addAllergy(allergyInput); } }}
                        hint={allergyInput.trim().length > 2 ? `Also blocks: ${allergenTerms(allergyInput).slice(1, 6).join(", ") || "exact matches"}` : undefined} />
                    </div>
                    <Button type="button" variant="secondary" className="mt-7 shrink-0" onClick={() => addAllergy(allergyInput)}>Add</Button>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {ALLERGEN_SUGGESTIONS.filter((x) => !allergies.includes(x)).map((x) => (
                      <button key={x} type="button" onClick={() => addAllergy(x)} className="min-h-10 rounded-full border border-line bg-white px-3.5 text-sm text-ink hover:border-moss">
                        + {x}
                      </button>
                    ))}
                  </div>
                </fieldset>
              </>
            )}

            {step === 3 && (
              <>
                <fieldset>
                  <legend className="text-sm font-medium text-ink">How do you eat?</legend>
                  <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {[["veg", "Vegetarian"], ["egg", "Eggetarian"], ["non_veg", "Non-vegetarian"], ["jain", "Jain"], ["vegan", "Vegan"]].map(([v, l]) => (
                      <Choice key={v} type="radio" name="diet" label={l} checked={diet === v} onChange={() => setDiet(v)} />
                    ))}
                  </div>
                </fieldset>
                <div className="grid grid-cols-2 gap-4">
                  <Field label="Usual wake time" type="time" value={wake} onChange={(e) => setWake(e.target.value)} />
                  <Field label="Usual sleep time" type="time" value={sleep} onChange={(e) => setSleep(e.target.value)} />
                </div>
                <fieldset>
                  <legend className="text-sm font-medium text-ink">Medicines you take daily <span className="font-normal text-muted">(optional)</span></legend>
                  <div className="mt-2 space-y-3">
                    {meds.map((m, i) => (
                      <div key={i} className="grid grid-cols-[1fr_8.5rem_auto] items-end gap-2">
                        <Field label={`Medicine ${i + 1}`} value={m.name} onChange={(e) => setMeds(meds.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
                        <Field label="Time" type="time" value={m.timing} onChange={(e) => setMeds(meds.map((x, j) => (j === i ? { ...x, timing: e.target.value } : x)))} />
                        <Button type="button" variant="quiet" className="px-2" onClick={() => setMeds(meds.filter((_, j) => j !== i))} aria-label={`Remove medicine ${i + 1}`}>Remove</Button>
                      </div>
                    ))}
                    <Button type="button" variant="secondary" onClick={() => setMeds([...meds, { name: "", timing: wake }])}>Add a medicine</Button>
                  </div>
                </fieldset>
              </>
            )}

            {step === 4 && (
              <>
                <div className="rounded-[var(--radius-tile)] bg-neutral p-5">
                  <div className="flex items-start gap-4">
                    <span className="grid size-11 shrink-0 place-items-center rounded-full bg-sage text-cream"><IconWatch /></span>
                    <div>
                      <p className="font-medium text-ink">Sample watch and glucose sensor</p>
                      <p className="mt-1 text-sm text-muted">
                        Apple Health, Health Connect and Dexcom arrive with the phone app. Until then, connect a sample watch and CGM: it sends 14 days of steps, heart rate, sleep, breathing, blood pressure and glucose through the same endpoint the real devices will use.
                      </p>
                    </div>
                  </div>
                  <div className="mt-4" aria-live="polite">
                    {device === "done" ? (
                      <p className="flex items-center gap-2 text-sm text-sage"><IconCheck size={18} /> {deviceMsg}</p>
                    ) : (
                      <>
                        <Button type="button" onClick={connectSample} disabled={device === "connecting"}>
                          {device === "connecting" ? "Connecting and syncing…" : "Connect sample devices"}
                        </Button>
                        {device === "error" && <p role="alert" className="mt-2 text-sm text-alert">{deviceMsg}</p>}
                      </>
                    )}
                  </div>
                </div>
                <Choice
                  label="I understand Wellora gives wellness guidance, not medical advice."
                  detail="My health data is stored securely for my account only. I can export or delete it from Me at any time. Readings that need a doctor will say so."
                  checked={consent}
                  onChange={setConsent}
                />
              </>
            )}
          </div>

          {error && <p role="alert" className="mt-5 text-sm text-alert">{error}</p>}

          <div className="mt-8 flex items-center gap-3">
            {step > 0 && (
              <Button type="button" variant="secondary" onClick={() => setStep(step - 1)} disabled={busy}>
                <IconBack size={18} /> Back
              </Button>
            )}
            <Button type="button" onClick={next} disabled={busy} className="min-w-36">
              {busy ? "Saving…" : step === STEPS.length - 1 ? "Finish setup" : "Continue"}
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
}
