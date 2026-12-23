-- Discoverable rare vehicles hidden in Motor City's districts.
create table if not exists public.barn_find_spawns(
 id uuid primary key default gen_random_uuid(),vehicle_id bigint not null unique references public.vehicle_catalog(id),
 district text not null,rarity text not null check(rarity in('rare','epic','legendary')),
 x numeric not null default 0,z numeric not null default 0,active boolean not null default true,created_at timestamptz not null default now());
alter table public.barn_find_discoveries add column if not exists player_vehicle_id uuid references public.player_vehicles(id) on delete set null;
create index if not exists barn_find_spawns_active_idx on public.barn_find_spawns(active,district);
alter table public.barn_find_spawns enable row level security;
drop policy if exists "players can read active barn find leads" on public.barn_find_spawns;
create policy "players can read active barn find leads" on public.barn_find_spawns for select to authenticated using(active);
revoke all on public.barn_find_spawns from anon,authenticated;
grant select on public.barn_find_spawns to authenticated;
grant all on public.barn_find_spawns to service_role;
insert into public.vehicle_catalog(make,model,model_year,vehicle_class,rarity,dealer_price,horsepower,curb_weight,zero_to_sixty) values
('Motor City','Rustbucket Coupe',1964,'classic','rare',80000,225,3800,7.80),('Motor City','Turbo Rally Classic',1987,'rally','epic',125000,380,3100,5.20),('Motor City','Rare Roadster',1972,'classic','legendary',250000,500,2900,4.10) on conflict do nothing;
insert into public.barn_find_spawns(vehicle_id,district,rarity,x,z) select id,'East Industrial','rare',-160,120 from public.vehicle_catalog where make='Motor City' and model='Rustbucket Coupe' and model_year=1964 on conflict(vehicle_id) do nothing;
insert into public.barn_find_spawns(vehicle_id,district,rarity,x,z) select id,'Riverfront','epic',120,-160 from public.vehicle_catalog where make='Motor City' and model='Turbo Rally Classic' and model_year=1987 on conflict(vehicle_id) do nothing;
insert into public.barn_find_spawns(vehicle_id,district,rarity,x,z) select id,'Old Town','legendary',0,240 from public.vehicle_catalog where make='Motor City' and model='Rare Roadster' and model_year=1972 on conflict(vehicle_id) do nothing;
create or replace function private.discover_barn_find(p_spawn_id uuid) returns uuid language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid();sp public.barn_find_spawns;car_id uuid;discovery_id uuid;cap integer;owned_count integer;
begin if uid is null then raise exception 'Authentication required';end if;perform private.initialize_motor_city_player();
select * into sp from public.barn_find_spawns where id=p_spawn_id and active for share;if not found then raise exception 'Barn find lead is no longer available';end if;
if exists(select 1 from public.barn_find_discoveries where player_id=uid and vehicle_id=sp.vehicle_id) then raise exception 'You already discovered this vehicle';end if;
select capacity into cap from public.garages where owner_id=uid order by created_at limit 1;select count(*) into owned_count from public.player_vehicles where owner_id=uid;if owned_count>=coalesce(cap,5) then raise exception 'Garage is full. Make room before claiming a barn find.';end if;
insert into public.player_vehicles(owner_id,catalog_vehicle_id,nickname,condition_percent) values(uid,sp.vehicle_id,'Barn Find',25) returning id into car_id;
insert into public.vehicle_builds(vehicle_id,owner_id) values(car_id,uid);insert into public.barn_find_discoveries(player_id,vehicle_id,district,rarity,player_vehicle_id) values(uid,sp.vehicle_id,sp.district,sp.rarity,car_id) returning id into discovery_id;return discovery_id;end $$;
create or replace function private.restore_barn_find(p_discovery_id uuid) returns void language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid();d public.barn_find_discoveries;cost bigint;balance bigint;
begin if uid is null then raise exception 'Authentication required';end if;select * into d from public.barn_find_discoveries where id=p_discovery_id and player_id=uid for update;if not found then raise exception 'Barn find not owned';end if;if d.restored then raise exception 'Vehicle is already restored';end if;
cost:=case d.rarity when 'rare' then 5000 when 'epic' then 15000 else 30000 end;update public.player_wallets set cash=cash-cost,updated_at=now() where player_id=uid and cash>=cost;if not found then raise exception 'Insufficient funds for restoration';end if;select cash into balance from public.player_wallets where player_id=uid;
update public.player_vehicles set condition_percent=100 where id=d.player_vehicle_id and owner_id=uid;update public.barn_find_discoveries set restored=true where id=d.id;
insert into public.wallet_transactions(player_id,delta,balance_after,transaction_type,reference_id,description) values(uid,-cost,balance,'repair',d.player_vehicle_id,'Restored barn find vehicle');end $$;
revoke all on function private.discover_barn_find(uuid),private.restore_barn_find(uuid) from public,anon;
grant execute on function private.discover_barn_find(uuid),private.restore_barn_find(uuid) to authenticated;
create or replace function public.discover_barn_find(p_spawn_id uuid) returns uuid language sql security invoker set search_path='' as $$ select private.discover_barn_find(p_spawn_id); $$;
create or replace function public.restore_barn_find(p_discovery_id uuid) returns void language sql security invoker set search_path='' as $$ select private.restore_barn_find(p_discovery_id); $$;
revoke all on function public.discover_barn_find(uuid),public.restore_barn_find(uuid) from public,anon;
grant execute on function public.discover_barn_find(uuid),public.restore_barn_find(uuid) to authenticated;