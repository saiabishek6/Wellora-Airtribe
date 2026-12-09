/**
 * Reminder scheduling, shared by the cron route (which sends pushes) and the UI
 * (which shows what is coming). Pure: no database or network.
 */
import { localHHMM } from "./time";

export type ReminderRow = {
  id: string;
  kind: "water" | "meal" | "walk" | "medicine" | "sleep";
  label: string | null;
  schedule: { times?: string[]; every_min?: number; from?: string; to?: string };
  enabled: boolean;
  last_sent: string | null;
};

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + (m || 0);
};
const toHHMM = (min: number) => `${String(Math.floor(min / 60) % 24).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

/** All local "HH:MM" times a reminder fires in a day. */
export function slotsFor(r: ReminderRow): string[] {
  const s = r.schedule ?? {};
  if (s.times?.length) return [...s.times].sort();
  if (s.every_min && s.from && s.to) {
    const out: string[] = [];
    for (let t = toMin(s.from); t <= toMin(s.to); t += s.every_min) out.push(toHHMM(t));
    return out;
  }
  return [];
}

export function upcomingSlots(reminders: ReminderRow[], tz: string, now: Date) {
  const current = localHHMM(tz, now);
  return reminders
    .filter((r) => r.enabled)
    .flatMap((r) => slotsFor(r).filter((t) => t > current).map((time) => ({ time, label: r.label ?? r.kind, kind: r.kind, id: r.id })))
    .sort((a, b) => a.time.localeCompare(b.time));
}

/**
 * Is a reminder due in this 15-minute cron window? Due when a slot falls in
 * (now - 15 min, now] local time and it has not been sent for that slot.
 */
export function dueSlot(r: ReminderRow, tz: string, now: Date, windowMin = 15): string | null {
  if (!r.enabled) return null;
  const nowMin = toMin(localHHMM(tz, now));
  for (const slot of slotsFor(r)) {
    const m = toMin(slot);
    const delta = nowMin - m;
    if (delta >= 0 && delta < windowMin) {
      if (r.last_sent && now.getTime() - new Date(r.last_sent).getTime() < windowMin * 60_000) return null;
      return slot;
    }
  }
  return null;
}
