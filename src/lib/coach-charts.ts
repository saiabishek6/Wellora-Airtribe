/** Charts the Coach and weekly insight may point to. The client draws them from the person's own data. */
export const CHARTS = ["none", "steps_week", "active_week", "protein_week", "water_week", "glucose_today", "time_in_range", "sleep_week", "bp_recent", "heart_week", "weight_trend"] as const;
export type CoachChart = (typeof CHARTS)[number];
