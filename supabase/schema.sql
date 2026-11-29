-- CivicSuno demo complaints. Run in the Supabase SQL editor.
create table if not exists public.complaints (
  id uuid primary key,
  demo_reference_id text not null,
  category text not null check (category in (
    'road_damage','garbage','streetlight','water_leakage','drainage','public_infrastructure','other')),
  description text not null check (char_length(description) <= 1500),
  city text not null default 'Bengaluru',
  locality text not null check (char_length(locality) <= 120),
  landmark text check (char_length(landmark) <= 160),
  latitude double precision,
  longitude double precision,
  severity text not null default 'not_specified' check (severity in ('high','normal','not_specified')),
  language text not null check (language in ('kn-IN','hi-IN','en-IN')),
  status text not null default 'draft_saved' check (status = 'draft_saved'),
  created_at timestamptz not null default now()
);

alter table public.complaints enable row level security;

-- The app's server inserts with the anon key. Anonymous clients may insert demo drafts only;
-- there is deliberately no select/update/delete policy, so nobody can read other people's drafts.
drop policy if exists "anon can insert demo drafts" on public.complaints;
create policy "anon can insert demo drafts"
  on public.complaints for insert
  to anon
  with check (status = 'draft_saved' and city = 'Bengaluru');
