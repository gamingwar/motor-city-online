-- Harden auction settlement: never alter JWT identity, and prevent dual listings.
create or replace function private.settle_vehicle_auction(p_auction_id uuid)
returns text language plpgsql security definer set search_path=''
as $$
declare uid uuid:=auth.uid();a public.vehicle_auctions;cap integer;owned_count integer;balance bigint;
begin
 if uid is null then raise exception 'Authentication required';end if;
 select * into a from public.vehicle_auctions where id=p_auction_id and status='active' for update;
 if not found then raise exception 'Auction unavailable';end if;
 if a.ends_at>now() then raise exception 'Auction has not ended';end if;
 if a.highest_bidder_id is null then update public.vehicle_auctions set status='unsold' where id=a.id;return 'unsold';end if;
 select capacity into cap from public.garages where owner_id=a.highest_bidder_id order by created_at limit 1;
 select count(*) into owned_count from public.player_vehicles where owner_id=a.highest_bidder_id;
 if owned_count>=coalesce(cap,5) then
   update public.player_wallets set cash=cash+a.current_bid,updated_at=now() where player_id=a.highest_bidder_id;
   select cash into balance from public.player_wallets where player_id=a.highest_bidder_id;
   insert into public.wallet_transactions(player_id,delta,balance_after,transaction_type,reference_id,description)
   values(a.highest_bidder_id,a.current_bid,balance,'auction_refund',a.id,'Auction refunded because winner garage is full');
   update public.vehicle_auctions set status='unsold' where id=a.id;return 'refunded';
 end if;
 update public.player_vehicles set owner_id=a.highest_bidder_id where id=a.vehicle_id and owner_id=a.seller_id;
 if not found then raise exception 'Seller no longer owns the auction vehicle';end if;
 update public.vehicle_builds set owner_id=a.highest_bidder_id where vehicle_id=a.vehicle_id;
 update public.player_wallets set cash=cash+a.current_bid,updated_at=now() where player_id=a.seller_id;
 select cash into balance from public.player_wallets where player_id=a.seller_id;
 insert into public.wallet_transactions(player_id,delta,balance_after,transaction_type,reference_id,description)
 values(a.seller_id,a.current_bid,balance,'auction_sale',a.id,'Vehicle auction sale');
 update public.vehicle_auctions set status='sold' where id=a.id;return 'sold';
end $$;

create or replace function private.create_marketplace_listing(p_type text,p_vehicle_id uuid,p_part_id text,p_quantity integer,p_price bigint)
returns uuid language plpgsql security definer set search_path=''
as $$
declare uid uuid:=auth.uid();listing_id uuid;
begin
 if uid is null then raise exception 'Authentication required';end if;
 if p_price<1 or p_price>100000000 or p_quantity<1 or p_quantity>999 then raise exception 'Invalid listing terms';end if;
 if p_type='vehicle' then
   if p_vehicle_id is null or p_part_id is not null or p_quantity<>1 then raise exception 'Invalid vehicle listing';end if;
   if not exists(select 1 from public.player_vehicles where id=p_vehicle_id and owner_id=uid) then raise exception 'Vehicle not owned';end if;
   if exists(select 1 from public.marketplace_listings where vehicle_id=p_vehicle_id and status='active') then raise exception 'Vehicle already listed';end if;
   if exists(select 1 from public.vehicle_auctions where vehicle_id=p_vehicle_id and status='active') then raise exception 'Vehicle is already in an active auction';end if;
 elsif p_type='part' then
   if p_part_id is null or p_vehicle_id is not null then raise exception 'Invalid part listing';end if;
   update public.player_inventory set quantity=quantity-p_quantity where owner_id=uid and part_id=p_part_id and quantity>=p_quantity;
   if not found then raise exception 'Not enough parts to list';end if;
   delete from public.player_inventory where owner_id=uid and part_id=p_part_id and quantity=0;
 else raise exception 'Invalid listing type';end if;
 insert into public.marketplace_listings(seller_id,listing_type,vehicle_id,part_id,quantity,asking_price)
 values(uid,p_type,p_vehicle_id,p_part_id,p_quantity,p_price) returning id into listing_id;
 return listing_id;
end $$;