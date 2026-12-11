import type { Metadata } from "next";
import { ProsePage } from "@/components/site/Prose";

export const metadata: Metadata = { title: "Privacy", description: "What Wellora collects, why, who processes it, and how to download or delete it." };

export default function Privacy() {
  return (
    <ProsePage title="Privacy" lede="Health data is personal. This page says plainly what Wellora keeps, why, and how you stay in control." updated="11 December 2026">
      <h2>What we collect</h2>
      <ul>
        <li>Your profile: name, date of birth, sex, height, weight, diet type, wake and sleep times.</li>
        <li>Your conditions, allergies and any medicines you add.</li>
        <li>Readings from devices you connect, and anything you log: meals and meal photos, water, exercise, sleep, blood pressure, blood sugar, weight, pulse and breathing rate.</li>
        <li>The devices you allow to receive reminders.</li>
      </ul>

      <h2>Why</h2>
      <p>Only to draw your charts, shape your plan, send the reminders you set and make your doctor report. We do not sell your data or use it for advertising.</p>

      <h2>Who processes it</h2>
      <ul>
        <li><strong>Supabase</strong> stores your account and data, with row-level security so each account can read only its own rows.</li>
        <li><strong>Anthropic (Claude)</strong> reads meal photos and writes plans, insights and Coach answers. For those, Wellora sends the photo or a summary of your numbers for the last 7 days. Your name and email are not included.</li>
        <li>Your browser&apos;s push service delivers reminders. The message text is encrypted before it leaves Wellora.</li>
      </ul>

      <h2>Your controls</h2>
      <ul>
        <li><strong>Download:</strong> Me, then Your data, then Download my data gives you everything as a file.</li>
        <li><strong>Delete:</strong> Me, then Delete my account removes your profile, readings, meals, photos and reminders permanently.</li>
        <li><strong>Devices:</strong> disconnect any device from Me at any time.</li>
        <li><strong>Reminders:</strong> turn them off per device or per reminder.</li>
      </ul>

      <h2>India&apos;s DPDP Act</h2>
      <p>Wellora is being reviewed against the Digital Personal Data Protection Act, 2023 before public launch. The consent you give during sign-up names each purpose above. </p>

      <h2>Contact and grievances</h2>
      <p>For questions about your data, or to raise a complaint under the DPDP Act, write to our grievance officer:</p>
      <ul>
        <li><strong>Grievance officer:</strong> Christine Massey, <a href="mailto:christine.massey3579@gmail.com">christine.massey3579@gmail.com</a></li>
        <li><strong>Support:</strong> Sai Abishek, <a href="mailto:saiabishek6@gmail.com">saiabishek6@gmail.com</a></li>
      </ul>
    </ProsePage>
  );
}
