/** Starting goals and reminders, derived by rules (not AI) from the user's profile. */

export function proteinGoal(weightKg: number, conditions: string[]) {
  const perKg = conditions.includes("pcos") || conditions.includes("diabetes") ? 1.0 : 0.8;
  const g = Math.round((weightKg * perKg) / 5) * 5;
  return Math.min(Math.max(g || 60, 40), 140);
}

const addMin = (hhmm: string, min: number) => {
  const [h, m] = hhmm.split(":").map(Number);
  const t = (((h * 60 + m + min) % 1440) + 1440) % 1440;
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
};

export function defaultReminders(opts: { wake: string; sleep: string; conditions: string[]; hasMeds: boolean }) {
  const { wake, sleep, conditions } = opts;
  const out: { kind: string; label: string; schedule: Record<string, unknown>; enabled: boolean }[] = [
    { kind: "water", label: "Water", schedule: { every_min: 90, from: addMin(wake, 60), to: addMin(sleep, -60) }, enabled: true },
    { kind: "meal", label: "Meals", schedule: { times: [addMin(wake, 90), "13:00", "20:00"] }, enabled: true },
    {
      kind: "walk",
      label: conditions.includes("diabetes") ? "Walk after meals" : "Evening walk",
      schedule: { times: conditions.includes("diabetes") ? [addMin(wake, 120), "13:30", "20:30"] : ["18:00"] },
      enabled: true,
    },
  ];
  if (conditions.includes("hypothyroid") || opts.hasMeds)
    out.push({ kind: "medicine", label: conditions.includes("hypothyroid") ? "Thyroid tablet" : "Medicines", schedule: { times: [wake] }, enabled: true });
  if (conditions.includes("insomnia"))
    out.push({ kind: "sleep", label: "Wind down", schedule: { times: [addMin(sleep, -60)] }, enabled: true });
  return out;
}
