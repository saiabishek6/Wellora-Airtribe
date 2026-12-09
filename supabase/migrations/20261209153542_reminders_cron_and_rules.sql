-- Reminders: Supabase cron calls the app's /api/cron/reminders every 15 minutes.
-- The app URL and the shared secret live in Supabase Vault (names below), never in code:
--   select vault.create_secret('https://your-app.example', 'wellora_app_url');
--   select vault.create_secret('<same value as CRON_SECRET in .env.local>', 'wellora_cron_secret');

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

create or replace function private.dispatch_reminders()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  app_url text;
  cron_secret text;
begin
  select decrypted_secret into app_url from vault.decrypted_secrets where name = 'wellora_app_url';
  select decrypted_secret into cron_secret from vault.decrypted_secrets where name = 'wellora_cron_secret';
  if app_url is null or cron_secret is null then
    raise log 'wellora reminders: vault secrets not set, skipping';
    return;
  end if;

  perform net.http_post(
    url := rtrim(app_url, '/') || '/api/cron/reminders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || cron_secret
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 20000
  );
end;
$$;
revoke all on function private.dispatch_reminders() from public, anon, authenticated;

select cron.schedule('wellora-reminders', '*/15 * * * *', $$select private.dispatch_reminders()$$);

-- ---------------------------------------------------------------------------
-- Starting condition rules. approved_by stays null until partner doctors sign off;
-- the app shows "pending doctor review" wherever these are used.
-- ---------------------------------------------------------------------------
insert into public.condition_rules (condition, rule_key, value) values
  -- Safety thresholds that apply to everyone. Values in mg/dL, mmHg, bpm, breaths/min.
  ('all', 'glucose_target',      '{"low":70,"high":140}'),
  ('all', 'glucose_alert',       '{"low":70,"high":180}'),
  ('all', 'glucose_urgent',      '{"low":54,"high":300}'),
  ('all', 'bp_zones',            '{"normal_sys":120,"elevated_sys":130,"high_sys":140,"high_dia":90}'),
  ('all', 'bp_urgent',           '{"sys":180,"dia":120}'),
  ('all', 'resting_hr_high',     '{"bpm":100}'),
  ('all', 'resp_usual',          '{"low":12,"high":20}'),

  ('pcos', 'food_focus',         '{"text":"Lower-GI carbs and protein at every meal","protein_g_per_kg":1.0,"prefer_gi":"low"}'),
  ('pcos', 'reminders',          '{"kinds":["meal","walk"],"note":"Regular meals, two strength sessions a week"}'),
  ('pcos', 'charts',             '{"order":["protein","weight","steps"]}'),

  ('diabetes', 'food_focus',     '{"text":"Carb-aware portions and low-GI swaps","max_carbs_g_per_meal":60,"prefer_gi":"low"}'),
  ('diabetes', 'reminders',      '{"kinds":["walk"],"note":"10-minute walk after meals"}'),
  ('diabetes', 'charts',         '{"order":["glucose","time_in_range","steps"]}'),

  ('high_bp', 'food_focus',      '{"text":"Less salt, more vegetables","max_sodium_mg_per_day":2000}'),
  ('high_bp', 'reminders',       '{"kinds":["medicine"],"note":"Morning and evening BP readings"}'),
  ('high_bp', 'charts',          '{"order":["bp","hr","steps"]}'),

  ('hypothyroid', 'food_focus',  '{"text":"Keep calcium and iron at least 4 hours away from the thyroid tablet","separate_hours":4}'),
  ('hypothyroid', 'reminders',   '{"kinds":["medicine"],"note":"Tablet on waking, empty stomach"}'),
  ('hypothyroid', 'charts',      '{"order":["weight","sleep","steps"]}'),

  ('chronic_stress', 'food_focus','{"text":"Regular meals, no caffeine after 2 pm","caffeine_cutoff":"14:00"}'),
  ('chronic_stress', 'reminders','{"kinds":["walk"],"note":"Short breathing breaks"}'),
  ('chronic_stress', 'charts',   '{"order":["hrv","hr","sleep"]}'),

  ('ibs', 'food_focus',          '{"text":"Keep a food and symptom diary. Elimination diets only with a dietitian","no_elimination_advice":true}'),
  ('ibs', 'reminders',           '{"kinds":["meal","water"],"note":"Regular meals and water"}'),
  ('ibs', 'charts',              '{"order":["meals","water"]}'),

  ('insomnia', 'food_focus',     '{"text":"No caffeine after 2 pm, lighter dinner","caffeine_cutoff":"14:00"}'),
  ('insomnia', 'reminders',      '{"kinds":["sleep"],"note":"Fixed wake time, screens off an hour before bed"}'),
  ('insomnia', 'charts',         '{"order":["sleep","resp"]}'),

  ('allergies', 'food_focus',    '{"text":"Allergen foods are never suggested and are flagged on meal photos","hard_block":true}')
on conflict (condition, rule_key) do nothing;
