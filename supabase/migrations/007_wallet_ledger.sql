-- Append-only player wallet ledger and transaction audit.
create table if not exists public.wallet_transactions(
 id uuid primary key default gen_random_uuid(),player_id uuid not null references auth.users(id) on delete cascade,
 delta bigint not null,balance_after bigint not null check(balance_after>=0),
 transaction_type text not null check(transaction_type in('welcome_grant','vehicle_purchase','part_purchase','marketplace_purchase','marketplace_sale','business_license','race_reward','repair','business_wage')),
 reference_id uuid,description text not null default '',created_at timestamptz not null default now());
create index if not exists wallet_transactions_player_time_idx on public.wallet_transactions(player_id,created_at desc);
alter table public.wallet_transactions enable row level security;
drop policy if exists "players read their own wallet history" on public.wallet_transactions;
create policy "players read their own wallet history" on public.wallet_transactions for select to authenticated using(player_id=(select auth.uid()));
revoke all on public.wallet_transactions from anon,authenticated;
grant select on public.wallet_transactions to authenticated;
grant all on public.wallet_transactions to service_role;

create or replace function private.initialize_motor_city_player() returns void language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid();starter_id bigint;car_id uuid;new_wallet uuid;
begin if uid is null then raise exception 'Authentication required';end if;
insert into public.profiles(id,username,display_name) values(uid,'driver_'||replace(left(uid::text,12),'-',''),'New Driver') on conflict(id) do nothing;
insert into public.player_wallets(player_id) values(uid) on conflict(player_id) do nothing returning player_id into new_wallet;
if new_wallet is not null then insert into public.wallet_transactions(player_id,delta,balance_after,transaction_type,description) values(uid,12500,12500,'welcome_grant','Starting driver funds');end if;
if not exists(select 1 from public.garages where owner_id=uid) then insert into public.garages(owner_id,name) values(uid,'My Garage');end if;
select id into starter_id from public.vehicle_catalog where make='Motor City' and model='Street Coupe' and model_year=1998;
if not exists(select 1 from public.player_vehicles where owner_id=uid) then insert into public.player_vehicles(owner_id,catalog_vehicle_id,nickname) values(uid,starter_id,'First Ride') returning id into car_id;insert into public.vehicle_builds(vehicle_id,owner_id) values(car_id,uid) on conflict(vehicle_id) do nothing;end if;end $$;

create or replace function private.purchase_vehicle(p_catalog_vehicle_id bigint) returns uuid language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid();v public.vehicle_catalog;new_id uuid;cap integer;owned_count integer;balance bigint;
begin if uid is null then raise exception 'Authentication required';end if;perform private.initialize_motor_city_player();
select * into v from public.vehicle_catalog where id=p_catalog_vehicle_id for share;if not found then raise exception 'Vehicle unavailable';end if;
select capacity into cap from public.garages where owner_id=uid order by created_at limit 1;select count(*) into owned_count from public.player_vehicles where owner_id=uid;
if owned_count>=coalesce(cap,5) then raise exception 'Garage is full. Expand your garage before buying another vehicle.';end if;
update public.player_wallets set cash=cash-v.dealer_price,updated_at=now() where player_id=uid and cash>=v.dealer_price;if not found then raise exception 'Insufficient funds';end if;
select cash into balance from public.player_wallets where player_id=uid;
insert into public.player_vehicles(owner_id,catalog_vehicle_id,nickname) values(uid,v.id,v.model) returning id into new_id;insert into public.vehicle_builds(vehicle_id,owner_id) values(new_id,uid);
insert into public.wallet_transactions(player_id,delta,balance_after,transaction_type,reference_id,description) values(uid,-v.dealer_price,balance,'vehicle_purchase',new_id,'Purchased '||v.model);return new_id;end $$;

create or replace function private.purchase_part(p_part_id text,p_quantity integer default 1) returns void language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid();p public.parts_catalog;total bigint;balance bigint;
begin if uid is null then raise exception 'Authentication required';end if;perform private.initialize_motor_city_player();
if p_quantity<1 or p_quantity>25 then raise exception 'Invalid quantity';end if;select * into p from public.parts_catalog where id=p_part_id and active for share;if not found then raise exception 'Part unavailable';end if;total:=p.price*p_quantity;
update public.player_wallets set cash=cash-total,updated_at=now() where player_id=uid and cash>=total;if not found then raise exception 'Insufficient funds';end if;select cash into balance from public.player_wallets where player_id=uid;
insert into public.player_inventory(owner_id,part_id,quantity) values(uid,p.id,p_quantity) on conflict(owner_id,part_id) do update set quantity=public.player_inventory.quantity+excluded.quantity;
insert into public.wallet_transactions(player_id,delta,balance_after,transaction_type,description) values(uid,-total,balance,'part_purchase','Purchased '||p_quantity||' × '||p.name);end $$;

create or replace function private.purchase_marketplace_listing(p_listing_id uuid) returns void language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid();l public.marketplace_listings;cap integer;owned_count integer;buyer_balance bigint;seller_balance bigint;
begin if uid is null then raise exception 'Authentication required';end if;perform private.initialize_motor_city_player();
select * into l from public.marketplace_listings where id=p_listing_id and status='active' for update;if not found then raise exception 'Listing is no longer available';end if;if l.seller_id=uid then raise exception 'You cannot buy your own listing';end if;
if l.listing_type='vehicle' then select capacity into cap from public.garages where owner_id=uid order by created_at limit 1;select count(*) into owned_count from public.player_vehicles where owner_id=uid;if owned_count>=coalesce(cap,5) then raise exception 'Garage is full. Expand your garage before buying a vehicle.';end if;end if;
insert into public.player_wallets(player_id) values(uid),(l.seller_id) on conflict do nothing;
update public.player_wallets set cash=cash-l.asking_price,updated_at=now() where player_id=uid and cash>=l.asking_price;if not found then raise exception 'Insufficient funds';end if;
update public.player_wallets set cash=cash+l.asking_price,updated_at=now() where player_id=l.seller_id;select cash into buyer_balance from public.player_wallets where player_id=uid;select cash into seller_balance from public.player_wallets where player_id=l.seller_id;
insert into public.wallet_transactions(player_id,delta,balance_after,transaction_type,reference_id,description) values(uid,-l.asking_price,buyer_balance,'marketplace_purchase',l.id,'Purchased marketplace listing'),(l.seller_id,l.asking_price,seller_balance,'marketplace_sale',l.id,'Sold marketplace listing');
if l.listing_type='vehicle' then update public.player_vehicles set owner_id=uid where id=l.vehicle_id and owner_id=l.seller_id;if not found then raise exception 'Seller no longer owns this vehicle';end if;update public.vehicle_builds set owner_id=uid where vehicle_id=l.vehicle_id;
else insert into public.player_inventory(owner_id,part_id,quantity) values(uid,l.part_id,l.quantity) on conflict(owner_id,part_id) do update set quantity=public.player_inventory.quantity+excluded.quantity;end if;
update public.marketplace_listings set status='sold' where id=l.id;end $$;

create or replace function private.create_player_business(p_type text,p_name text,p_district text default 'Downtown') returns uuid language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid();business_id uuid;cost bigint:=25000;balance bigint;
begin if uid is null then raise exception 'Authentication required';end if;if p_type not in('tuning_shop','dealership','parts_store','restoration_shop') then raise exception 'Invalid business type';end if;perform private.initialize_motor_city_player();
update public.player_wallets set cash=cash-cost,updated_at=now() where player_id=uid and cash>=cost;if not found then raise exception 'A business license costs $25,000';end if;select cash into balance from public.player_wallets where player_id=uid;
insert into public.player_businesses(owner_id,business_type,name,district) values(uid,p_type,trim(p_name),coalesce(nullif(trim(p_district),''),'Downtown')) returning id into business_id;
insert into public.wallet_transactions(player_id,delta,balance_after,transaction_type,reference_id,description) values(uid,-cost,balance,'business_license',business_id,'Purchased a business license');return business_id;end $$;