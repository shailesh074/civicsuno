-- CivicSuno demo complaints (simulated submissions). Run in the Supabase SQL editor.
create table if not exists public.complaints (
  id uuid primary key,                         -- client-generated; doubles as idempotency key
  demo_reference_id text not null unique,      -- CS-DEMO-XXXXXX, never a government ID
  category text not null check (category in ('road_damage','garbage','streetlight','water_leakage','drainage')),
  description text not null check (char_length(description) between 6 and 1500),
  city text not null default 'Bengaluru' check (city = 'Bengaluru'),
  locality text not null check (char_length(locality) between 2 and 120),
  landmark text check (char_length(landmark) <= 160),
  latitude double precision,
  longitude double precision,
  severity text not null default 'not_specified' check (severity in ('high','normal','not_specified')),
  language text not null check (language in ('kn-IN','hi-IN','en-IN')),
  status text not null default 'simulated_submission' check (status = 'simulated_submission'),
  confirmed_at timestamptz not null,
  created_at timestamptz not null default now()
);

-- Only the server (service-role key, kept in server env) writes. No public policies:
-- anonymous clients can neither read nor write this table.
alter table public.complaints enable row level security;
