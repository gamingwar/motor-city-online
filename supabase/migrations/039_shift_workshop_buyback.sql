-- Instant NPC buyback of loose inventory, with fixed server prices and atomic ledger entries.
create function private.sell_shift_inventory_part(p_part_id text,p_quantity integer)
returns bigint language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid();part public.parts_catalog;qty int;proceeds bigint;balance bigint;
begin
 if uid is null then raise exception 'Sign in first';end if;
 if p_quantity is null or p_quantity not between 1 and 100 then raise exception 'Choose a quantity between 1 and 100';end if;
 select * into part from public.parts_catalog where id=p_part_id and active;
 if not found then raise exception 'Part unavailable for buyback';end if;
 perform 1 from public.player_wallets where player_id=uid for update;
 if not found then raise exception 'Wallet not found';end if;
 select quantity into qty from public.player_inventory where owner_id=uid and part_id=p_part_id for update;
 if not found or qty<p_quantity then raise exception 'Not enough loose parts in your inventory';end if;
 proceeds:=greatest(1,floor(part.price*.40))::bigint*p_quantity;
 if qty=p_quantity then delete from public.player_inventory where owner_id=uid and part_id=p_part_id;
 else update public.player_inventory set quantity=quantity-p_quantity where owner_id=uid and part_id=p_part_id;end if;
 update public.player_wallets set cash=cash+proceeds,updated_at=clock_timestamp() where player_id=uid returning cash into balance;
 insert into public.wallet_transactions(player_id,delta,balance_after,transaction_type,description)
 values(uid,proceeds,balance,'marketplace_sale','NPC parts buyback: '||p_quantity||' × '||part.name);
 return proceeds;
end $$;
create function public.sell_shift_inventory_part(p_part_id text,p_quantity integer) returns bigint language sql security invoker set search_path='' as $$select private.sell_shift_inventory_part(p_part_id,p_quantity);$$;
revoke all on function private.sell_shift_inventory_part(text,integer),public.sell_shift_inventory_part(text,integer) from public,anon;
grant execute on function private.sell_shift_inventory_part(text,integer),public.sell_shift_inventory_part(text,integer) to authenticated;

-- Make the ownership check and tune write one serialized vehicle operation.
create or replace function private.save_vehicle_engine_tune(p_vehicle_id uuid,p_engine_tune jsonb) returns void language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid();boost numeric;timing numeric;rev integer;fuel numeric;settings jsonb;
begin
 if uid is null then raise exception 'Authentication required';end if;
 perform 1 from public.player_vehicles where id=p_vehicle_id and owner_id=uid for update;
 if not found then raise exception 'Vehicle not owned';end if;
 if p_engine_tune is null or jsonb_typeof(p_engine_tune)<>'object' then raise exception 'Engine tune must be an object';end if;
 boost:=coalesce((p_engine_tune->>'boost_psi')::numeric,0);timing:=coalesce((p_engine_tune->>'ignition_timing')::numeric,0);rev:=coalesce((p_engine_tune->>'rev_limiter')::integer,6500);fuel:=coalesce((p_engine_tune->>'fuel_map')::numeric,0);
 if boost not between 0 and 30 or timing not between -5 and 20 or rev not between 5000 and 9000 or fuel not between -10 and 10 then raise exception 'Engine tune outside permitted range';end if;
 settings:=jsonb_build_object('boost_psi',boost,'ignition_timing',timing,'rev_limiter',rev,'fuel_map',fuel);
 insert into public.vehicle_builds(vehicle_id,owner_id,engine_tune) values(p_vehicle_id,uid,settings)
 on conflict(vehicle_id) do update set engine_tune=excluded.engine_tune,updated_at=now();
end $$;
create or replace function private.save_vehicle_tune(p_vehicle_id uuid,p_gear_ratios numeric[],p_final_drive numeric,p_suspension jsonb,p_tire_setup text) returns void language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid();n numeric;
begin
 if uid is null then raise exception 'Authentication required';end if;
 perform 1 from public.player_vehicles where id=p_vehicle_id and owner_id=uid for update;
 if not found then raise exception 'Vehicle not owned';end if;
 if coalesce(array_length(p_gear_ratios,1),0)<>5 or array_ndims(p_gear_ratios)<>1 then raise exception 'Exactly five gear ratios required';end if;
 foreach n in array p_gear_ratios loop if n is null or n not between .5 and 4.5 then raise exception 'Gear ratios must be between 0.50 and 4.50';end if;end loop;
 if p_final_drive is null or p_final_drive not between 2 and 6.5 then raise exception 'Final drive out of range';end if;
 if p_suspension is null or jsonb_typeof(p_suspension)<>'object' or coalesce((p_suspension->>'front')::numeric,-1) not between 0 and 100 or coalesce((p_suspension->>'rear')::numeric,-1) not between 0 and 100 then raise exception 'Invalid suspension settings';end if;
 if p_tire_setup is null or p_tire_setup not in('street','sport','drag','slick') then raise exception 'Invalid tire setup';end if;
 insert into public.vehicle_builds(vehicle_id,owner_id,gear_ratios,final_drive,suspension,tire_setup) values(p_vehicle_id,uid,to_jsonb(p_gear_ratios),p_final_drive,p_suspension,p_tire_setup)
 on conflict(vehicle_id) do update set gear_ratios=excluded.gear_ratios,final_drive=excluded.final_drive,suspension=excluded.suspension,tire_setup=excluded.tire_setup,updated_at=now();
end $$;
revoke all on function private.save_vehicle_tune(uuid,numeric[],numeric,jsonb,text),private.save_vehicle_engine_tune(uuid,jsonb) from public,anon;
grant execute on function private.save_vehicle_tune(uuid,numeric[],numeric,jsonb,text),private.save_vehicle_engine_tune(uuid,jsonb) to authenticated;
