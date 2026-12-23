create or replace function private.purchase_vehicle(p_catalog_vehicle_id bigint)
returns uuid language plpgsql security definer set search_path=''
as $$
declare uid uuid:=auth.uid();v public.vehicle_catalog;new_id uuid;cap integer;owned_count integer;
begin
 if uid is null then raise exception 'Authentication required';end if;
 perform private.initialize_motor_city_player();
 select * into v from public.vehicle_catalog where id=p_catalog_vehicle_id for share;
 if not found then raise exception 'Vehicle unavailable';end if;
 select capacity into cap from public.garages where owner_id=uid order by created_at limit 1;
 select count(*) into owned_count from public.player_vehicles where owner_id=uid;
 if owned_count>=coalesce(cap,5) then raise exception 'Garage is full. Expand your garage before buying another vehicle.';end if;
 update public.player_wallets set cash=cash-v.dealer_price,updated_at=now() where player_id=uid and cash>=v.dealer_price;
 if not found then raise exception 'Insufficient funds';end if;
 insert into public.player_vehicles(owner_id,catalog_vehicle_id,nickname) values(uid,v.id,v.model) returning id into new_id;
 insert into public.vehicle_builds(vehicle_id,owner_id) values(new_id,uid);
 return new_id;
end $$;

create or replace function private.purchase_marketplace_listing(p_listing_id uuid)
returns void language plpgsql security definer set search_path=''
as $$
declare uid uuid:=auth.uid();l public.marketplace_listings;cap integer;owned_count integer;
begin
 if uid is null then raise exception 'Authentication required';end if;
 select * into l from public.marketplace_listings where id=p_listing_id and status='active' for update;
 if not found then raise exception 'Listing is no longer available';end if;
 if l.seller_id=uid then raise exception 'You cannot buy your own listing';end if;
 if l.listing_type='vehicle' then
   perform private.initialize_motor_city_player();
   select capacity into cap from public.garages where owner_id=uid order by created_at limit 1;
   select count(*) into owned_count from public.player_vehicles where owner_id=uid;
   if owned_count>=coalesce(cap,5) then raise exception 'Garage is full. Expand your garage before buying a vehicle.';end if;
 end if;
 insert into public.player_wallets(player_id) values(uid),(l.seller_id) on conflict do nothing;
 update public.player_wallets set cash=cash-l.asking_price,updated_at=now() where player_id=uid and cash>=l.asking_price;
 if not found then raise exception 'Insufficient funds';end if;
 update public.player_wallets set cash=cash+l.asking_price,updated_at=now() where player_id=l.seller_id;
 if l.listing_type='vehicle' then
   update public.player_vehicles set owner_id=uid where id=l.vehicle_id and owner_id=l.seller_id;
   if not found then raise exception 'Seller no longer owns this vehicle';end if;
   update public.vehicle_builds set owner_id=uid where vehicle_id=l.vehicle_id;
 else
   insert into public.player_inventory(owner_id,part_id,quantity) values(uid,l.part_id,l.quantity)
   on conflict(owner_id,part_id) do update set quantity=public.player_inventory.quantity+excluded.quantity;
 end if;
 update public.marketplace_listings set status='sold' where id=l.id;
end $$;
