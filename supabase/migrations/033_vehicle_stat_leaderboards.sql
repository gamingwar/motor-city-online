-- Denormalized owner/catalog identity supports safe, authenticated global stat boards.
alter table public.vehicle_lifetime_stats
 add column if not exists current_owner_id uuid references auth.users(id) on delete set null,
 add column if not exists catalog_vehicle_id bigint references public.vehicle_catalog(id) on delete set null;
update public.vehicle_lifetime_stats s
set current_owner_id=v.owner_id,catalog_vehicle_id=v.catalog_vehicle_id
from public.player_vehicles v where v.id=s.vehicle_id;

create or replace function private.track_vehicle_ownership()
returns trigger language plpgsql security definer set search_path=''
as $$
declare transfer_kind text;
begin
 if tg_op='INSERT' then
  insert into public.vehicle_lifetime_stats(vehicle_id,total_miles,current_owner_id,catalog_vehicle_id)
  values(new.id,new.odometer_miles,new.owner_id,new.catalog_vehicle_id)
  on conflict(vehicle_id) do update set current_owner_id=excluded.current_owner_id,catalog_vehicle_id=excluded.catalog_vehicle_id;
  insert into public.vehicle_ownership_history(vehicle_id,previous_owner_id,new_owner_id,transfer_type,odometer_miles)
  values(new.id,null,new.owner_id,'acquisition',new.odometer_miles);
 elsif new.owner_id is distinct from old.owner_id then
  insert into public.vehicle_lifetime_stats(vehicle_id,current_owner_id,catalog_vehicle_id)
  values(new.id,new.owner_id,new.catalog_vehicle_id)
  on conflict(vehicle_id) do update set current_owner_id=excluded.current_owner_id,catalog_vehicle_id=excluded.catalog_vehicle_id,updated_at=now();
  transfer_kind:=coalesce(nullif(current_setting('mco.vehicle_transfer_type',true),''),'ownership_transfer');
  if transfer_kind not in('dealer_purchase','marketplace_sale','auction_sale','pink_slip','barn_find','ownership_transfer') then transfer_kind:='ownership_transfer'; end if;
  insert into public.vehicle_ownership_history(vehicle_id,previous_owner_id,new_owner_id,transfer_type,odometer_miles)
  values(new.id,old.owner_id,new.owner_id,transfer_kind,new.odometer_miles);
 end if;
 return new;
end $$;

create index if not exists vehicle_lifetime_stats_mileage_idx on public.vehicle_lifetime_stats(total_miles desc);
create index if not exists vehicle_lifetime_stats_wins_idx on public.vehicle_lifetime_stats(race_wins desc);
create index if not exists vehicle_lifetime_stats_owner_idx on public.vehicle_lifetime_stats(current_owner_id);
create or replace view public.vehicle_stats_leaderboard
with (security_invoker=true) as
select s.vehicle_id,s.current_owner_id,p.username,p.display_name,
 c.make,c.model,c.model_year,s.total_miles,s.repair_spend,s.race_starts,
 s.race_wins,s.race_losses,
 case when s.race_starts>0 then round(s.race_wins::numeric*100/s.race_starts,1) else 0 end as win_rate,
 s.best_elapsed_seconds,s.hazard_hits,
 (select greatest(count(*)-1,0) from public.vehicle_ownership_history h where h.vehicle_id=s.vehicle_id) as ownership_transfers
from public.vehicle_lifetime_stats s
left join public.profiles p on p.id=s.current_owner_id
left join public.vehicle_catalog c on c.id=s.catalog_vehicle_id;
grant select on public.vehicle_stats_leaderboard to authenticated;
