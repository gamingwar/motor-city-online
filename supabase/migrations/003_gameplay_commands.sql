-- Authenticated RPC entry points. Every function checks auth.uid() and ownership.
create or replace function public.initialize_motor_city_player() returns void language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); starter_id bigint; car_id uuid;
begin
 if uid is null then raise exception 'Authentication required';end if;
 insert into public.profiles(id,username,display_name) values(uid,'driver_'||replace(left(uid::text,12),'-',''),'New Driver') on conflict(id) do nothing;
 insert into public.player_wallets(player_id) values(uid) on conflict(player_id) do nothing;
 if not exists(select 1 from public.garages where owner_id=uid) then insert into public.garages(owner_id,name) values(uid,'My Garage');end if;
 select id into starter_id from public.vehicle_catalog where make='Motor City' and model='Street Coupe' and model_year=1998;
 if not exists(select 1 from public.player_vehicles where owner_id=uid) then insert into public.player_vehicles(owner_id,catalog_vehicle_id,nickname) values(uid,starter_id,'First Ride') returning id into car_id;insert into public.vehicle_builds(vehicle_id,owner_id) values(car_id,uid) on conflict(vehicle_id) do nothing;end if;
end $$;
create or replace function public.purchase_vehicle(p_catalog_vehicle_id bigint) returns uuid language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid();v public.vehicle_catalog;new_id uuid;
begin if uid is null then raise exception 'Authentication required';end if;select * into v from public.vehicle_catalog where id=p_catalog_vehicle_id for share;if not found then raise exception 'Vehicle unavailable';end if;
insert into public.player_wallets(player_id) values(uid) on conflict do nothing;update public.player_wallets set cash=cash-v.dealer_price,updated_at=now() where player_id=uid and cash>=v.dealer_price;if not found then raise exception 'Insufficient funds';end if;
insert into public.player_vehicles(owner_id,catalog_vehicle_id,nickname) values(uid,v.id,v.model) returning id into new_id;insert into public.vehicle_builds(vehicle_id,owner_id) values(new_id,uid);return new_id;end $$;
create or replace function public.purchase_part(p_part_id text,p_quantity integer default 1) returns void language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid();p public.parts_catalog;total bigint;
begin if uid is null then raise exception 'Authentication required';end if;if p_quantity<1 or p_quantity>25 then raise exception 'Invalid quantity';end if;select * into p from public.parts_catalog where id=p_part_id and active for share;if not found then raise exception 'Part unavailable';end if;total:=p.price*p_quantity;
insert into public.player_wallets(player_id) values(uid) on conflict do nothing;update public.player_wallets set cash=cash-total,updated_at=now() where player_id=uid and cash>=total;if not found then raise exception 'Insufficient funds';end if;
insert into public.player_inventory(owner_id,part_id,quantity) values(uid,p.id,p_quantity) on conflict(owner_id,part_id) do update set quantity=public.player_inventory.quantity+excluded.quantity;end $$;
create or replace function public.install_part(p_vehicle_id uuid,p_part_id text) returns void language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid();p public.parts_catalog;
begin if uid is null then raise exception 'Authentication required';end if;if not exists(select 1 from public.player_vehicles where id=p_vehicle_id and owner_id=uid) then raise exception 'Vehicle not owned';end if;select * into p from public.parts_catalog where id=p_part_id and active;if not found then raise exception 'Part unavailable';end if;
update public.player_inventory set quantity=quantity-1 where owner_id=uid and part_id=p_part_id and quantity>0;if not found then raise exception 'Part not in inventory';end if;delete from public.player_inventory where owner_id=uid and part_id=p_part_id and quantity=0;
insert into public.vehicle_builds(vehicle_id,owner_id,installed_parts) values(p_vehicle_id,uid,jsonb_build_array(p_part_id)) on conflict(vehicle_id) do update set installed_parts=public.vehicle_builds.installed_parts||jsonb_build_array(p_part_id),updated_at=now();end $$;
create or replace function public.save_vehicle_tune(p_vehicle_id uuid,p_gear_ratios numeric[],p_final_drive numeric,p_suspension jsonb,p_tire_setup text) returns void language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid();n numeric;
begin if uid is null then raise exception 'Authentication required';end if;if not exists(select 1 from public.player_vehicles where id=p_vehicle_id and owner_id=uid) then raise exception 'Vehicle not owned';end if;
if coalesce(array_length(p_gear_ratios,1),0)<>5 then raise exception 'Exactly five gear ratios required';end if;foreach n in array p_gear_ratios loop if n<.5 or n>4.5 then raise exception 'Gear ratios must be between 0.50 and 4.50';end if;end loop;
if p_final_drive<2 or p_final_drive>6.5 then raise exception 'Final drive out of range';end if;
if jsonb_typeof(p_suspension)<>'object' or coalesce((p_suspension->>'front')::numeric,-1) not between 0 and 100 or coalesce((p_suspension->>'rear')::numeric,-1) not between 0 and 100 then raise exception 'Invalid suspension settings';end if;
if p_tire_setup not in('street','sport','drag','slick') then raise exception 'Invalid tire setup';end if;
insert into public.vehicle_builds(vehicle_id,owner_id,gear_ratios,final_drive,suspension,tire_setup) values(p_vehicle_id,uid,to_jsonb(p_gear_ratios),p_final_drive,p_suspension,p_tire_setup) on conflict(vehicle_id) do update set gear_ratios=excluded.gear_ratios,final_drive=excluded.final_drive,suspension=excluded.suspension,tire_setup=excluded.tire_setup,updated_at=now();end $$;
create or replace function public.create_motor_city_crew(p_name text,p_tag text,p_description text default '') returns uuid language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid();crew_id uuid;
begin if uid is null then raise exception 'Authentication required';end if;if char_length(trim(p_name)) not between 3 and 32 or char_length(trim(p_tag)) not between 2 and 6 then raise exception 'Invalid crew name or tag';end if;
insert into public.crews(name,tag,leader_user_id,description) values(trim(p_name),upper(trim(p_tag)),uid,coalesce(p_description,'')) returning id into crew_id;insert into public.crew_members(crew_id,user_id,role) values(crew_id,uid,'leader');return crew_id;end $$;
create or replace function public.join_motor_city_crew(p_crew_id uuid) returns void language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid();begin if uid is null then raise exception 'Authentication required';end if;if not exists(select 1 from public.crews where id=p_crew_id) then raise exception 'Crew not found';end if;if exists(select 1 from public.crew_members where user_id=uid) then raise exception 'Leave your current crew first';end if;insert into public.crew_members(crew_id,user_id,role) values(p_crew_id,uid,'member');end $$;
create or replace function public.leave_motor_city_crew() returns void language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid();begin if uid is null then raise exception 'Authentication required';end if;if exists(select 1 from public.crews where leader_user_id=uid) then raise exception 'Crew leaders must transfer leadership or disband first';end if;delete from public.crew_members where user_id=uid;end $$;
create or replace function public.create_player_business(p_type text,p_name text,p_district text default 'Downtown') returns uuid language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid();business_id uuid;cost bigint:=25000;
begin if uid is null then raise exception 'Authentication required';end if;if p_type not in('tuning_shop','dealership','parts_store','restoration_shop') then raise exception 'Invalid business type';end if;
insert into public.player_wallets(player_id) values(uid) on conflict do nothing;update public.player_wallets set cash=cash-cost,updated_at=now() where player_id=uid and cash>=cost;if not found then raise exception 'A business license costs $25,000';end if;
insert into public.player_businesses(owner_id,business_type,name,district) values(uid,p_type,trim(p_name),coalesce(nullif(trim(p_district),''),'Downtown')) returning id into business_id;return business_id;end $$;
create or replace function public.create_marketplace_listing(p_type text,p_vehicle_id uuid,p_part_id text,p_quantity integer,p_price bigint) returns uuid language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid();listing_id uuid;
begin if uid is null then raise exception 'Authentication required';end if;if p_price<1 or p_price>100000000 or p_quantity<1 or p_quantity>999 then raise exception 'Invalid listing terms';end if;
if p_type='vehicle' then if p_vehicle_id is null or p_part_id is not null or p_quantity<>1 then raise exception 'Invalid vehicle listing';end if;if not exists(select 1 from public.player_vehicles where id=p_vehicle_id and owner_id=uid) then raise exception 'Vehicle not owned';end if;if exists(select 1 from public.marketplace_listings where vehicle_id=p_vehicle_id and status='active') then raise exception 'Vehicle already listed';end if;
elsif p_type='part' then if p_part_id is null or p_vehicle_id is not null then raise exception 'Invalid part listing';end if;update public.player_inventory set quantity=quantity-p_quantity where owner_id=uid and part_id=p_part_id and quantity>=p_quantity;if not found then raise exception 'Not enough parts to list';end if;delete from public.player_inventory where owner_id=uid and part_id=p_part_id and quantity=0;
else raise exception 'Invalid listing type';end if;
insert into public.marketplace_listings(seller_id,listing_type,vehicle_id,part_id,quantity,asking_price) values(uid,p_type,p_vehicle_id,p_part_id,p_quantity,p_price) returning id into listing_id;return listing_id;end $$;
create or replace function public.purchase_marketplace_listing(p_listing_id uuid) returns void language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid();l public.marketplace_listings;
begin if uid is null then raise exception 'Authentication required';end if;select * into l from public.marketplace_listings where id=p_listing_id and status='active' for update;if not found then raise exception 'Listing is no longer available';end if;if l.seller_id=uid then raise exception 'You cannot buy your own listing';end if;
insert into public.player_wallets(player_id) values(uid),(l.seller_id) on conflict do nothing;update public.player_wallets set cash=cash-l.asking_price,updated_at=now() where player_id=uid and cash>=l.asking_price;if not found then raise exception 'Insufficient funds';end if;update public.player_wallets set cash=cash+l.asking_price,updated_at=now() where player_id=l.seller_id;
if l.listing_type='vehicle' then update public.player_vehicles set owner_id=uid where id=l.vehicle_id and owner_id=l.seller_id;if not found then raise exception 'Seller no longer owns this vehicle';end if;update public.vehicle_builds set owner_id=uid where vehicle_id=l.vehicle_id;
else insert into public.player_inventory(owner_id,part_id,quantity) values(uid,l.part_id,l.quantity) on conflict(owner_id,part_id) do update set quantity=public.player_inventory.quantity+excluded.quantity;end if;
update public.marketplace_listings set status='sold' where id=l.id;end $$;
revoke all on function public.initialize_motor_city_player(),public.purchase_vehicle(bigint),public.purchase_part(text,integer),public.install_part(uuid,text),public.save_vehicle_tune(uuid,numeric[],numeric,jsonb,text),public.create_motor_city_crew(text,text,text),public.join_motor_city_crew(uuid),public.leave_motor_city_crew(),public.create_player_business(text,text,text),public.create_marketplace_listing(text,uuid,text,integer,bigint),public.purchase_marketplace_listing(uuid) from public,anon;
grant execute on function public.initialize_motor_city_player(),public.purchase_vehicle(bigint),public.purchase_part(text,integer),public.install_part(uuid,text),public.save_vehicle_tune(uuid,numeric[],numeric,jsonb,text),public.create_motor_city_crew(text,text,text),public.join_motor_city_crew(uuid),public.leave_motor_city_crew(),public.create_player_business(text,text,text),public.create_marketplace_listing(text,uuid,text,integer,bigint),public.purchase_marketplace_listing(uuid) to authenticated;
