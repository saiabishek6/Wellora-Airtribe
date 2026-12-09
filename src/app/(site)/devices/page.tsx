import type { Metadata } from "next";
import { ProsePage } from "@/components/site/Prose";

export const metadata: Metadata = {
  title: "Devices",
  description: "Watches, phones, glucose sensors, BP cuffs and scales: where each Wellora number comes from and how devices connect.",
};

const ROWS = [
  ["Steps, heart rate, HRV", "Phone sensors, smartwatch", "Apple Health or Health Connect, through the Wellora phone app"],
  ["Sleep stages, breathing rate", "Apple Watch, Fitbit, Garmin, Oura", "Apple Health or Health Connect"],
  ["Blood sugar", "CGM: Dexcom, FreeStyle Libre", "Dexcom API; Libre through a data partner. Or log meter readings by hand"],
  ["Blood pressure", "Connected cuff", "The cuff maker's app or a data partner. Or log readings by hand"],
  ["Weight", "Smart scale", "Apple Health or Health Connect, or log it by hand"],
  ["Meals, protein, water", "You", "A photo read by Claude, or a quick entry"],
];

export default function Devices() {
  return (
    <ProsePage title="Devices" lede="Wellora works with what you already own. Every source sends readings to the same place, so your rings and charts look the same whichever watch or sensor you use.">
      <table>
        <thead><tr><th scope="col">Data</th><th scope="col">Comes from</th><th scope="col">Connects through</th></tr></thead>
        <tbody>{ROWS.map(([a, b, c]) => <tr key={a}><td className="font-medium">{a}</td><td>{b}</td><td>{c}</td></tr>)}</tbody>
      </table>

      <h2>What a phone can&apos;t do</h2>
      <p>A phone camera cannot measure blood pressure or blood sugar reliably, so Wellora never pretends to. Those numbers come from a cuff, a meter or a sensor.</p>

      <h2>Where things stand</h2>
      <p>Apple Health and Health Connect need the native Wellora phone app, which comes next. Until then, a sample watch, glucose sensor, cuff and scale send realistic readings through the same connection a real device will use, and you can log any reading by hand from the Log screen.</p>

      <h2>For developers</h2>
      <p>Each device gets its own key from <strong>Me, then Devices</strong>. Readings are sent as JSON:</p>
      <pre tabIndex={0} aria-label="Example request" className="overflow-x-auto rounded-2xl bg-sage p-5 text-sm leading-relaxed text-cream"><code>{`POST /api/readings
Authorization: Bearer wlr_dev_…

{ "readings": [
  { "type": "glucose", "value": 6.1, "unit": "mmol/L",
    "taken_at": "2026-12-09T08:15:00+05:30" },
  { "type": "bp_sys", "value": 124, "unit": "mmHg",
    "taken_at": "2026-12-09T07:30:00+05:30" }
] }`}</code></pre>
      <p>Units are converted on arrival, impossible values are rejected, and the same reading sent twice is stored once.</p>
    </ProsePage>
  );
}
