/**
 * Wellora charts. Ported from the blueprint's SVG renderer `R`.
 * Rules for every chart: the number is shown too, colour is never the only
 * signal (zones and goals carry text or shape), and wording stays calm.
 */
"use client";
import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";

export const C = {
  sage: "#1F4D3A",
  moss: "#6B8F5E",
  leaf: "#8FB07F",
  gold: "#D9A441",
  goldInk: "#8A6217",
  neutral: "#EDE4D3",
  mist: "#DCE5D3",
  track: "#E3DACA",
  ink: "#3A3F3B",
  muted: "#5B625D",
  warnBg: "#F6EBD3",
  alertBg: "#F3DDD2",
  alert: "#9A3E2C",
  pale: "#A9BFA0",
};

const fmt = (n: number) => Math.round(n).toLocaleString("en-IN");
const yy = (y: number, H: number, lo: number, hi: number, pad = 2) =>
  H - pad - ((y - lo) / (hi - lo)) * (H - 2 * pad);
const pts = (v: number[], W: number, H: number, lo: number, hi: number, pad = 2) =>
  v
    .map((y, i) => `${(pad + (i * (W - 2 * pad)) / Math.max(v.length - 1, 1)).toFixed(1)},${yy(y, H, lo, hi, pad).toFixed(1)}`)
    .join(" ");

/**
 * Charts measure their container so one SVG unit is one CSS pixel: labels stay
 * the same size whether the chart is in a phone tile or a wide desktop panel.
 */
function useW(fallback = 288): [RefObject<SVGSVGElement | null>, number] {
  const ref = useRef<SVGSVGElement>(null);
  const [w, setW] = useState(fallback);
  useLayoutEffect(() => {
    const el = ref.current?.parentElement;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(160, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

function Svg({ w, h, label, children, className = "", svgRef }: { w: number; h: number; label: string; children: ReactNode; className?: string; svgRef?: RefObject<SVGSVGElement | null> }) {
  return (
    <svg ref={svgRef} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={label} className={`block h-auto w-full overflow-visible ${className}`}>
      <title>{label}</title>
      {children}
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Rings
// ---------------------------------------------------------------------------
function Arc({ r, w, p, color, delay = 0 }: { r: number; w: number; p: number; color: string; delay?: number }) {
  const c = 2 * Math.PI * r;
  const len = c * Math.min(Math.max(p, 0), 1);
  return (
    <>
      <circle r={r} fill="none" stroke={C.track} strokeWidth={w} />
      {p > 0 && (
        <circle
          className="ring-arc"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={w}
          strokeLinecap="round"
          strokeDasharray={`${len.toFixed(1)} ${c.toFixed(1)}`}
          transform="rotate(-90)"
          style={{ ["--c" as string]: c.toFixed(1), animationDelay: `${delay}ms` }}
        />
      )}
      {/* Past 100%: a second lap in a darker tone, Apple-style */}
      {p > 1 && (
        <circle
          r={r}
          fill="none"
          stroke={color}
          strokeOpacity={0.55}
          strokeWidth={w}
          strokeLinecap="round"
          strokeDasharray={`${(c * Math.min(p - 1, 1)).toFixed(1)} ${c.toFixed(1)}`}
          transform="rotate(-90)"
        />
      )}
    </>
  );
}

/** Start position of each item when widths are laid end to end. */
export const starts = (widths: number[], origin = 0) => widths.map((_, i) => widths.slice(0, i).reduce((a, w) => a + w, origin));

export type RingSpec = { label: string; value: number; goal: number; unit: string; color: string };

/** Three concentric rings: steps (sage), protein (gold), water (moss). */
export function Rings({ rings, size = 220 }: { rings: RingSpec[]; size?: number }) {
  const label = rings.map((r) => `${r.label} ${fmt(r.value)} of ${fmt(r.goal)} ${r.unit}`).join("; ");
  const radii = [52, 37, 22];
  return (
    <svg viewBox="-64 -64 128 128" width={size} height={size} role="img" aria-label={label} className="shrink-0">
      <title>{label}</title>
      {rings.slice(0, 3).map((r, i) => (
        <Arc key={r.label} r={radii[i]} w={12} p={r.goal ? r.value / r.goal : 0} color={r.color} delay={i * 150} />
      ))}
    </svg>
  );
}

export function MiniRing({ p, color, size = 34, label }: { p: number; color: string; size?: number; label: string }) {
  return (
    <svg viewBox="-17 -17 34 34" width={size} height={size} role="img" aria-label={label}>
      <title>{label}</title>
      <Arc r={13} w={6} p={p} color={color} />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Bars
// ---------------------------------------------------------------------------
/** Steps by hour, 24 buckets. Empty hours keep a thin track so the day shape reads. */
export function HourlyBars({ hours, color = C.sage, height = 56 }: { hours: number[]; color?: string; height?: number }) {
  const [ref, W] = useW();
  const H = height, mx = Math.max(...hours, 1), bw = W / 24;
  const peak = hours.indexOf(Math.max(...hours));
  const total = hours.reduce((a, b) => a + b, 0);
  return (
    <Svg svgRef={ref} w={W} h={H + 14} label={`Steps by hour today, ${fmt(total)} in total, most at ${peak}:00 with ${fmt(hours[peak] ?? 0)} steps`}>
      {hours.map((v, i) => {
        const h = Math.max((v / mx) * (H - 4), 2);
        return <rect key={i} x={i * bw + 1} y={H - h} width={bw - 2} height={h} rx={1.5} fill={v ? color : C.track} />;
      })}
      {[0, 6, 12, 18].map((h) => (
        <text key={h} x={h * bw + 1} y={H + 12} fontSize={9} fill={C.muted}>
          {h === 0 ? "12a" : h === 12 ? "12p" : h < 12 ? `${h}a` : `${h - 12}p`}
        </text>
      ))}
    </Svg>
  );
}

/** Daily totals against a dashed gold goal line. Days that meet the goal are sage and get a tick above. */
export function GoalBars({
  values, labels, goal, unit, max, height = 96, onColor = C.sage, offColor = C.moss, decimals = 0,
}: { values: number[]; labels: string[]; goal: number; unit: string; max?: number; height?: number; onColor?: string; offColor?: string; decimals?: number }) {
  const [ref, W] = useW();
  const H = height, top = 14, hi = max ?? Math.max(goal * 1.25, ...values);
  const bw = W / values.length, gy = yy(goal, H, 0, hi, 0);
  const show = (v: number) => (decimals ? v.toFixed(decimals) : fmt(v));
  const met = values.filter((v) => v >= goal).length;
  return (
    <Svg svgRef={ref} w={W} h={H + top + 14} label={`${values.length} days of ${unit}: ${values.map((v, i) => `${labels[i]} ${show(v)}`).join(", ")}. Goal ${show(goal)}, met on ${met} days.`}>
      <g transform={`translate(0 ${top})`}>
        {values.map((v, i) => {
          const h = Math.max(H - yy(v, H, 0, hi, 0), 2), w = Math.min(bw * 0.64, 30), x = i * bw + (bw - w) / 2;
          const ok = v >= goal;
          return (
            <g key={i}>
              <rect x={x} y={H - h} width={w} height={h} rx={Math.min(5, w / 3)} fill={ok ? onColor : offColor} />
              {ok && <path d={`M${x + w / 2 - 4} ${H - h - 7}l3 3 5-6`} fill="none" stroke={C.goldInk} strokeWidth={1.8} strokeLinecap="round" />}
              <text x={x + w / 2} y={H + 12} fontSize={9} textAnchor="middle" fill={C.muted}>{labels[i]}</text>
            </g>
          );
        })}
        <line x1={0} x2={W} y1={gy} y2={gy} stroke={C.gold} strokeWidth={2} strokeDasharray="5 4" />
        <text x={W - 2} y={gy - 4} fontSize={9} textAnchor="end" fill={C.goldInk}>goal {show(goal)}</text>
      </g>
    </Svg>
  );
}

/** Goal streak: filled gold circle with a tick when the day met the goal, empty ring otherwise. */
export function Streak({ met, labels }: { met: boolean[]; labels: string[] }) {
  const W = 7 * 34;
  return (
    <Svg className="max-w-[260px]" w={W} h={42} label={`Goal met on ${met.filter(Boolean).length} of ${met.length} days: ${met.map((m, i) => `${labels[i]} ${m ? "met" : "not met"}`).join(", ")}`}>
      {met.map((m, i) => (
        <g key={i} transform={`translate(${17 + i * 34} 14)`}>
          <circle r={11} fill={m ? C.gold : "none"} stroke={m ? C.gold : C.track} strokeWidth={2} />
          {m && <path d="M-5 0l3.5 3.5 6-7" fill="none" stroke="#fff" strokeWidth={2.2} strokeLinecap="round" />}
          <text y={36} fontSize={9} textAnchor="middle" fill={C.muted}>{labels[i]}</text>
        </g>
      ))}
    </Svg>
  );
}

// ---------------------------------------------------------------------------
// Nourish
// ---------------------------------------------------------------------------
/** Glasses fill as water is logged. */
export function Glasses({ filled, total = 8 }: { filled: number; total?: number }) {
  const n = Math.max(total, filled), W = n * 34;
  return (
    <Svg className="max-w-[320px]" w={W} h={62} label={`${filled} of ${total} glasses of water`}>
      {Array.from({ length: n }, (_, i) => {
        const x = 4 + i * 34, f = i < filled;
        return (
          <g key={i}>
            <path d={`M${x} 6h26l-4 50h-18z`} fill="none" stroke={C.moss} strokeWidth={2} strokeLinejoin="round" />
            {f && <path d={`M${x + 3} 22h20l-3 31h-14z`} fill={C.moss} opacity={0.8} />}
          </g>
        );
      })}
    </Svg>
  );
}

/** Protein by meal: a coloured block per meal toward the gold goal line. */
export function ProteinBlocks({ meals, goal }: { meals: { label: string; g: number }[]; goal: number }) {
  const [ref, W] = useW();
  const total = meals.reduce((a, m) => a + m.g, 0), scale = Math.max(goal, total) * 1.02;
  const s = W / scale, colors = [C.sage, C.moss, C.gold, C.pale, C.leaf];
  const xs = starts(meals.map((m) => m.g * s)), x = meals.reduce((a, m) => a + m.g * s, 0);
  const left = Math.max(goal - total, 0);
  return (
    <Svg svgRef={ref} w={W} h={58} label={`Protein ${fmt(total)} of ${fmt(goal)} grams: ${meals.map((m) => `${m.label} ${fmt(m.g)} g`).join(", ")}`}>
      {meals.map((m, i) => {
        const w = Math.max(m.g * s - 3, 2);
        return (
          <g key={i}>
            <rect x={xs[i]} y={8} width={w} height={26} rx={6} fill={colors[i % colors.length]} />
            {w > 34 && <text x={xs[i] + w / 2} y={25} fontSize={10} textAnchor="middle" fill={i === 2 ? C.ink : "#fff"}>{m.label[0]} {fmt(m.g)}g</text>}
          </g>
        );
      })}
      {left > 0 && <rect x={x} y={8} width={Math.max(left * s - 2, 2)} height={26} rx={6} fill="none" stroke={C.track} strokeDasharray="3 3" strokeWidth={1.5} />}
      <line x1={goal * s - 1} x2={goal * s - 1} y1={2} y2={40} stroke={C.gold} strokeWidth={2.5} />
      <text x={0} y={54} fontSize={10} fill={C.muted}>{fmt(total)} g so far</text>
      <text x={W} y={54} fontSize={10} textAnchor="end" fill={C.goldInk}>{left > 0 ? `${fmt(left)} g to go` : "goal reached"}</text>
    </Svg>
  );
}

/** Macro plate: share of calories from carbs, protein, fat. */
export function MacroPlate({ carbs, protein, fat, size = 112 }: { carbs: number; protein: number; fat: number; size?: number }) {
  const kc = carbs * 4, kp = protein * 4, kf = fat * 9, tot = kc + kp + kf || 1;
  const parts = [
    { p: kc / tot, c: C.sage, n: "Carbs" },
    { p: kp / tot, c: C.gold, n: "Protein" },
    { p: kf / tot, c: C.moss, n: "Fat" },
  ];
  const R = 26, circ = 2 * Math.PI * R;
  let off = 0;
  return (
    <svg viewBox="-34 -34 68 68" width={size} height={size} role="img" aria-label={`Calories from ${parts.map((p) => `${p.n.toLowerCase()} ${Math.round(p.p * 100)}%`).join(", ")}`}>
      <title>Macro split</title>
      {parts.map((p) => {
        const el = (
          <circle key={p.n} r={R} fill="none" stroke={p.c} strokeWidth={12} strokeDasharray={`${Math.max(circ * p.p - 1.5, 0).toFixed(1)} ${circ.toFixed(1)}`} strokeDashoffset={(-off).toFixed(1)} transform="rotate(-90)" />
        );
        off += circ * p.p;
        return el;
      })}
      <text y={4} fontSize={10} textAnchor="middle" fill={C.ink} className="num">{fmt(tot)}</text>
      <text y={13} fontSize={6} textAnchor="middle" fill={C.muted}>kcal</text>
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Vitals
// ---------------------------------------------------------------------------
export type TimePoint = { t: number; v: number }; // t = hours since local midnight (fractional)

/** CGM curve inside the sage target band, meals marked as gold dots with a letter. */
export function GlucoseCurve({
  points, meals = [], from = 6, to = 22, band = [70, 140], height = 120, animate = false,
}: { points: TimePoint[]; meals?: { t: number; label: string }[]; from?: number; to?: number; band?: [number, number]; height?: number; animate?: boolean }) {
  const [ref, W] = useW();
  const H = height, lo = 50, hi = Math.max(200, ...points.map((p) => p.v + 10));
  const xs = (t: number) => 24 + ((t - from) / (to - from)) * (W - 28);
  const vis = points.filter((p) => p.t >= from && p.t <= to);
  const line = vis.map((p) => `${xs(p.t).toFixed(1)},${yy(p.v, H, lo, hi).toFixed(1)}`).join(" ");
  const peak = vis.reduce((a, p) => (p.v > a.v ? p : a), vis[0] ?? { t: 0, v: 0 });
  const last = vis[vis.length - 1];
  const yb1 = yy(band[1], H, lo, hi), yb0 = yy(band[0], H, lo, hi);
  return (
    <Svg svgRef={ref} w={W} h={H + 16} label={`Blood sugar from ${from}:00 to ${to}:00. Target band ${band[0]} to ${band[1]} mg/dL. Highest ${peak?.v ?? "—"}, latest ${last?.v ?? "—"} mg/dL.`}>
      <rect x={24} y={yb1} width={W - 24} height={yb0 - yb1} fill={C.mist} rx={4} />
      <text x={20} y={yb1 + 3} fontSize={9} textAnchor="end" fill={C.muted}>{band[1]}</text>
      <text x={20} y={yb0 + 3} fontSize={9} textAnchor="end" fill={C.muted}>{band[0]}</text>
      <text x={W - 4} y={yb1 + 11} fontSize={9} textAnchor="end" fill={C.sage}>target range</text>
      {vis.length > 1 && (
        <polyline
          className={animate ? "curve-draw" : undefined}
          style={animate ? { ["--len" as string]: 900 } : undefined}
          fill="none" stroke={C.sage} strokeWidth={2.2} strokeLinejoin="round" strokeLinecap="round" points={line}
        />
      )}
      {meals.filter((m) => m.t >= from && m.t <= to).map((m, i) => (
        <g key={i} transform={`translate(${xs(m.t)} ${H - 7})`}>
          <circle r={7} fill={C.gold} />
          <text y={3.5} fontSize={8} textAnchor="middle" fill={C.ink} fontWeight={600}>{m.label}</text>
        </g>
      ))}
      {last && <circle cx={xs(last.t)} cy={yy(last.v, H, lo, hi)} r={4} fill={C.sage} stroke="#fff" strokeWidth={1.5} />}
      {[from, (from + to) / 2, to].map((h) => (
        <text key={h} x={xs(h)} y={H + 13} fontSize={9} textAnchor="middle" fill={C.muted}>{clock(h)}</text>
      ))}
    </Svg>
  );
}

function clock(h: number) {
  const hh = Math.floor(h) % 24, ap = hh < 12 ? "am" : "pm", d = hh % 12 || 12;
  return `${d} ${ap}`;
}

/** Time in range as one bar: in range (moss), above (gold, hatched), below (rust). Each part labelled. */
export function TimeInRange({ inRange, above, below }: { inRange: number; above: number; below: number }) {
  const [ref, W] = useW();
  const s = W / 100;
  return (
    <Svg svgRef={ref} w={W} h={42} label={`Time in range ${inRange}%, above ${above}%, below ${below}%`}>
      <defs>
        <pattern id="hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="5" height="5" fill={C.gold} />
          <line x1="0" y1="0" x2="0" y2="5" stroke="#fff" strokeOpacity=".45" strokeWidth="2" />
        </pattern>
      </defs>
      <rect x={0} y={4} width={inRange * s} height={14} rx={4} fill={C.moss} />
      {above > 0 && <rect x={inRange * s} y={4} width={above * s} height={14} fill="url(#hatch)" />}
      {below > 0 && <rect x={(inRange + above) * s} y={4} width={below * s} height={14} fill={C.alert} />}
      <text x={0} y={36} fontSize={10} fill={C.ink}>{inRange}% in range</text>
      <text x={W / 2} y={36} fontSize={10} textAnchor="middle" fill={C.goldInk}>{above}% above</text>
      <text x={W} y={36} fontSize={10} textAnchor="end" fill={below ? C.alert : C.muted}>{below}% below</text>
    </Svg>
  );
}

/** Heart rate low–high range per bucket; resting rate as a dashed line with a dot. */
export function HeartRange({ buckets, resting, height = 96 }: { buckets: { label: string; min: number; max: number }[]; resting: number; height?: number }) {
  const [ref, W] = useW();
  const H = height, lo = 40, hi = Math.max(140, ...buckets.map((b) => b.max + 5)), bw = (W - 20) / Math.max(buckets.length, 1);
  const top = buckets.reduce((a, b) => (b.max > a.max ? b : a), buckets[0] ?? { label: "", min: 0, max: 0 });
  return (
    <Svg svgRef={ref} w={W} h={H + 14} label={`Heart rate by ${buckets.length > 12 ? "hour" : "period"}, resting ${resting} bpm, highest ${top.max} bpm at ${top.label}`}>
      <line x1={20} x2={W} y1={yy(resting, H, lo, hi)} y2={yy(resting, H, lo, hi)} stroke={C.gold} strokeDasharray="3 3" strokeWidth={1.5} />
      <circle cx={8} cy={yy(resting, H, lo, hi)} r={4} fill={C.sage} />
      {buckets.map((b, i) => (
        <rect key={i} x={20 + i * bw + bw * 0.2} y={yy(b.max, H, lo, hi)} width={bw * 0.6} height={Math.max(yy(b.min, H, lo, hi) - yy(b.max, H, lo, hi), 3)} rx={3} fill={b.max > 110 ? C.gold : C.moss} />
      ))}
      <text x={22} y={yy(resting, H, lo, hi) + 12} fontSize={9} fill={C.muted}>resting {resting}</text>
      {buckets.length > 0 && <text x={20} y={H + 12} fontSize={9} fill={C.muted}>{buckets[0].label}</text>}
      {buckets.length > 1 && <text x={W} y={H + 12} fontSize={9} textAnchor="end" fill={C.muted}>{buckets[buckets.length - 1].label}</text>}
    </Svg>
  );
}

/** BP readings as dots on calm-to-high zone bands, each labelled sys/dia. */
export function BpZones({ readings, height = 110 }: { readings: { sys: number; dia: number; label?: string }[]; height?: number }) {
  const [ref, W] = useW();
  const H = height, lo = 95, hi = Math.max(160, ...readings.map((r) => r.sys + 8));
  const zones: [number, number, string, string][] = [
    [lo, 120, C.mist, "normal"],
    [120, 130, C.warnBg, "elevated"],
    [130, 140, C.alertBg, "high"],
    [140, hi, "#EDCBBE", "high, stage 2"],
  ];
  const left = 64, step = (W - left - 24) / Math.max(readings.length - 1, 1);
  return (
    <Svg svgRef={ref} w={W} h={H + 14} label={`Blood pressure, last ${readings.length} readings: ${readings.map((r) => `${r.sys}/${r.dia}`).join(", ")}`}>
      {zones.map(([a, b, c, n]) => (
        <g key={n}>
          <rect x={0} y={yy(b, H, lo, hi, 0)} width={W} height={yy(a, H, lo, hi, 0) - yy(b, H, lo, hi, 0)} fill={c} rx={2} />
          <text x={6} y={yy(b, H, lo, hi, 0) + 11} fontSize={9} fill={C.muted}>{n}</text>
        </g>
      ))}
      {readings.map((r, i) => {
        const x = readings.length === 1 ? (left + W) / 2 : left + 12 + i * step, y = yy(r.sys, H, lo, hi, 0);
        const showLabel = r.label && r.label !== readings[i - 1]?.label;
        return (
          <g key={i}>
            <circle cx={x} cy={y} r={5} fill={C.sage} />
            <text x={x} y={y - 8} fontSize={9} textAnchor="middle" fill={C.ink} className="num">{r.sys}/{r.dia}</text>
            {showLabel && <text x={x} y={H + 12} fontSize={9} textAnchor="middle" fill={C.muted}>{r.label}</text>}
          </g>
        );
      })}
    </Svg>
  );
}

/** Sleep stages as steps through the night. Each level is labelled, so colour is a second cue. */
export const STAGE_ORDER = ["awake", "rem", "light", "deep"] as const;
export type Stage = (typeof STAGE_ORDER)[number];
const STAGE_COLOR: Record<Stage, string> = { awake: C.gold, rem: C.leaf, light: C.moss, deep: C.sage };
const STAGE_NAME: Record<Stage, string> = { awake: "Awake", rem: "REM", light: "Light", deep: "Deep" };

export function Hypnogram({ segments, start, end, height = 100 }: { segments: { stage: Stage; min: number }[]; start: string; end: string; height?: number }) {
  const [ref, W] = useW();
  const row = (height - 16) / 4, left = 40, tot = segments.reduce((a, s) => a + s.min, 0) || 1;
  const byStage = STAGE_ORDER.map((s) => ({ s, m: segments.filter((x) => x.stage === s).reduce((a, x) => a + x.min, 0) }));
  const xs = starts(segments.map((seg) => (seg.min / tot) * (W - left)), left);
  return (
    <Svg svgRef={ref} w={W} h={height} label={`Sleep stages from ${start} to ${end}: ${byStage.map((b) => `${STAGE_NAME[b.s]} ${Math.round(b.m)} minutes`).join(", ")}`}>
      {STAGE_ORDER.map((s, i) => (
        <text key={s} x={0} y={i * row + row / 2 + 4} fontSize={9} fill={C.muted}>{STAGE_NAME[s]}</text>
      ))}
      {segments.map((seg, i) => {
        const w = (seg.min / tot) * (W - left), lvl = STAGE_ORDER.indexOf(seg.stage);
        return <rect key={i} x={xs[i]} y={lvl * row + 3} width={Math.max(w - 1, 1)} height={row - 6} rx={3} fill={STAGE_COLOR[seg.stage]} />;
      })}
      <text x={left} y={height - 2} fontSize={9} fill={C.muted}>{start}</text>
      <text x={W} y={height - 2} fontSize={9} textAnchor="end" fill={C.muted}>{end}</text>
    </Svg>
  );
}

/** A line inside a shaded usual range, each point a dot. Used for respiration and HRV. */
export function BandLine({ values, labels, band, unit, height = 90, decimals = 1, color = C.moss }: { values: number[]; labels: string[]; band: [number, number]; unit: string; height?: number; decimals?: number; color?: string }) {
  const [ref, W] = useW();
  const H = height;
  const lo = Math.min(band[0] - 2, ...values) - 1, hi = Math.max(band[1] + 2, ...values) + 1;
  const xs = (i: number) => 14 + (i * (W - 28)) / Math.max(values.length - 1, 1);
  return (
    <Svg svgRef={ref} w={W} h={H + 14} label={`${unit}: ${values.map((v, i) => `${labels[i]} ${v.toFixed(decimals)}`).join(", ")}. Usual range ${band[0]} to ${band[1]}.`}>
      <rect x={0} y={yy(band[1], H, lo, hi)} width={W} height={yy(band[0], H, lo, hi) - yy(band[1], H, lo, hi)} fill={C.mist} rx={4} />
      <text x={W - 4} y={yy(band[1], H, lo, hi) + 11} fontSize={9} textAnchor="end" fill={C.sage}>usual {band[0]}–{band[1]}</text>
      <polyline fill="none" stroke={color} strokeWidth={2.2} strokeLinejoin="round" points={values.map((v, i) => `${xs(i)},${yy(v, H, lo, hi)}`).join(" ")} />
      {values.map((v, i) => (
        <g key={i}>
          <circle cx={xs(i)} cy={yy(v, H, lo, hi)} r={4} fill={C.sage} />
          <text x={xs(i)} y={H + 12} fontSize={9} textAnchor="middle" fill={C.muted}>{labels[i]}</text>
        </g>
      ))}
    </Svg>
  );
}

/** Small trend line for tiles. Optional band shows the safe range. */
export function Sparkline({ values, band, lo, hi, color = C.sage, label }: { values: number[]; band?: [number, number]; lo?: number; hi?: number; color?: string; label: string }) {
  const W = 100, H = 26;
  if (values.length < 2) return <Svg w={W} h={H} label={`${label}: not enough data yet`}><line x1={0} x2={W} y1={H / 2} y2={H / 2} stroke={C.track} strokeDasharray="3 3" /></Svg>;
  const l = lo ?? Math.min(...values, band?.[0] ?? Infinity) - 2, h = hi ?? Math.max(...values, band?.[1] ?? -Infinity) + 2;
  return (
    <Svg w={W} h={H} label={label}>
      {band && <rect x={0} y={yy(band[1], H, l, h)} width={W} height={yy(band[0], H, l, h) - yy(band[1], H, l, h)} fill={C.mist} />}
      <polyline fill="none" stroke={color} strokeWidth={1.8} strokeLinejoin="round" points={pts(values, W, H, l, h)} />
    </Svg>
  );
}

/** Weight trend line. Never a red "fail". */
export function WeightTrend({ values, labels }: { values: number[]; labels: string[] }) {
  const [ref, W] = useW();
  const H = 80, lo = Math.min(...values) - 0.6, hi = Math.max(...values) + 0.6;
  const first = values[0], last = values[values.length - 1], d = last - first;
  return (
    <Svg svgRef={ref} w={W} h={H + 14} label={`Weight over ${values.length} check-ins, from ${first} to ${last} kg (${d >= 0 ? "+" : ""}${d.toFixed(1)} kg)`}>
      <polyline fill="none" stroke={C.sage} strokeWidth={2.2} strokeLinejoin="round" points={pts(values, W, H, lo, hi, 10)} />
      {values.map((v, i) => (
        <circle key={i} cx={10 + (i * (W - 20)) / Math.max(values.length - 1, 1)} cy={yy(v, H, lo, hi, 10)} r={3} fill={C.sage} />
      ))}
      <text x={10} y={H + 12} fontSize={9} fill={C.muted}>{labels[0]}</text>
      <text x={W - 10} y={H + 12} fontSize={9} textAnchor="end" fill={C.muted}>{labels[labels.length - 1]}</text>
    </Svg>
  );
}

/** BMI gauge from 15 to 35 with labelled bands and a needle. */
export function BmiGauge({ bmi, size = 150 }: { bmi: number; size?: number }) {
  const lo = 15, hi = 35, R = 44;
  const ang = (v: number) => Math.PI * (1 - (Math.min(Math.max(v, lo), hi) - lo) / (hi - lo));
  const pt = (v: number, r = R) => [r * Math.cos(ang(v)), -r * Math.sin(ang(v))] as const;
  const arc = (a: number, b: number, color: string) => {
    const [x1, y1] = pt(a), [x2, y2] = pt(b);
    return <path d={`M${x1.toFixed(1)} ${y1.toFixed(1)}A${R} ${R} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`} stroke={color} strokeWidth={11} fill="none" />;
  };
  const [nx, ny] = pt(bmi, R - 4);
  const band = bmi < 18.5 ? "below the healthy range" : bmi < 23 ? "in the healthy range" : bmi < 25 ? "a little above the healthy range" : "above the healthy range";
  return (
    <svg viewBox="-56 -54 112 72" width={size} role="img" aria-label={`BMI ${bmi.toFixed(1)}, ${band} (Asian cut-offs 18.5 and 23)`}>
      <title>BMI gauge</title>
      {arc(lo, 18.5, "#C9D8C2")}
      {arc(18.5, 23, C.moss)}
      {arc(23, 25, C.gold)}
      {arc(25, hi, "#D9B38A")}
      <line x1={0} y1={0} x2={nx} y2={ny} stroke={C.sage} strokeWidth={3} strokeLinecap="round" />
      <circle r={4} fill={C.sage} />
      <text y={14} fontSize={10} textAnchor="middle" fill={C.ink} className="num">BMI {bmi.toFixed(1)}</text>
    </svg>
  );
}

export function Legend({ items }: { items: { color: string; label: string; shape?: "dot" | "line" | "band" }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-2xs text-muted">
      {items.map((i) => (
        <li key={i.label} className="inline-flex items-center gap-1.5">
          <span aria-hidden className={i.shape === "line" ? "h-0.5 w-4" : i.shape === "band" ? "h-2.5 w-4 rounded-sm" : "size-2.5 rounded-full"} style={{ background: i.color }} />
          {i.label}
        </li>
      ))}
    </ul>
  );
}

/**
 * One reading placed on labelled zones, e.g. glucose 70–140 "in range".
 * Zones are named in text under the bar; the marker carries the number.
 */
export function ZoneBar({ value, min, max, zones, unit }: {
  value: number; min: number; max: number; unit: string;
  zones: { to: number; label: string; color: string }[];
}) {
  const [ref, W] = useW();
  const x = (v: number) => ((Math.min(Math.max(v, min), max) - min) / (max - min)) * W;
  const segs = zones.map((z, i) => ({ ...z, from: i ? zones[i - 1].to : min }));
  const vx = x(value);
  const hit = segs.find((s) => value < s.to) ?? segs[segs.length - 1];
  return (
    <Svg svgRef={ref} w={W} h={58} label={`${value} ${unit}, in the ${hit.label} zone`}>
      {segs.map((s) => (
        <g key={s.label}>
          <rect x={x(s.from)} y={18} width={Math.max(0, x(s.to) - x(s.from)) - 1} height={12} fill={s.color} />
          <text x={(x(s.from) + x(s.to)) / 2} y={46} fontSize={10} textAnchor="middle" fill={C.ink}>{s.label}</text>
        </g>
      ))}
      <line x1={vx} x2={vx} y1={12} y2={34} stroke={C.sage} strokeWidth={2.5} />
      <text x={Math.min(Math.max(vx, 16), W - 16)} y={9} fontSize={11} fontWeight={600} textAnchor="middle" fill={C.sage}>{value}</text>
    </Svg>
  );
}

/** A day from 05:00 to midnight with a tick for each reminder time. */
export function TimeTicks({ times, color = C.sage, label }: { times: string[]; color?: string; label: string }) {
  const [ref, W] = useW();
  const start = 5 * 60, end = 24 * 60;
  const x = (hhmm: string) => {
    const [h, m] = hhmm.split(":").map(Number);
    const t = Math.min(Math.max(h * 60 + m, start), end);
    return 4 + ((t - start) / (end - start)) * (W - 8);
  };
  return (
    <Svg svgRef={ref} w={W} h={30} label={label}>
      <line x1={4} x2={W - 4} y1={10} y2={10} stroke={C.track} strokeWidth={4} strokeLinecap="round" />
      {times.map((t) => <rect key={t} x={x(t) - 1.5} y={3} width={3} height={14} rx={1.5} fill={color} />)}
      {["06:00", "12:00", "18:00", "23:00"].map((t) => (
        <text key={t} x={x(t)} y={28} fontSize={9} textAnchor="middle" fill={C.muted}>{t === "23:00" ? "11 pm" : t === "12:00" ? "noon" : t === "06:00" ? "6 am" : "6 pm"}</text>
      ))}
    </Svg>
  );
}
