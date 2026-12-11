import type { Metadata } from "next";
import { ProsePage } from "@/components/site/Prose";

export const metadata: Metadata = { title: "Medical disclaimer", description: "Wellora supports healthy habits. It does not diagnose or treat any condition." };

export default function Disclaimer() {
  return (
    <ProsePage title="Medical disclaimer" lede="Wellora supports healthy habits. It is not a medical device and does not diagnose, treat or cure any condition." updated="9 December 2026">
      <h2>In an emergency</h2>
      <p>Call <strong>112</strong> or go to the nearest emergency department. Wellora is not monitored and cannot call for help. For mental health support, call Tele-MANAS on <strong>14416</strong>.</p>

      <h2>Medicines</h2>
      <p>Wellora never tells you to start, stop or change a medicine or dose. Questions like these are answered with a reminder to ask your doctor, and the doctor report is there to help that conversation.</p>

      <h2>Condition rules</h2>
      <p>Food focus, reminders and alert thresholds for each condition are starting wellness guidance based on common clinical recommendations. They are pending review by Wellora&apos;s partner doctors, and the app says so wherever they are used.</p>

      <h2>AI</h2>
      <p>Meal estimates, plans, insights and Coach answers are written by Claude, an AI model from Anthropic. They can be wrong. Portions from a photo are estimates; check them before you save. Every suggestion is checked against your allergy list, but always read labels yourself.</p>

      <h2>Questions</h2>
      <p>Write to <a href="mailto:saiabishek6@gmail.com">saiabishek6@gmail.com</a>. We can&apos;t give medical advice by email.</p>

      <h2>Readings</h2>
      <p>Charts show what your devices and entries report. A device can be wrong or out of date. If a reading worries you, check it again and speak to your doctor.</p>
    </ProsePage>
  );
}
