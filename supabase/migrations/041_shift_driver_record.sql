-- A compact private-to-player career dashboard, based on ownership and verified events.
create function public.shift_driver_record() returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare uid uuid:=auth.uid();result jsonb;
begin
 if uid is null then raise exception 'Sign in first';end if;
 with contracts as (
 select count(*) starts,count(*) filter(where won) wins,count(*) filter(where not won) losses,min(elapsed_seconds) best_et,
 coalesce(sum(entry_fee),0) fees,coalesce(sum(payout),0) payouts,coalesce(sum(payout-entry_fee),0) profit
 from public.shift_drag_contracts where player_id=uid and status='finished'
 ), duels as (
 select count(*) starts,count(*) filter(where winner_id=uid) wins,count(*) filter(where winner_id is not null and winner_id<>uid) losses,
 count(*) filter(where winner_id is null) draws,min(case when challenger_id=uid then challenger_et else opponent_et end) best_et
 from public.shift_pink_duels where uid in(challenger_id,opponent_id) and status='settled'
 ), practice as (
 select event_type,count(*) starts,count(*) filter(where won) wins,min(elapsed_seconds) best_et
 from public.race_results where player_id=uid and coalesce(event_data->>'source','') not in('server_contract','server_pink_duel')
 group by event_type
 ), ledger as (
 select transaction_type,count(*) entries,coalesce(sum(delta) filter(where delta>0),0) earned,coalesce(-sum(delta) filter(where delta<0),0) spent
 from public.wallet_transactions where player_id=uid group by transaction_type
 ), cars as (
 select count(*) owned,coalesce(sum(v.odometer_miles),0) miles,
 coalesce(sum(coalesce(s.repair_spend,0)),0) repair_spend,
 coalesce(sum(coalesce(c.dealer_price,0)*v.condition_percent/100),0) estimated_value
 from public.player_vehicles v left join public.vehicle_lifetime_stats s on s.vehicle_id=v.id left join public.vehicle_catalog c on c.id=v.catalog_vehicle_id
 where v.owner_id=uid
 ), transfers as (
 select count(*) filter(where new_owner_id=uid and previous_owner_id is not null) acquisitions,
 count(*) filter(where previous_owner_id=uid and new_owner_id<>uid) disposals
 from public.vehicle_ownership_history where uid in(new_owner_id,previous_owner_id)
 ), inventory as (
 select coalesce(sum(i.quantity),0) parts,coalesce(sum(i.quantity*c.price),0) retail_value
 from public.player_inventory i join public.parts_catalog c on c.id=i.part_id where owner_id=uid
 )
 select jsonb_build_object('contracts',(select to_jsonb(c) from contracts c),'duels',(select to_jsonb(d) from duels d),
 'practice',coalesce((select jsonb_agg(to_jsonb(p) order by p.event_type) from practice p),'[]'::jsonb),
 'ledger',coalesce((select jsonb_agg(to_jsonb(l) order by l.transaction_type) from ledger l),'[]'::jsonb),
 'garage',(select to_jsonb(c) from cars c),'transfers',(select to_jsonb(t) from transfers t),
 'inventory',(select to_jsonb(i) from inventory i),
 'wallet',(select jsonb_build_object('cash',cash,'reputation',reputation) from public.player_wallets where player_id=uid))
 into result;
 return result;
end $$;
revoke all on function public.shift_driver_record() from public,anon;
grant execute on function public.shift_driver_record() to authenticated;
