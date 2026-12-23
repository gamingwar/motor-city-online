alter table public.marketplace_listings add column if not exists catalog_vehicle_id bigint references public.vehicle_catalog(id);
alter table public.vehicle_auctions add column if not exists catalog_vehicle_id bigint references public.vehicle_catalog(id);
update public.marketplace_listings l set catalog_vehicle_id=v.catalog_vehicle_id from public.player_vehicles v where l.vehicle_id=v.id and l.catalog_vehicle_id is null;
update public.vehicle_auctions a set catalog_vehicle_id=v.catalog_vehicle_id from public.player_vehicles v where a.vehicle_id=v.id and a.catalog_vehicle_id is null;

create or replace function private.create_vehicle_auction(p_vehicle_id uuid,p_starting_bid bigint,p_duration_hours integer default 24)
returns uuid language plpgsql security definer set search_path=''
as $$
declare uid uuid:=auth.uid();auction_id uuid;catalog_id bigint;
begin
 if uid is null then raise exception 'Authentication required';end if;
 if p_starting_bid<1 or p_starting_bid>100000000 or p_duration_hours<1 or p_duration_hours>168 then raise exception 'Invalid auction terms';end if;
 select catalog_vehicle_id into catalog_id from public.player_vehicles where id=p_vehicle_id and owner_id=uid;
 if not found then raise exception 'Vehicle not owned';end if;
 if exists(select 1 from public.marketplace_listings where vehicle_id=p_vehicle_id and status='active') then raise exception 'Remove the fixed-price listing first';end if;
 if exists(select 1 from public.vehicle_auctions where vehicle_id=p_vehicle_id and status='active') then raise exception 'Vehicle already has an active auction';end if;
 insert into public.vehicle_auctions(seller_id,vehicle_id,catalog_vehicle_id,starting_bid,current_bid,ends_at)
 values(uid,p_vehicle_id,catalog_id,p_starting_bid,p_starting_bid,now()+make_interval(hours=>p_duration_hours)) returning id into auction_id;
 return auction_id;
end $$;

create or replace function private.create_marketplace_listing(p_type text,p_vehicle_id uuid,p_part_id text,p_quantity integer,p_price bigint)
returns uuid language plpgsql security definer set search_path=''
as $$
declare uid uuid:=auth.uid();listing_id uuid;catalog_id bigint;
begin
 if uid is null then raise exception 'Authentication required';end if;
 if p_price<1 or p_price>100000000 or p_quantity<1 or p_quantity>999 then raise exception 'Invalid listing terms';end if;
 if p_type='vehicle' then
   if p_vehicle_id is null or p_part_id is not null or p_quantity<>1 then raise exception 'Invalid vehicle listing';end if;
   select catalog_vehicle_id into catalog_id from public.player_vehicles where id=p_vehicle_id and owner_id=uid;
   if not found then raise exception 'Vehicle not owned';end if;
   if exists(select 1 from public.marketplace_listings where vehicle_id=p_vehicle_id and status='active') then raise exception 'Vehicle already listed';end if;
   if exists(select 1 from public.vehicle_auctions where vehicle_id=p_vehicle_id and status='active') then raise exception 'Vehicle is already in an active auction';end if;
 elsif p_type='part' then
   if p_part_id is null or p_vehicle_id is not null then raise exception 'Invalid part listing';end if;
   update public.player_inventory set quantity=quantity-p_quantity where owner_id=uid and part_id=p_part_id and quantity>=p_quantity;
   if not found then raise exception 'Not enough parts to list';end if;
   delete from public.player_inventory where owner_id=uid and part_id=p_part_id and quantity=0;
 else raise exception 'Invalid listing type';end if;
 insert into public.marketplace_listings(seller_id,listing_type,vehicle_id,catalog_vehicle_id,part_id,quantity,asking_price)
 values(uid,p_type,p_vehicle_id,catalog_id,p_part_id,p_quantity,p_price) returning id into listing_id;
 return listing_id;
end $$;