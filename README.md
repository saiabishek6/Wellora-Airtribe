# Wellora

**Your Health, Rebalanced.** A personal health app built around PCOS, diabetes, high blood pressure, hypothyroid, chronic stress, IBS, insomnia and food allergies. It has three parts, all from one codebase:

- **The public website**: home, a page per condition, devices, pricing, privacy and a medical disclaimer.
- **The app**: Today, Move, Nourish, Vitals, Rest, Log, Coach, Plan, Reminders and Me, with a printable doctor report.
- **An admin console** at `/app/admin` for the emails in `ADMIN_EMAILS`: doctor sign-off and editing of condition rules, device sync health, and AI replies the safety rules flagged.
- **An installable phone app (PWA)**: add it to your home screen and reminders arrive as push notifications.

Stack: Next.js 16 (App Router), React 19, TypeScript, Tailwind 4, Supabase (Postgres, Auth, Storage, pg_cron, Vault) and the Anthropic API.

---

## 1. Run it locally

You need Node 22 or later and Docker Desktop (for local Supabase).

```bash
npm install
npm run setup:local      # starts local Supabase and fills .env.local (everything except the Anthropic key)
npm run dev              # http://localhost:3000
```

`setup:local` does four things:
- runs `supabase start`, which applies the migrations in `supabase/migrations`;
- writes the local Supabase URL and keys into `.env.local`;
- generates a VAPID key pair and a cron secret on your machine;
- stores the app URL and cron secret in the local Vault, so pg_cron can call the reminder job.

It prints no secret values.

**Sign in:**
1. Open http://localhost:3000/login and enter any email address.
2. Local Supabase doesn't send real email. Read the 6-digit code in Mailpit at http://127.0.0.1:54324.
3. Finish setup.
4. In **Me**, choose **Connect sample devices**. This gives you 14 days of watch, CGM, cuff and scale readings, sent through the real device endpoint.

**Useful local addresses:**

| What | Where |
| --- | --- |
| App | http://localhost:3000 |
| Supabase Studio | http://127.0.0.1:54323 |
| Mailpit (sign-in codes) | http://127.0.0.1:54324 |
| Postgres | `postgresql://postgres:postgres@127.0.0.1:54322/postgres` |

### Without an Anthropic key

The app works fully without one. Every AI feature shows an honest **"AI not connected"** state and never returns canned replies. That covers meal photos, the plan, the weekly insight, the Coach and reminder wording:
- Meal photos fall back to manual entry.
- Reminders use fixed wording.
- Coach answers that the rules engine handles still work: emergencies point you to 112 and medicine questions point you to your doctor.

## 2. Keys: what goes where

Copy `.env.example` to `.env.local`. Locally, `npm run setup:local` fills everything except `ANTHROPIC_API_KEY`. **Never commit `.env.local`.**

| Variable | Where to get it | Exposed to browser? |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase Dashboard → Project Settings → API → Project URL | yes |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase → Project Settings → API keys → **Publishable key** (`sb_publishable_…`) | yes, safe |
| `SUPABASE_SECRET_KEY` | Supabase → Project Settings → API keys → **Secret key** (`sb_secret_…`) | **no, server only** |
| `ANTHROPIC_API_KEY` | console.anthropic.com → API keys (`sk-ant-…`) | **no, server only** |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | Run `npx web-push generate-vapid-keys` once and keep them as a pair | public key only |
| `VAPID_SUBJECT` | `mailto:` plus a contact address for push services | no |
| `CRON_SECRET` | Any long random string, e.g. `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` | no |
| `NEXT_PUBLIC_SITE_URL` | The app's public URL (`http://localhost:3000` locally) | yes |
| `ADMIN_EMAILS` | Comma-separated sign-in emails allowed into the admin console | no |

After adding `ANTHROPIC_API_KEY`, restart `npm run dev`.

**Models used:**
- `claude-haiku-5-5`: meal photos and reminder wording.
- `claude-sonnet-5-5`: plans, the weekly insight and the Coach.

All Claude calls go through server routes under `src/app/api/`. The browser never sees the key.

## 3. Deploy (Vercel + hosted Supabase)

**1. Create the Supabase project** at supabase.com, then link and push the schema:

```bash
npx supabase login
npx supabase link --project-ref <your-project-ref>
npx supabase db push
```

**2. Configure Supabase Auth.** In Authentication → URL Configuration:
- Set **Site URL** to your Vercel URL.
- Add `https://<your-domain>/**` to **Redirect URLs**.

The email template should include `{{ .Token }}`, because sign-in uses a 6-digit code.

**3. Point the reminder cron at the app.** In the Supabase SQL editor, run this once (use the same `CRON_SECRET` value you give Vercel):

```sql
select vault.create_secret('https://<your-domain>', 'wellora_app_url');
select vault.create_secret('<CRON_SECRET>', 'wellora_cron_secret');
```

pg_cron then calls `POST /api/cron/reminders` every 15 minutes. If the secrets are missing, the job logs a line and skips.

**4. Deploy on Vercel.** Import the repository in Vercel and add every variable from the table above to Production and Preview. Set `NEXT_PUBLIC_SITE_URL` to the production URL, then deploy.

**5. Check it:**
- Sign in.
- Turn on reminders in **Reminders**, then send a test notification.
- Connect sample devices in **Me**.
- Log a meal photo to confirm Claude responds.

Push notifications need HTTPS. Vercel provides it, and so does `localhost`. On iPhone, push works only after the site is added to the Home Screen (iOS 16.4 or later).

## 4. Device endpoint

Watches, CGMs, cuffs, scales, or a bridge app reading HealthKit, Health Connect or Dexcom, all send readings to one endpoint. Create a device key in **Me → Devices**. The key is shown once.

```http
POST /api/readings
Authorization: Bearer wlr_dev_…
Content-Type: application/json

{ "readings": [
  { "type": "glucose", "value": 6.1, "unit": "mmol/L", "taken_at": "2026-12-09T08:15:00+05:30" },
  { "type": "bp_sys",  "value": 124, "unit": "mmHg",   "taken_at": "2026-12-09T07:30:00+05:30" },
  { "type": "bp_dia",  "value": 82,  "unit": "mmHg",   "taken_at": "2026-12-09T07:30:00+05:30" },
  { "type": "sleep_stage", "value": 42, "unit": "min", "taken_at": "2026-12-09T01:10:00+05:30", "meta": { "stage": "deep" } }
] }
```

| Field | Rules |
| --- | --- |
| `type` | `steps`, `hr`, `hrv`, `resp`, `glucose`, `bp_sys`, `bp_dia`, `sleep_stage`, `weight`, `spo2` |
| `value` | A number. Impossible values (glucose outside 20–600 mg/dL, for example) are rejected one by one |
| `unit` | Optional. Converted on arrival: mmol/L → mg/dL, lb → kg, seconds → minutes for sleep |
| `taken_at` | ISO 8601 with a timezone offset |
| `duration_min`, `meta` | Optional. Sleep stages use `meta.stage`: `awake`, `rem`, `light` or `deep` |

- **Limits:** 1 to 5,000 readings per request.
- **Duplicates:** rows are upserted, so a bridge can resend the same time window safely.
- **Response:** `{ accepted, rejected, flags }`. `flags` lists any readings the rules engine marked as worth a look, such as a blood pressure in the high zone.
- **Auth:** a signed-in browser session can post too, which is how the Log screen saves manual readings.

## 5. How safety works

`src/lib/rules.ts` is the rules engine. It runs before and after every AI call:
- **Routing:** emergencies go to "call 112", and medicine changes go to "ask your doctor", without calling the AI.
- **Allergens:** checked with Indian names too (moongphali, kaju, ghee). A suggestion that contains one is removed.
- **Thresholds:** blood pressure and glucose zones.
- **Per-condition meal limits.**

Condition rules are starting wellness guidance, marked **pending doctor review** wherever they appear. The AI receives numbers only, never the user's name or email.

## 6. Admin console

Open **Me → Admin console** (shown only to admins), or go to `/app/admin`. Anyone not on `ADMIN_EMAILS` gets a 404. Every read and write runs on the server after that check.

- **Condition rules:** each rule shows **Pending doctor review** until you record a doctor's name and the date. Changing a rule's value clears its sign-off. The Plan screen and the AI read these rules live. The safety thresholds (BP and glucose zones) are enforced in `src/lib/rules.ts`, so they can be signed off here but not edited.
- **Device sync health:** every connected device, when it last synced, and how many readings it sent in the last 24 hours.
- **Flagged AI replies:** output the rules engine changed or blocked, such as an allergen in a meal or plan.

## 7. Checks

```bash
npm run lint
npx tsc --noEmit
npm run check:rls     # user B cannot read or change user A's rows (local stack, throwaway users)
npm run check:a11y    # Axe (WCAG 2.2 AA + best practice) on site and app pages at 390px and 1440px
```

`check:a11y` scans the public pages, then signs in to the app. It gets a one-time code from **local** Supabase with the secret key, so nothing is typed by hand. Set `WELLORA_DEMO_EMAIL` to an account that has finished setup on your machine; the default is `priya@wellora.test`. It uses Playwright's Chromium, or falls back to installed Chrome.

## 8. Layout

```
src/app/(site)/        public website
src/app/app/           the signed-in app (Today, Move, Nourish, Vitals, Rest, Log, Coach, Plan, Reminders, Me, Admin)
src/app/api/           server routes: readings, AI (meal photo, plan, insight, coach), push, cron, account
src/components/charts.tsx   every ring, bar and curve (hand-drawn SVG)
src/lib/rules.ts       the rules engine
src/lib/ai.ts          Claude client, structured outputs, "AI not connected" handling
supabase/migrations/   schema, row-level security, storage, pg_cron reminder job
public/sw.js           service worker for push notifications
```

---

Wellora supports healthy habits. It does not diagnose or treat any condition and is not a substitute for a doctor. Chart data in the website is fictional sample data.
