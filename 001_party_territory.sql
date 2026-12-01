-- SkiTrack Party / Territory starter schema.
-- Apply only to a Supabase project you control after reviewing RLS and retention settings.
create extension if not exists pgcrypto;
create extension if not exists postgis;

create table if not exists public.parties (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  ski_date date not null,
  meeting_name text,
  meeting_location geography(point, 4326),
  expires_at timestamptz,
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.party_members (
  party_id uuid not null references public.parties(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner','member')),
  joined_at timestamptz not null default now(),
  share_location_until timestamptz,
  primary key (party_id,user_id)
);

create table if not exists public.party_invites (
  id uuid primary key default gen_random_uuid(),
  party_id uuid not null references public.parties(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  max_uses integer not null default 10 check (max_uses between 1 and 100),
  uses integer not null default 0 check (uses >= 0),
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.zones (
  id uuid primary key default gen_random_uuid(),
  resort_id text not null,
  name text not null,
  zone_type text not null default 'lift_area',
  geom geometry(MultiPolygon,4326) not null,
  created_at timestamptz not null default now()
);
create index if not exists zones_geom_gix on public.zones using gist(geom);

create table if not exists public.territory_ownership (
  party_id uuid not null references public.parties(id) on delete cascade,
  zone_id uuid not null references public.zones(id) on delete cascade,
  owner_id uuid references auth.users(id) on delete set null,
  best_distance_m numeric not null default 0,
  best_duration_s integer not null default 0,
  captured_at timestamptz,
  revision integer not null default 1,
  primary key (party_id,zone_id)
);

create table if not exists public.territory_events (
  id uuid primary key default gen_random_uuid(),
  client_event_id uuid not null,
  party_id uuid not null references public.parties(id) on delete cascade,
  zone_id uuid not null references public.zones(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  event_type text not null check (event_type in ('claim','takeover')),
  distance_m numeric not null check (distance_m >= 0),
  duration_s integer not null check (duration_s >= 0),
  created_at timestamptz not null default now(),
  unique(user_id,client_event_id)
);

create table if not exists public.party_messages (
  id uuid primary key default gen_random_uuid(),
  party_id uuid not null references public.parties(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);

-- RLS defaults: membership is required to read party-scoped data.
alter table public.parties enable row level security;
alter table public.party_members enable row level security;
alter table public.party_invites enable row level security;
alter table public.zones enable row level security;
alter table public.territory_ownership enable row level security;
alter table public.territory_events enable row level security;
alter table public.party_messages enable row level security;

create policy "party members can read their parties" on public.parties
for select using (exists (select 1 from public.party_members m where m.party_id=id and m.user_id=auth.uid()));

create policy "members can read own membership list" on public.party_members
for select using (exists (select 1 from public.party_members m where m.party_id=party_members.party_id and m.user_id=auth.uid()));

create policy "members can read party ownership" on public.territory_ownership
for select using (exists (select 1 from public.party_members m where m.party_id=territory_ownership.party_id and m.user_id=auth.uid()));

create policy "members can read party events" on public.territory_events
for select using (exists (select 1 from public.party_members m where m.party_id=territory_events.party_id and m.user_id=auth.uid()));

create policy "members can read party messages" on public.party_messages
for select using (exists (select 1 from public.party_members m where m.party_id=party_messages.party_id and m.user_id=auth.uid()));
create policy "members can send party messages as themselves" on public.party_messages
for insert with check (user_id=auth.uid() and exists (select 1 from public.party_members m where m.party_id=party_messages.party_id and m.user_id=auth.uid()));

-- Intentionally no direct client write policy for territory ownership/events or invite tokens.
-- Implement invite creation/redemption and territory claims as authenticated Edge Functions/RPCs
-- with server-side validation, transaction locking, rate limits and audit logging.
