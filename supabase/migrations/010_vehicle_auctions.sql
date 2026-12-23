-- Vehicle auctions use escrowed bids and atomic settlement.
create table if not exists public.vehicle_auctions(
 id uuid primary key default gen_random_uuid(),seller_id uuid not null references auth.users(id) on delete cascade,
 vehicle_id uuid not null references public.player_vehicles(id) on delete cascade,
 starting_bid bigint not null check(starting_bid between 1 and 100000000),
 current_bid bigint not null check(current_bid>=starting_bid),highest_bidder_id uuid references auth.users(id) on delete set null,
 ends_at timestamptz not null,status text not null default 'active' check(status in('active','sold','unsold','cancelled')),created_at timestamptz not null default now());
create table if not exists public.auction_bids(id uuid primary key default gen_random_uuid(),auction_id uuid not null references public.vehicle_auctions(id) on delete cascade,bidder_id uuid not null references auth.users(id) on delete cascade,amount bigint not null check(amount>0),created_at timestamptz not null default now());
create index if not exists vehicle_auctions_active_idx on public.vehicle_auctions(status,ends_at) where status='active';
create index if not exists auction_bids_auction_time_idx on public.auction_bids(auction_id,created_at desc);
alter table public.vehicle_auctions enable row level security;alter table public.auction_bids enable row level security;
drop policy if exists "active auctions and involved players can read" on public.vehicle_auctions;
create policy "active auctions and involved players can read" on public.vehicle_auctions for select to authenticated using(status='active' or seller_id=(select auth.uid()) or highest_bidder_id=(select auth.uid()));
drop policy if exists "bidders and auction sellers can read bids" on public.auction_bids;
create policy "bidders and auction sellers can read bids" on public.auction_bids for select to authenticated using(bidder_id=(select auth.uid()) or exists(select 1 from public.vehicle_auctions a where a.id=auction_id and a.seller_id=(select auth.uid())));
revoke all on public.vehicle_auctions,public.auction_bids from anon,authenticated;grant select on public.vehicle_auctions,public.auction_bids to authenticated;grant all on public.vehicle_auctions,public.auction_bids to service_role;
alter table public.wallet_transactions drop constraint if exists wallet_transactions_transaction_type_check;
alter table public.wallet_transactions add constraint wallet_transactions_transaction_type_check check(transaction_type in('welcome_grant','vehicle_purchase','part_purchase','marketplace_purchase','marketplace_sale','business_license','race_reward','repair','business_wage','crew_contribution','crew_withdrawal','territory_investment','auction_bid','auction_refund','auction_sale'));

create or replace function private.create_vehicle_auction(p_vehicle_id uuid,p_starting_bid bigint,p_duration_hours integer default 24) returns uuid language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid();auction_id uuid;begin
if uid is null then raise exception 'Authentication required';end if;if p_starting_bid<1 or p_starting_bid>100000000 or p_duration_hours<1 or p_duration_hours>168 then raise exception 'Invalid auction terms';end if;
if not exists(select 1 from public.player_vehicles where id=p_vehicle_id and owner_id=uid) then raise exception 'Vehicle not owned';end if;
if exists(select 1 from public.marketplace_listings where vehicle_id=p_vehicle_id and status='active') then raise exception 'Remove the fixed-price listing first';end if;
if exists(select 1 from public.vehicle_auctions where vehicle_id=p_vehicle_id and status='active') then raise exception 'Vehicle already has an active auction';end if;
insert into public.vehicle_auctions(seller_id,vehicle_id,starting_bid,current_bid,ends_at) values(uid,p_vehicle_id,p_starting_bid,p_starting_bid,now()+make_interval(hours=>p_duration_hours)) returning id into auction_id;return auction_id;end $$;

create or replace function private.place_vehicle_auction_bid(p_auction_id uuid,p_bid_amount bigint) returns void language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid();a public.vehicle_auctions;balance bigint;cap integer;owned_count integer;begin
if uid is null then raise exception 'Authentication required';end if;select * into a from public.vehicle_auctions where id=p_auction_id and status='active' for update;if not found then raise exception 'Auction unavailable';end if;
if a.ends_at<=now() then raise exception 'Auction has ended. Settle it instead.';end if;if a.seller_id=uid then raise exception 'You cannot bid on your own vehicle';end if;if p_bid_amount<=a.current_bid then raise exception 'Bid must exceed the current bid';end if;
perform private.initialize_motor_city_player();select capacity into cap from public.garages where owner_id=uid order by created_at limit 1;select count(*) into owned_count from public.player_vehicles where owner_id=uid;if owned_count>=coalesce(cap,5) then raise exception 'Garage is full. Make room before bidding on a vehicle.';end if;
if a.highest_bidder_id is not null then update public.player_wallets set cash=cash+a.current_bid,updated_at=now() where player_id=a.highest_bidder_id;select cash into balance from public.player_wallets where player_id=a.highest_bidder_id;insert into public.wallet_transactions(player_id,delta,balance_after,transaction_type,reference_id,description) values(a.highest_bidder_id,a.current_bid,balance,'auction_refund',a.id,'Previous auction bid refunded');end if;
update public.player_wallets set cash=cash-p_bid_amount,updated_at=now() where player_id=uid and cash>=p_bid_amount;if not found then raise exception 'Insufficient funds for this bid';end if;select cash into balance from public.player_wallets where player_id=uid;
insert into public.wallet_transactions(player_id,delta,balance_after,transaction_type,reference_id,description) values(uid,-p_bid_amount,balance,'auction_bid',a.id,'Placed vehicle auction bid');
insert into public.auction_bids(auction_id,bidder_id,amount) values(a.id,uid,p_bid_amount);update public.vehicle_auctions set current_bid=p_bid_amount,highest_bidder_id=uid where id=a.id;end $$;

create or replace function private.settle_vehicle_auction(p_auction_id uuid) returns text language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid();a public.vehicle_auctions;cap integer;owned_count integer;balance bigint;begin
if uid is null then raise exception 'Authentication required';end if;select * into a from public.vehicle_auctions where id=p_auction_id and status='active' for update;if not found then raise exception 'Auction unavailable';end if;
if a.ends_at>now() then raise exception 'Auction has not ended';end if;if a.highest_bidder_id is null then update public.vehicle_auctions set status='unsold' where id=a.id;return 'unsold';end if;
select capacity into cap from public.garages where owner_id=a.highest_bidder_id order by created_at limit 1;select count(*) into owned_count from public.player_vehicles where owner_id=a.highest_bidder_id;
if owned_count>=coalesce(cap,5) then update public.player_wallets set cash=cash+a.current_bid,updated_at=now() where player_id=a.highest_bidder_id;select cash into balance from public.player_wallets where player_id=a.highest_bidder_id;
insert into public.wallet_transactions(player_id,delta,balance_after,transaction_type,reference_id,description) values(a.highest_bidder_id,a.current_bid,balance,'auction_refund',a.id,'Auction refunded because winner garage is full');update public.vehicle_auctions set status='unsold' where id=a.id;return 'refunded';end if;
update public.player_vehicles set owner_id=a.highest_bidder_id where id=a.vehicle_id and owner_id=a.seller_id;if not found then raise exception 'Seller no longer owns the auction vehicle';end if;update public.vehicle_builds set owner_id=a.highest_bidder_id where vehicle_id=a.vehicle_id;
update public.player_wallets set cash=cash+a.current_bid,updated_at=now() where player_id=a.seller_id;select cash into balance from public.player_wallets where player_id=a.seller_id;
insert into public.wallet_transactions(player_id,delta,balance_after,transaction_type,reference_id,description) values(a.seller_id,a.current_bid,balance,'auction_sale',a.id,'Vehicle auction sale');update public.vehicle_auctions set status='sold' where id=a.id;return 'sold';end $$;

create or replace function private.cancel_vehicle_auction(p_auction_id uuid) returns void language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid();a public.vehicle_auctions;begin if uid is null then raise exception 'Authentication required';end if;
select * into a from public.vehicle_auctions where id=p_auction_id and seller_id=uid and status='active' for update;if not found then raise exception 'Auction not found';end if;if a.highest_bidder_id is not null then raise exception 'An auction with bids cannot be cancelled';end if;update public.vehicle_auctions set status='cancelled' where id=a.id;end $$;

create or replace function private.create_marketplace_listing(p_type text,p_vehicle_id uuid,p_part_id text,p_quantity integer,p_price bigint) returns uuid language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid();listing_id uuid;begin
if uid is null then raise exception 'Authentication required';end if;if p_price<1 or p_price>100000000 or p_quantity<1 or p_quantity>999 then raise exception 'Invalid listing terms';end if;
if p_type='vehicle' then if p_vehicle_id is null or p_part_id is not null or p_quantity<>1 then raise exception 'Invalid vehicle listing';end if;
if not exists(select 1 from public.player_vehicles where id=p_vehicle_id and owner_id=uid) then raise exception 'Vehicle not owned';end if;
if exists(select 1 from public.marketplace_listings where vehicle_id=p_vehicle_id and status='active') then raise exception 'Vehicle already listed';end if;
if exists(select 1 from public.vehicle_auctions where vehicle_id=p_vehicle_id and status='active') then raise exception 'Vehicle is already in an active auction';end if;
elsif p_type='part' then if p_part_id is null or p_vehicle_id is not null then raise exception 'Invalid part listing';end if;
update public.player_inventory set quantity=quantity-p_quantity where owner_id=uid and part_id=p_part_id and quantity>=p_quantity;if not found then raise exception 'Not enough parts to list';end if;delete from public.player_inventory where owner_id=uid and part_id=p_part_id and quantity=0;
else raise exception 'Invalid listing type';end if;
insert into public.marketplace_listings(seller_id,listing_type,vehicle_id,part_id,quantity,asking_price) values(uid,p_type,p_vehicle_id,p_part_id,p_quantity,p_price) returning id into listing_id;return listing_id;end $$;

revoke all on function private.create_vehicle_auction(uuid,bigint,integer),private.place_vehicle_auction_bid(uuid,bigint),private.settle_vehicle_auction(uuid),private.cancel_vehicle_auction(uuid) from public,anon;
grant execute on function private.create_vehicle_auction(uuid,bigint,integer),private.place_vehicle_auction_bid(uuid,bigint),private.settle_vehicle_auction(uuid),private.cancel_vehicle_auction(uuid) to authenticated;
create or replace function public.create_vehicle_auction(p_vehicle_id uuid,p_starting_bid bigint,p_duration_hours integer default 24) returns uuid language sql security invoker set search_path='' as $$ select private.create_vehicle_auction(p_vehicle_id,p_starting_bid,p_duration_hours); $$;
create or replace function public.place_vehicle_auction_bid(p_auction_id uuid,p_bid_amount bigint) returns void language sql security invoker set search_path='' as $$ select private.place_vehicle_auction_bid(p_auction_id,p_bid_amount); $$;
create or replace function public.settle_vehicle_auction(p_auction_id uuid) returns text language sql security invoker set search_path='' as $$ select private.settle_vehicle_auction(p_auction_id); $$;
create or replace function public.cancel_vehicle_auction(p_auction_id uuid) returns void language sql security invoker set search_path='' as $$ select private.cancel_vehicle_auction(p_auction_id); $$;
revoke all on function public.create_vehicle_auction(uuid,bigint,integer),public.place_vehicle_auction_bid(uuid,bigint),public.settle_vehicle_auction(uuid),public.cancel_vehicle_auction(uuid) from public,anon;
grant execute on function public.create_vehicle_auction(uuid,bigint,integer),public.place_vehicle_auction_bid(uuid,bigint),public.settle_vehicle_auction(uuid),public.cancel_vehicle_auction(uuid) to authenticated;