-- Persistent per-vehicle telemetry and ownership history.
create table if not exists public.vehicle_lifetime_stats(
 vehicle_id uuid primary key references public.player_vehicles(id) on delete cascade,
 total_miles numeric(14,2) not null default 0 check(total_miles>=0),
 repair_spend bigint not null default 0 check(repair_spend>=0),
 race_starts bigint not null default 0 check(race_starts>=0),
 race_wins bigint not null default 0 check(race_wins>=0),
 race_losses bigint not null default 0 check(race_losses>=0),
 best_elapsed_seconds numeric(10,3),
 hazard_hits bigint not null default 0 check(hazard_hits>=0),
 updated_at timestamptz not null default now()
);
create table if not exists public.vehicle_ownership_history(
 id uuid primary key default gen_random_uuid(),
 vehicle_id uuid not null references public.player_vehicles(id) on delete cascade,
 previous_owner_id uuid references auth.users(id) on delete set null,
 new_owner_id uuid not null references auth.users(id) on delete cascade,
 transfer_type text not null default 'acquisition' check(transfer_type in('acquisition','dealer_purchase','marketplace_sale','auction_sale','pink_slip','barn_find','ownership_transfer')),
 odometer_miles numeric(14,2) not null default 0,
 transferred_at timestamptz not null default now()
);
create index if not exists vehicle_ownership_history_vehicle_time_idx on public.vehicle_ownership_history(vehicle_id,transferred_at);
create index if not exists vehicle_lifetime_stats_best_et_idx on public.vehicle_lifetime_stats(best_elapsed_seconds) where best_elapsed_seconds is not null;
alter table public.vehicle_lifetime_stats enable row level security;
alter table public.vehicle_ownership_history enable row level security;
drop policy if exists "signed-in players can view vehicle lifetime stats" on public.vehicle_lifetime_stats;
create policy "signed-in players can view vehicle lifetime stats" on public.vehicle_lifetime_stats for select to authenticated using((select auth.uid()) is not null);
drop policy if exists "signed-in players can view vehicle ownership history" on public.vehicle_ownership_history;
create policy "signed-in players can view vehicle ownership history" on public.vehicle_ownership_history for select to authenticated using((select auth.uid()) is not null);
revoke all on public.vehicle_lifetime_stats,public.vehicle_ownership_history from anon,authenticated;
grant select on public.vehicle_lifetime_stats,public.vehicle_ownership_history to authenticated;
grant all on public.vehicle_lifetime_stats,public.vehicle_ownership_history to service_role;

create or replace function private.track_vehicle_ownership()
returns trigger language plpgsql security definer set search_path=''
as $$
declare transfer_kind text;
begin
 if tg_op='INSERT' then
  insert into public.vehicle_lifetime_stats(vehicle_id) values(new.id) on conflict(vehicle_id) do nothing;
  insert into public.vehicle_ownership_history(vehicle_id,previous_owner_id,new_owner_id,transfer_type,odometer_miles)
  values(new.id,null,new.owner_id,'acquisition',new.odometer_miles);
 elsif new.owner_id is distinct from old.owner_id then
  insert into public.vehicle_lifetime_stats(vehicle_id) values(new.id) on conflict(vehicle_id) do nothing;
  transfer_kind:=coalesce(nullif(current_setting('mco.vehicle_transfer_type',true),''),'ownership_transfer');
  if transfer_kind not in('dealer_purchase','marketplace_sale','auction_sale','pink_slip','barn_find','ownership_transfer') then transfer_kind:='ownership_transfer'; end if;
  insert into public.vehicle_ownership_history(vehicle_id,previous_owner_id,new_owner_id,transfer_type,odometer_miles)
  values(new.id,old.owner_id,new.owner_id,transfer_kind,new.odometer_miles);
 end if;
 return new;
end $$;
revoke all on function private.track_vehicle_ownership() from public,anon,authenticated;
drop trigger if exists track_vehicle_ownership on public.player_vehicles;
create trigger track_vehicle_ownership after insert or update of owner_id on public.player_vehicles
for each row execute function private.track_vehicle_ownership();
insert into public.vehicle_lifetime_stats(vehicle_id,total_miles)
select id,odometer_miles from public.player_vehicles on conflict(vehicle_id) do update set total_miles=greatest(public.vehicle_lifetime_stats.total_miles,excluded.total_miles);

create or replace function private.record_vehicle_telemetry(
 p_vehicle_id uuid,p_miles numeric default 0,p_race_type text default null,
 p_elapsed_seconds numeric default null,p_won boolean default null,
 p_hazard_hits integer default 0,p_opponent_label text default null
) returns void language plpgsql security definer set search_path=''
as $$
declare uid uuid:=auth.uid();car public.player_vehicles;
begin
 if uid is null then raise exception 'Authentication required'; end if;
 if p_vehicle_id is null or p_miles is null or p_miles<0 or p_miles>100 then raise exception 'Invalid odometer increment'; end if;
 if p_hazard_hits<0 or p_hazard_hits>1000 then raise exception 'Invalid hazard count'; end if;
 if p_race_type is not null and (p_race_type not in('drag','circuit','derby') or p_elapsed_seconds is null or p_elapsed_seconds<=0 or p_elapsed_seconds>3600 or p_won is null) then raise exception 'Invalid race telemetry'; end if;
 select * into car from public.player_vehicles where id=p_vehicle_id and owner_id=uid for update;
 if not found then raise exception 'Vehicle not owned by this driver'; end if;
 update public.player_vehicles set odometer_miles=odometer_miles+p_miles where id=p_vehicle_id;
 insert into public.vehicle_lifetime_stats(vehicle_id,total_miles,hazard_hits)
 values(p_vehicle_id,p_miles,p_hazard_hits)
 on conflict(vehicle_id) do update set total_miles=public.vehicle_lifetime_stats.total_miles+excluded.total_miles,
 hazard_hits=public.vehicle_lifetime_stats.hazard_hits+excluded.hazard_hits,updated_at=now();
 if p_race_type is not null then
  insert into public.race_results(player_id,event_type,vehicle_id,elapsed_seconds,opponent_label,won,event_data)
  values(uid,p_race_type,p_vehicle_id,p_elapsed_seconds,left(coalesce(p_opponent_label,'Practice event'),80),p_won,
   jsonb_build_object('source','client_reported','odometer_miles',p_miles,'hazard_hits',p_hazard_hits));
  update public.vehicle_lifetime_stats set race_starts=race_starts+1,
   race_wins=race_wins+case when p_won then 1 else 0 end,
   race_losses=race_losses+case when p_won then 0 else 1 end,
   best_elapsed_seconds=case when p_race_type='drag' then least(coalesce(best_elapsed_seconds,p_elapsed_seconds),p_elapsed_seconds) else best_elapsed_seconds end,
   updated_at=now() where vehicle_id=p_vehicle_id;
 end if;
end $$;
revoke all on function private.record_vehicle_telemetry(uuid,numeric,text,numeric,boolean,integer,text) from public,anon;
grant execute on function private.record_vehicle_telemetry(uuid,numeric,text,numeric,boolean,integer,text) to authenticated;
create or replace function public.record_vehicle_telemetry(
 p_vehicle_id uuid,p_miles numeric default 0,p_race_type text default null,
 p_elapsed_seconds numeric default null,p_won boolean default null,
 p_hazard_hits integer default 0,p_opponent_label text default null
) returns void language sql security invoker set search_path=''
as $$ select private.record_vehicle_telemetry(p_vehicle_id,p_miles,p_race_type,p_elapsed_seconds,p_won,p_hazard_hits,p_opponent_label); $$;
revoke all on function public.record_vehicle_telemetry(uuid,numeric,text,numeric,boolean,integer,text) from public,anon;
grant execute on function public.record_vehicle_telemetry(uuid,numeric,text,numeric,boolean,integer,text) to authenticated;

create or replace function private.service_player_vehicle(p_vehicle_id uuid)
returns bigint language plpgsql security definer set search_path=''
as $$
declare uid uuid:=auth.uid();car public.player_vehicles;catalog_price bigint;repair_cost bigint;balance bigint;
begin
 if uid is null then raise exception 'Authentication required'; end if;
 select * into car from public.player_vehicles where id=p_vehicle_id and owner_id=uid for update;
 if not found then raise exception 'Vehicle not owned by this driver'; end if;
 if car.condition_percent>=100 then raise exception 'Vehicle is already fully serviced'; end if;
 select dealer_price into catalog_price from public.vehicle_catalog where id=car.catalog_vehicle_id;
 repair_cost:=greatest(100,ceil((100-car.condition_percent)*coalesce(catalog_price,10000)*0.00015)::bigint);
 update public.player_wallets set cash=cash-repair_cost,updated_at=now() where player_id=uid and cash>=repair_cost;
 if not found then raise exception 'Insufficient funds for repairs'; end if;
 update public.player_vehicles set condition_percent=100 where id=p_vehicle_id;
 insert into public.vehicle_lifetime_stats(vehicle_id,repair_spend) values(p_vehicle_id,repair_cost)
 on conflict(vehicle_id) do update set repair_spend=public.vehicle_lifetime_stats.repair_spend+excluded.repair_spend,updated_at=now();
 select cash into balance from public.player_wallets where player_id=uid;
 insert into public.wallet_transactions(player_id,delta,balance_after,transaction_type,reference_id,description)
 values(uid,-repair_cost,balance,'repair',p_vehicle_id,'Full mechanical service for vehicle');
 return repair_cost;
end $$;
revoke all on function private.service_player_vehicle(uuid) from public,anon;
grant execute on function private.service_player_vehicle(uuid) to authenticated;
create or replace function public.service_player_vehicle(p_vehicle_id uuid)
returns bigint language sql security invoker set search_path=''
as $$ select private.service_player_vehicle(p_vehicle_id); $$;
revoke all on function public.service_player_vehicle(uuid) from public,anon;
grant execute on function public.service_player_vehicle(uuid) to authenticated;
