-- Motor City Online core schema (fresh-project bootstrap).
create extension if not exists pgcrypto;
create table if not exists public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 username text not null unique check(char_length(username) between 3 and 24),
 display_name text not null default 'Driver' check(char_length(display_name) between 1 and 40),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table if not exists public.vehicle_catalog (
 id bigint generated always as identity primary key,
 make text not null, model text not null, model_year integer not null check(model_year between 1886 and 2100),
 vehicle_class text not null default 'street', rarity text not null default 'common',
 created_at timestamptz not null default now(),
 unique(make,model,model_year)
);
create table if not exists public.player_vehicles (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 catalog_vehicle_id bigint references public.vehicle_catalog(id),
 nickname text,
 condition_percent numeric not null default 100 check(condition_percent between 0 and 100),
 odometer_miles numeric not null default 0 check(odometer_miles>=0),
 acquired_at timestamptz not null default now()
);
create table if not exists public.garages (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 name text not null default 'My Garage' check(char_length(name) between 1 and 50),
 capacity integer not null default 5 check(capacity between 1 and 100),
 created_at timestamptz not null default now()
);
create table if not exists public.city_instances (
 id uuid primary key default gen_random_uuid(),
 name text not null, region_code text not null unique,
 status text not null default 'online' check(status in ('online','maintenance','offline')),
 created_at timestamptz not null default now()
);
create table if not exists public.crews (
 id uuid primary key default gen_random_uuid(),
 name text not null unique check(char_length(name) between 3 and 32),
 tag text not null unique check(char_length(tag) between 2 and 6),
 leader_user_id uuid not null references auth.users(id) on delete cascade,
 description text not null default '' check(char_length(description)<=500),
 created_at timestamptz not null default now()
);
create table if not exists public.crew_members (
 crew_id uuid not null references public.crews(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 role text not null default 'member' check(role in ('leader','officer','member')),
 joined_at timestamptz not null default now(),
 primary key(crew_id,user_id)
);
create index if not exists player_vehicles_owner_idx on public.player_vehicles(owner_id);
create index if not exists crews_leader_idx on public.crews(leader_user_id);
alter table public.profiles enable row level security;
alter table public.vehicle_catalog enable row level security;
alter table public.player_vehicles enable row level security;
alter table public.garages enable row level security;
alter table public.city_instances enable row level security;
alter table public.crews enable row level security;
alter table public.crew_members enable row level security;
drop policy if exists "Profiles are visible to signed-in players" on public.profiles;
create policy "Profiles are visible to signed-in players" on public.profiles for select to authenticated using(true);
drop policy if exists "Players create their own profile" on public.profiles;
create policy "Players create their own profile" on public.profiles for insert to authenticated with check((select auth.uid())=id);
drop policy if exists "Players update their own profile" on public.profiles;
create policy "Players update their own profile" on public.profiles for update to authenticated using((select auth.uid())=id) with check((select auth.uid())=id);
drop policy if exists "Vehicle catalog is readable by signed-in players" on public.vehicle_catalog;
create policy "Vehicle catalog is readable by signed-in players" on public.vehicle_catalog for select to authenticated using(true);
drop policy if exists "Players view their own vehicles" on public.player_vehicles;
create policy "Players view their own vehicles" on public.player_vehicles for select to authenticated using((select auth.uid())=owner_id);
drop policy if exists "Players view their own garages" on public.garages;
create policy "Players view their own garages" on public.garages for select to authenticated using((select auth.uid())=owner_id);
drop policy if exists "Signed-in players can view city instances" on public.city_instances;
create policy "Signed-in players can view city instances" on public.city_instances for select to authenticated using(true);
drop policy if exists "Signed-in players can view crews" on public.crews;
create policy "Signed-in players can view crews" on public.crews for select to authenticated using(true);
drop policy if exists "Signed-in players can view crew rosters" on public.crew_members;
create policy "Signed-in players can view crew rosters" on public.crew_members for select to authenticated using(true);
revoke all on public.profiles,public.vehicle_catalog,public.player_vehicles,public.garages,public.city_instances,public.crews,public.crew_members from anon;
revoke insert,update,delete on public.player_vehicles,public.garages,public.crews,public.crew_members,public.vehicle_catalog,public.city_instances from authenticated;
grant select,insert,update on public.profiles to authenticated;
grant select on public.vehicle_catalog,public.player_vehicles,public.garages,public.city_instances,public.crews,public.crew_members to authenticated;
grant all on public.profiles,public.vehicle_catalog,public.player_vehicles,public.garages,public.city_instances,public.crews,public.crew_members to service_role;
