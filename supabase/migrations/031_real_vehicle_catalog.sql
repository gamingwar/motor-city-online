-- Replace fictional catalog labels with real enthusiast-car platforms and period-correct baseline specs.
update public.vehicle_catalog set make='Toyota',model='Supra Turbo Mk IV',model_year=1998,vehicle_class='street',rarity='rare',dealer_price=42000,horsepower=320,curb_weight=3531,zero_to_sixty=5.00 where id=1;
update public.vehicle_catalog set make='Dodge',model='Challenger R/T 440 Six Pack',model_year=1970,vehicle_class='muscle',rarity='uncommon',dealer_price=32000,horsepower=390,curb_weight=3500,zero_to_sixty=5.80 where id=2;
update public.vehicle_catalog set make='Honda',model='Civic Type R FK8',model_year=2018,vehicle_class='sport',rarity='common',dealer_price=33000,horsepower=306,curb_weight=3117,zero_to_sixty=5.00 where id=3;
update public.vehicle_catalog set make='Ford',model='Mustang Fastback 390 GT',model_year=1967,vehicle_class='classic',rarity='rare',dealer_price=39000,horsepower=320,curb_weight=3300,zero_to_sixty=6.50 where id=4;
update public.vehicle_catalog set make='Mazda',model='RX-7 FD',model_year=1993,vehicle_class='sport',rarity='rare',dealer_price=36500,horsepower=255,curb_weight=2789,zero_to_sixty=5.50 where id=5;
update public.vehicle_catalog set make='Nissan',model='Skyline GT-R R34',model_year=1999,vehicle_class='sport',rarity='legendary',dealer_price=65000,horsepower=276,curb_weight=3400,zero_to_sixty=4.90 where id=6;
update public.vehicle_catalog set make='Honda',model='S2000 AP2',model_year=2004,vehicle_class='sport',rarity='uncommon',dealer_price=31000,horsepower=240,curb_weight=2864,zero_to_sixty=5.50 where id=7;
update public.vehicle_catalog set make='Subaru',model='Impreza WRX STI',model_year=2004,vehicle_class='rally',rarity='uncommon',dealer_price=28500,horsepower=300,curb_weight=3263,zero_to_sixty=4.80 where id=8;
update public.vehicle_catalog set make='Acura',model='NSX NA1',model_year=1991,vehicle_class='super',rarity='legendary',dealer_price=48000,horsepower=270,curb_weight=3010,zero_to_sixty=5.70 where id=9;

create or replace function private.initialize_motor_city_player()
returns void language plpgsql security definer set search_path=''
as $$
declare uid uuid:=auth.uid();starter_id bigint;car_id uuid;new_wallet uuid;
begin
 if uid is null then raise exception 'Authentication required';end if;
 insert into public.profiles(id,username,display_name)
 values(uid,'driver_'||replace(left(uid::text,12),'-',''),'New Driver') on conflict(id) do nothing;
 insert into public.player_wallets(player_id) values(uid) on conflict(player_id) do nothing returning player_id into new_wallet;
 if new_wallet is not null then
  insert into public.wallet_transactions(player_id,delta,balance_after,transaction_type,description)
  values(uid,12500,12500,'welcome_grant','Starting driver funds');
 end if;
 if not exists(select 1 from public.garages where owner_id=uid) then
  insert into public.garages(owner_id,name) values(uid,'My Garage');
 end if;
 select id into starter_id from public.vehicle_catalog
 where make='Toyota' and model='Supra Turbo Mk IV' and model_year=1998;
 if not exists(select 1 from public.player_vehicles where owner_id=uid) then
  insert into public.player_vehicles(owner_id,catalog_vehicle_id,nickname)
  values(uid,starter_id,'First Ride') returning id into car_id;
  insert into public.vehicle_builds(vehicle_id,owner_id) values(car_id,uid)
  on conflict(vehicle_id) do nothing;
 end if;
end $$;
