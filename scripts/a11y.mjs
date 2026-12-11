/**
 * Axe accessibility scan of the public site and the signed-in app.
 *
 *   npm run check:a11y
 *
 * Scans the public site, then signs in as the local demo user (priya@wellora.test,
 * from `npm run setup:local`) and scans the app. Sign-in asks the LOCAL Supabase
 * for a one-time code with the secret key in .env.local; nothing is typed by hand.
 * Runs at 390px and 1440px against WCAG 2.2 AA plus best practices.
 */
import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";
import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";

const env = Object.fromEntries(readFileSync(".env.local", "utf8").split(/\r?\n/).filter((l) => l.includes("=")).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim()]));
const DEMO = process.env.WELLORA_DEMO_EMAIL ?? "priya@wellora.test";
const local = /127\.0\.0\.1|localhost/.test(env.NEXT_PUBLIC_SUPABASE_URL ?? "");

const BASE = process.env.WELLORA_URL ?? "http://localhost:3000";
const SITE = ["/", "/conditions", "/conditions/pcos", "/conditions/diabetes", "/conditions/high-blood-pressure", "/conditions/hypothyroid",
  "/conditions/chronic-stress", "/conditions/ibs", "/conditions/insomnia", "/conditions/food-allergies", "/devices", "/pricing", "/privacy", "/disclaimer", "/login"];
const APP = ["/app/today", "/app/move", "/app/nourish", "/app/vitals", "/app/rest", "/app/log", "/app/log?tab=bp", "/app/log?tab=water",
  "/app/coach", "/app/plan", "/app/reminders", "/app/me", "/app/me/report", "/app/admin"];
const WIDTHS = [390, 1440];

async function signIn(page) {
  if (!local) { console.log("Skipping app pages: sign-in helper runs against local Supabase only."); return false; }
  const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
  await page.goto(BASE + "/login");
  await page.getByLabel("Email").fill(DEMO);
  await page.getByRole("button", { name: "Send code" }).click();
  await page.getByLabel("6-digit code").waitFor();
  const { data, error } = await admin.auth.admin.generateLink({ type: "magiclink", email: DEMO });
  if (error) throw error;
  await page.getByLabel("6-digit code").fill(data.properties.email_otp);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(/\/app\//, { timeout: 15000 });
  return true;
}

// Uses Playwright's own Chromium; falls back to installed Chrome if that build isn't downloaded.
const browser = await chromium.launch().catch(() => chromium.launch({ channel: "chrome" }));
let failures = 0;
let state;

for (const width of WIDTHS) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: "reduce", storageState: state });
  const page = await ctx.newPage();
  const signedIn = state ? true : await signIn(page);
  if (signedIn && !state) state = await ctx.storageState();
  for (const path of [...SITE, ...(signedIn ? APP : [])]) {
    await page.goto(BASE + path, { waitUntil: "networkidle" });
    await page.waitForTimeout(800);
    if (path.startsWith("/app") && new URL(page.url()).pathname === "/login") {
      console.log(`  ${width}px ${path}: redirected to sign-in (cookie expired?)`);
      failures++;
      continue;
    }
    const res = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"]).analyze();
    const v = res.violations;
    failures += v.length;
    console.log(`${v.length ? "FAIL" : "ok  "} ${width}px ${path}${v.length ? `  (${v.length})` : ""}`);
    for (const x of v) {
      console.log(`     - ${x.id} [${x.impact}] ${x.help}`);
      for (const n of x.nodes.slice(0, 4)) console.log(`         ${n.target.join(" ")}  ${n.failureSummary?.split("\n")[1]?.trim() ?? ""}`);
    }
  }
  await ctx.close();
}
await browser.close();
console.log(failures ? `\n${failures} issue(s)` : "\nNo Axe violations.");
process.exit(failures ? 1 : 0);
