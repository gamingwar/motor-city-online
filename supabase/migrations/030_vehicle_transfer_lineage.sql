-- Preserve the transfer channel in the permanent vehicle lineage.
create or replace function private.purchase_marketplace_listing(p_listing_id uuid)
returns void language plpgsql security definer set search_path=''
as $$
declare uid uuid:=auth.uid();l public.marketplace_listings;cap integer;owned_count integer;buyer_balance bigint;seller_balance bigint;
begin
 if uid is null then raise exception 'Authentication required';end if;
 perform private.initialize_motor_city_player();
 select * into l from public.marketplace_listings where id=p_listing_id and status='active' for update;
 if not found then raise exception 'Listing is no longer available';end if;
 if l.seller_id=uid then raise exception 'You cannot buy your own listing';end if;
 if l.listing_type='vehicle' then
   select capacity into cap from public.garages where owner_id=uid order by created_at limit 1;
   select count(*) into owned_count from public.player_vehicles where owner_id=uid;
   if owned_count>=coalesce(cap,5) then raise exception 'Garage is full. Expand your garage before buying another vehicle.';end if;
 end if;
 insert into public.player_wallets(player_id) values(uid),(l.seller_id) on conflict do nothing;
 update public.player_wallets set cash=cash-l.asking_price,updated_at=now() where player_id=uid and cash>=l.asking_price;
 if not found then raise exception 'Insufficient funds';end if;
 update public.player_wallets set cash=cash+l.asking_price,updated_at=now() where player_id=l.seller_id;
 select cash into buyer_balance from public.player_wallets where player_id=uid;
 select cash into seller_balance from public.player_wallets where player_id=l.seller_id;
 insert into public.wallet_transactions(player_id,delta,balance_after,transaction_type,reference_id,description)
 values(uid,-l.asking_price,buyer_balance,'marketplace_purchase',l.id,'Purchased marketplace listing'),
 (l.seller_id,l.asking_price,seller_balance,'marketplace_sale',l.id,'Sold marketplace listing');
 if l.listing_type='vehicle' then
   perform set_config('mco.vehicle_transfer_type','marketplace_sale',true);
   update public.player_vehicles set owner_id=uid where id=l.vehicle_id and owner_id=l.seller_id;
   if not found then raise exception 'Seller no longer owns this vehicle';end if;
   update public.vehicle_builds set owner_id=uid where vehicle_id=l.vehicle_id;
 else
   insert into public.player_inventory(owner_id,part_id,quantity) values(uid,l.part_id,l.quantity)
   on conflict(owner_id,part_id) do update set quantity=public.player_inventory.quantity+excluded.quantity;
 end if;
 update public.marketplace_listings set status='sold' where id=l.id;
end $$;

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
 perform set_config('mco.vehicle_transfer_type','auction_sale',true);
 update public.player_vehicles set owner_id=a.highest_bidder_id where id=a.vehicle_id and owner_id=a.seller_id;
 if not found then raise exception 'Seller no longer owns the auction vehicle';end if;
 update public.vehicle_builds set owner_id=a.highest_bidder_id where vehicle_id=a.vehicle_id;
 update public.player_wallets set cash=cash+a.current_bid,updated_at=now() where player_id=a.seller_id;
 select cash into balance from public.player_wallets where player_id=a.seller_id;
 insert into public.wallet_transactions(player_id,delta,balance_after,transaction_type,reference_id,description)
 values(a.seller_id,a.current_bid,balance,'auction_sale',a.id,'Vehicle auction sale');
 update public.vehicle_auctions set status='sold' where id=a.id;return 'sold';
end $$;
