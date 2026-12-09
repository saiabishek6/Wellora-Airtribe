// Fills .env.local for local development from the running local Supabase stack.
// Generates the VAPID key pair and cron secret on this machine; prints no secret values.
// Leaves ANTHROPIC_API_KEY for you to paste.
import { execSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync, unlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import { generateVAPIDKeys } from "web-push";

const status = JSON.parse(execSync("npx supabase status -o json", { encoding: "utf8" }));
const pick = (...keys) => keys.map((k) => status[k]).find(Boolean);

const current = existsSync(".env.local") ? readFileSync(".env.local", "utf8") : "";
const has = (k) => new RegExp(`^${k}=.+$`, "m").test(current);
const vapid = generateVAPIDKeys();

const values = {
  NEXT_PUBLIC_SUPABASE_URL: pick("API_URL", "api_url"),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: pick("PUBLISHABLE_KEY", "ANON_KEY"),
  SUPABASE_SECRET_KEY: pick("SECRET_KEY", "SERVICE_ROLE_KEY"),
  NEXT_PUBLIC_VAPID_PUBLIC_KEY: vapid.publicKey,
  VAPID_PRIVATE_KEY: vapid.privateKey,
  VAPID_SUBJECT: "mailto:dev@wellora.test",
  CRON_SECRET: randomBytes(32).toString("hex"),
  NEXT_PUBLIC_SITE_URL: "http://localhost:3000",
};

let out = current;
const filled = [];
for (const [k, v] of Object.entries(values)) {
  if (!v || has(k)) continue;
  // VAPID keys must stay a pair: only write them together.
  if (k.includes("VAPID_P") && (has("NEXT_PUBLIC_VAPID_PUBLIC_KEY") || has("VAPID_PRIVATE_KEY"))) continue;
  const line = `${k}=${v}`;
  out = new RegExp(`^${k}=.*$`, "m").test(out) ? out.replace(new RegExp(`^${k}=.*$`, "m"), line) : `${out.trimEnd()}\n${line}\n`;
  filled.push(k);
}
if (!/^ANTHROPIC_API_KEY=/m.test(out)) out = `${out.trimEnd()}\nANTHROPIC_API_KEY=\n`;
writeFileSync(".env.local", out.trimStart());

// Tell the local database where to send the reminder cron.
const cron = (out.match(/^CRON_SECRET=(.+)$/m) || [])[1];
const dbUrl = pick("DB_URL", "db_url");
if (cron && dbUrl) {
  // One statement: the CLI runs the file as a single prepared statement.
  const sql = `do $$ begin
    delete from vault.secrets where name in ('wellora_app_url','wellora_cron_secret');
    perform vault.create_secret('http://host.docker.internal:3000', 'wellora_app_url');
    perform vault.create_secret('${cron}', 'wellora_cron_secret');
  end $$;`;
  const file = join(tmpdir(), `wellora-vault-${process.pid}.sql`);
  writeFileSync(file, sql);
  try {
    execSync(`npx supabase db query --file "${file}"`, { stdio: ["ignore", "ignore", "inherit"] });
  } finally {
    unlinkSync(file);
  }
}
console.log(`.env.local updated: ${filled.length ? filled.join(", ") : "nothing new"}.`);
console.log("Next: paste your ANTHROPIC_API_KEY into .env.local, then npm run dev.");
