-- Wellora schema. Every user table carries user_id and row-level security.
-- Tables follow the blueprint: profiles, conditions, allergies, medicines, devices,
-- readings, goals, meals, water_logs, exercise_logs, reminders, push_subscriptions,
-- ai_outputs, condition_rules.

create extension if not exists pgcrypto with schema extensions;

-- Private schema for helpers that must not be reachable through the Data API.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text,
  dob date,
  sex text check (sex in ('female', 'male', 'other')),
  height_cm numeric(5, 1) check (height_cm between 80 and 250),
  weight_kg numeric(5, 1) check (weight_kg between 20 and 300),
  diet_type text check (diet_type in ('veg', 'egg', 'non_veg', 'jain', 'vegan')),
  wake_time time default '06:30',
  sleep_time time default '22:30',
  timezone text not null default 'Asia/Kolkata',
  consent_at timestamptz,
  onboarded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Conditions, allergies, medicines
-- ---------------------------------------------------------------------------
create table public.conditions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  condition text not null check (condition in
    ('pcos', 'diabetes', 'high_bp', 'hypothyroid', 'chronic_stress', 'ibs', 'insomnia', 'allergies')),
  diagnosed_on date,
  created_at timestamptz not null default now(),
  unique (user_id, condition)
);

create table public.allergies (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  allergen text not null check (char_length(allergen) between 2 and 60),
  severity text not null default 'severe' check (severity in ('mild', 'moderate', 'severe')),
  created_at timestamptz not null default now(),
  unique (user_id, allergen)
);

create table public.medicines (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  name text not null check (char_length(name) between 2 and 80),
  timing time,
  note text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Devices and readings (watch, CGM, cuff, phone)
-- ---------------------------------------------------------------------------
create table public.devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  provider text not null,            -- e.g. 'sample', 'healthkit', 'health_connect', 'dexcom'
  device_type text not null check (device_type in ('watch', 'cgm', 'bp_cuff', 'phone', 'scale')),
  label text,
  ingest_key_hash text unique,       -- sha256 of the device's ingest key; never the key itself
  connected_at timestamptz not null default now(),
  last_sync timestamptz,
  token_encrypted text               -- vendor OAuth token, encrypted by the app, for later phases
);

create table public.readings (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  type text not null check (type in
    ('steps', 'hr', 'hrv', 'resp', 'glucose', 'bp_sys', 'bp_dia', 'sleep_stage', 'weight', 'spo2')),
  value numeric not null,
  unit text not null,
  taken_at timestamptz not null,
  duration_min numeric,              -- for buckets: steps per hour, sleep stage length
  meta jsonb not null default '{}'::jsonb,  -- e.g. {"stage":"deep"}
  source text not null default 'manual',
  device_id uuid references public.devices (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (user_id, type, taken_at, source)
);
create index readings_user_type_time on public.readings (user_id, type, taken_at desc);

-- ---------------------------------------------------------------------------
-- Goals drive the rings
-- ---------------------------------------------------------------------------
create table public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  kind text not null check (kind in ('steps', 'protein_g', 'water_glasses', 'sleep_min', 'active_min')),
  target numeric not null check (target > 0),
  from_date date not null default current_date,
  created_at timestamptz not null default now(),
  unique (user_id, kind, from_date)
);

-- ---------------------------------------------------------------------------
-- Logs
-- ---------------------------------------------------------------------------
create table public.meals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  taken_at timestamptz not null default now(),
  slot text check (slot in ('breakfast', 'lunch', 'snack', 'dinner')),
  title text,
  items jsonb not null default '[]'::jsonb,
  kcal numeric,
  protein_g numeric,
  carbs_g numeric,
  fat_g numeric,
  gi_band text check (gi_band in ('low', 'medium', 'high')),
  photo_path text,
  ai_output_id uuid,
  source text not null default 'manual' check (source in ('manual', 'photo_ai', 'sample')),
  created_at timestamptz not null default now()
);
create index meals_user_time on public.meals (user_id, taken_at desc);

create table public.water_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  taken_at timestamptz not null default now(),
  amount_ml integer not null default 250 check (amount_ml between 50 and 2000)
);
create index water_user_time on public.water_logs (user_id, taken_at desc);

create table public.exercise_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  taken_at timestamptz not null default now(),
  type text not null,
  minutes integer not null check (minutes between 1 and 600),
  intensity text not null default 'moderate' check (intensity in ('light', 'moderate', 'vigorous')),
  source text not null default 'manual'
);
create index exercise_user_time on public.exercise_logs (user_id, taken_at desc);

-- ---------------------------------------------------------------------------
-- Reminders and web push
-- ---------------------------------------------------------------------------
create table public.reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  kind text not null check (kind in ('water', 'meal', 'walk', 'medicine', 'sleep')),
  label text,
  -- {"times":["08:00","13:00"]} or {"every_min":90,"from":"08:00","to":"21:00"}
  schedule jsonb not null,
  enabled boolean not null default true,
  last_sent timestamptz,
  created_at timestamptz not null default now()
);

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- AI audit trail and condition rules
-- ---------------------------------------------------------------------------
create table public.ai_outputs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('plan', 'photo', 'insight', 'chat', 'reminder')),
  input_snapshot jsonb not null,
  output jsonb not null,
  model text not null,
  blocked_by_rules jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);
create index ai_outputs_user_kind on public.ai_outputs (user_id, kind, created_at desc);

create table public.condition_rules (
  id uuid primary key default gen_random_uuid(),
  condition text not null,
  rule_key text not null,
  value jsonb not null,
  approved_by text,          -- null until a partner doctor signs it off
  approved_on date,
  unique (condition, rule_key)
);

-- ---------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.conditions enable row level security;
alter table public.allergies enable row level security;
alter table public.medicines enable row level security;
alter table public.devices enable row level security;
alter table public.readings enable row level security;
alter table public.goals enable row level security;
alter table public.meals enable row level security;
alter table public.water_logs enable row level security;
alter table public.exercise_logs enable row level security;
alter table public.reminders enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.ai_outputs enable row level security;
alter table public.condition_rules enable row level security;

-- profiles: keyed on id
create policy "own profile: select" on public.profiles for select to authenticated
  using ((select auth.uid()) = id);
create policy "own profile: update" on public.profiles for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- Full CRUD on the user's own rows for the simple per-user tables.
do $$
declare t text;
begin
  foreach t in array array['conditions','allergies','medicines','goals','meals','water_logs',
                           'exercise_logs','reminders','push_subscriptions','readings'] loop
    execute format('create policy "own rows: select" on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('create policy "own rows: insert" on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "own rows: update" on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "own rows: delete" on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', t);
  end loop;
end $$;

-- devices: users see and remove their devices; creation goes through the server
-- (which issues the ingest key), so no insert/update policy for clients.
create policy "own devices: select" on public.devices for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "own devices: delete" on public.devices for delete to authenticated
  using ((select auth.uid()) = user_id);

-- ai_outputs: read-only for the user; written by the server with the service role.
create policy "own ai outputs: select" on public.ai_outputs for select to authenticated
  using ((select auth.uid()) = user_id);

-- condition_rules: any signed-in user may read; nobody writes through the API.
create policy "rules readable" on public.condition_rules for select to authenticated using (true);

-- Explicit grants (new projects may not expose tables to the Data API by default).
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on
  public.conditions, public.allergies, public.medicines, public.goals, public.meals,
  public.water_logs, public.exercise_logs, public.reminders, public.push_subscriptions,
  public.readings
  to authenticated;
grant select, update on public.profiles to authenticated;
grant select, delete on public.devices to authenticated;
grant select on public.ai_outputs, public.condition_rules to authenticated;
grant all on all tables in schema public to service_role;

-- ---------------------------------------------------------------------------
-- New user -> profile row + starting goals
-- ---------------------------------------------------------------------------
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, name)
  values (new.id, nullif(new.raw_user_meta_data ->> 'name', ''));

  insert into public.goals (user_id, kind, target) values
    (new.id, 'steps', 8000),
    (new.id, 'protein_g', 60),
    (new.id, 'water_glasses', 8),
    (new.id, 'sleep_min', 450),
    (new.id, 'active_min', 30);
  return new;
end;
$$;
revoke all on function private.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

create or replace function private.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end; $$;
create trigger profiles_touch before update on public.profiles
  for each row execute function private.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Storage: private meal photos under <user_id>/...
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('meal-photos', 'meal-photos', false, 6291456, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "meal photos: own read" on storage.objects for select to authenticated
  using (bucket_id = 'meal-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "meal photos: own insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'meal-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "meal photos: own update" on storage.objects for update to authenticated
  using (bucket_id = 'meal-photos' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'meal-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "meal photos: own delete" on storage.objects for delete to authenticated
  using (bucket_id = 'meal-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
