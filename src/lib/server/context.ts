import "server-only";
import { bmi, loadDays, loadProfile } from "@/lib/queries";
import { classifyBp, classifyGlucose, CONDITIONS, mealLimits, worst } from "@/lib/rules";
import { supabaseServer } from "@/lib/supabase/server";
import { DEFAULT_TZ, localHHMM } from "@/lib/time";

/**
 * What Claude gets to see: a compact, numbers-only summary of the last 7 days,
 * read with the person's own session (RLS applies). No names of other people,
 * no free text from devices.
 */
export async function healthContext() {
  const sb = await supabaseServer();
  const me = await loadProfile(sb);
  if (!me) return null;
  const tz = me.profile.timezone || DEFAULT_TZ;
  const days = await loadDays(sb, tz, 14);
  const { data: rules } = await sb.from("condition_rules").select("condition, rule_key, value, approved_by");

  const week = days.perDay.slice(-7);
  const age = me.profile.dob ? Math.floor((Date.now() - new Date(me.profile.dob).getTime()) / (365.25 * 864e5)) : null;
  const r1 = (n: number | null | undefined, d = 0) => (n == null ? null : Math.round(n * 10 ** d) / 10 ** d);
  const glucoseWeek = days.glucoseAll.filter((g) => new Date(g.taken_at).getTime() >= week[0].date.getTime()).map((g) => Number(g.value));
  const flags = [
    days.latest.glucose ? classifyGlucose(days.latest.glucose.v) : null,
    days.latest.bp ? classifyBp(days.latest.bp.sys, days.latest.bp.dia) : null,
  ].filter((f): f is NonNullable<typeof f> => Boolean(f));
  const relevant = (rules ?? []).filter((r) => r.condition === "all" || me.conditions.includes(r.condition) || (r.condition === "allergies" && me.allergies.length));

  const summary = {
    now_local: localHHMM(tz, new Date()),
    person: {
      age, sex: me.profile.sex, height_cm: me.profile.height_cm, weight_kg: me.profile.weight_kg,
      bmi: r1(bmi(me.profile.height_cm, me.profile.weight_kg), 1), diet: me.profile.diet_type,
      wake: me.profile.wake_time?.slice(0, 5), sleep: me.profile.sleep_time?.slice(0, 5),
    },
    conditions: me.conditions.map((c) => CONDITIONS.find((x) => x.id === c)?.label ?? c),
    allergies: me.allergies,
    goals: me.goals,
    meal_limits: mealLimits(me.conditions),
    condition_rules: relevant.filter((r) => r.rule_key === "food_focus" || r.rule_key === "reminders").map((r) => ({ condition: r.condition, rule: r.rule_key, value: r.value })),
    last_7_days: week.map((d, i) => ({
      day: d.label,
      steps: Math.round(d.steps),
      active_min: d.activeMin,
      water_glasses: d.glasses,
      protein_g: Math.round(d.protein),
      kcal: Math.round(d.kcal),
      carbs_g: Math.round(d.carbs),
      sleep_min: days.sleepByDay[days.perDay.length - 7 + i]?.asleepMin ?? null,
      resting_hr: days.restingByDay[days.perDay.length - 7 + i],
    })),
    today: {
      steps: Math.round(days.today.steps), water_glasses: days.today.glasses, protein_g: Math.round(days.today.protein),
      meals: days.today.meals.map((m) => ({ slot: m.slot, title: m.title, protein_g: m.protein_g, carbs_g: m.carbs_g, gi: m.gi_band })),
      glucose_time_in_range: days.glucoseToday.length ? days.tir(days.glucoseToday.map((g) => g.v)) : null,
    },
    glucose_7_day_time_in_range: glucoseWeek.length ? days.tir(glucoseWeek) : null,
    bp_last_readings: days.bp.slice(-6).map((b) => `${b.sys}/${b.dia}`),
    weight_trend_kg: days.weight.slice(-6).map((w) => r1(w.v, 1)),
    hrv_ms_nightly: days.hrv.slice(-7),
    breathing_nightly: days.resp.slice(-7),
    rules_engine_flag: worst(flags) ?? null,
    has_device_data: days.hasDeviceData,
  };
  return { me, days, summary, tz };
}
