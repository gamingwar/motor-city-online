-- Recheck the actual owner after obtaining the vehicle lock; close races between separate listing/duel requests.
create or replace function private.shift_guard_pending_stake() returns trigger language plpgsql security definer set search_path='' as $$
declare vid uuid:=new.vehicle_id; owner uuid; actor uuid; is_listing boolean:=tg_table_name in('marketplace_listings','vehicle_auctions');
begin
 if vid is null then return new;end if;
 if is_listing and new.status<>'active' then return new;end if;
 if tg_table_name='business_service_orders' and new.status not in('open','accepted') then return new;end if;
 if tg_table_name='shift_drag_contracts' and new.status<>'running' then return new;end if;
 actor:=case when is_listing then (to_jsonb(new)->>'seller_id')::uuid when tg_table_name='business_service_orders' then (to_jsonb(new)->>'customer_id')::uuid else (to_jsonb(new)->>'player_id')::uuid end;
 select owner_id into owner from public.player_vehicles where id=vid for update;
 if not found or owner is distinct from actor then raise exception 'Vehicle ownership changed; refresh your garage';end if;
 if exists(select 1 from public.shift_pink_duels where challenger_vehicle_id=vid and status='pending' and expires_at>clock_timestamp()) then raise exception 'Vehicle is reserved for a pending pink-slip challenge';end if;
 if exists(select 1 from public.marketplace_listings l where l.vehicle_id=vid and l.status='active' and (tg_table_name<>'marketplace_listings' or l.id<>new.id))
 or exists(select 1 from public.vehicle_auctions a where a.vehicle_id=vid and a.status='active' and (tg_table_name<>'vehicle_auctions' or a.id<>new.id)) then raise exception 'Vehicle already reserved by a listing or auction';end if;
 if is_listing and (exists(select 1 from public.business_service_orders where vehicle_id=vid and status in('open','accepted'))
 or exists(select 1 from public.shift_drag_contracts where vehicle_id=vid and status='running' and expires_at>clock_timestamp())) then raise exception 'Finish the outstanding race or workshop job before listing';end if;
 return new;
end $$;
revoke all on function private.shift_guard_pending_stake() from public,anon,authenticated;
