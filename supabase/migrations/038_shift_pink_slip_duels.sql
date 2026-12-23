-- Real persistent vehicle stakes, but the quarter-mile contest is server-simulated.
-- No client-supplied elapsed times, currency stakes, or manual competitive results.
create table public.shift_pink_duels(
 id uuid primary key default gen_random_uuid(),
 challenger_id uuid not null references auth.users(id) on delete cascade,
 opponent_id uuid not null references auth.users(id) on delete cascade,
 challenger_vehicle_id uuid not null references public.player_vehicles(id) on delete cascade,
 opponent_vehicle_id uuid references public.player_vehicles(id) on delete cascade,
 challenger_name text not null,
 opponent_name text not null,
 challenger_car text not null,
 opponent_car text,
 status text not null default 'pending' check(status in('pending','settled','cancelled','declined','expired')),
 created_at timestamptz not null default clock_timestamp(),
 expires_at timestamptz not null default clock_timestamp()+interval '24 hours',
 settled_at timestamptz,
 winner_id uuid references auth.users(id) on delete cascade,
 transferred_vehicle_id uuid references public.player_vehicles(id) on delete set null,
 challenger_et numeric(8,3),
 opponent_et numeric(8,3),
 check(challenger_id<>opponent_id),
 check(opponent_vehicle_id is null or challenger_vehicle_id<>opponent_vehicle_id)
);
alter table public.shift_pink_duels enable row level security;
create policy "Duel participants read their own challenges" on public.shift_pink_duels for select to authenticated using((select auth.uid()) in(challenger_id,opponent_id));
revoke all on public.shift_pink_duels from public,anon,authenticated;
grant select on public.shift_pink_duels to authenticated;
grant all on public.shift_pink_duels to service_role;
create unique index shift_pink_one_offer on public.shift_pink_duels(challenger_id) where status='pending';
create unique index shift_pink_one_car on public.shift_pink_duels(challenger_vehicle_id) where status='pending';
create index shift_pink_inbox on public.shift_pink_duels(opponent_id,created_at desc);
create index shift_pink_outbox on public.shift_pink_duels(challenger_id,created_at desc);
create index shift_pink_opponent_vehicle on public.shift_pink_duels(opponent_vehicle_id);
create index shift_pink_winner on public.shift_pink_duels(winner_id);
create index shift_pink_transfer on public.shift_pink_duels(transferred_vehicle_id);

-- Serialize acquisitions/transfers with the garage capacity check. Pending stakes cannot be transferred.
create function private.shift_guard_vehicle_transfer() returns trigger language plpgsql security definer set search_path='' as $$
declare cap int; count_owned int; old_uid uuid;
begin
 if tg_op='UPDATE' then
  if new.owner_id is not distinct from old.owner_id then return new;end if;
  old_uid:=old.owner_id;
  if exists(select 1 from public.shift_pink_duels d where d.challenger_vehicle_id=old.id and d.status='pending' and d.expires_at>clock_timestamp()) then raise exception 'Vehicle is reserved for a pending pink-slip challenge';end if;
 end if;
 perform 1 from public.garages where owner_id=new.owner_id or owner_id=old_uid order by owner_id,id for update;
 select capacity into cap from public.garages where owner_id=new.owner_id order by created_at,id limit 1;
 select count(*) into count_owned from public.player_vehicles where owner_id=new.owner_id;
 if count_owned>=coalesce(cap,5) then raise exception 'Garage is full';end if;
 return new;
end $$;
revoke all on function private.shift_guard_vehicle_transfer() from public,anon,authenticated;
create trigger shift_guard_vehicle_transfer before insert or update of owner_id on public.player_vehicles for each row execute function private.shift_guard_vehicle_transfer();

-- Prevent new competing listings or service escrows for a reserved car.
create function private.shift_guard_pending_stake() returns trigger language plpgsql security definer set search_path='' as $$
declare vid uuid:=new.vehicle_id;
begin
 if vid is null then return new;end if;
 if (tg_table_name='marketplace_listings' or tg_table_name='vehicle_auctions') and new.status<>'active' then return new;end if;
 if tg_table_name='business_service_orders' and new.status not in('open','accepted') then return new;end if;
 if tg_table_name='shift_drag_contracts' and new.status<>'running' then return new;end if;
 perform 1 from public.player_vehicles where id=vid for update;
 if exists(select 1 from public.shift_pink_duels where challenger_vehicle_id=vid and status='pending' and expires_at>clock_timestamp()) then raise exception 'Vehicle is reserved for a pending pink-slip challenge';end if;
 return new;
end $$;
revoke all on function private.shift_guard_pending_stake() from public,anon,authenticated;
create trigger shift_pink_guard_market before insert or update of status on public.marketplace_listings for each row execute function private.shift_guard_pending_stake();
create trigger shift_pink_guard_auction before insert or update of status on public.vehicle_auctions for each row execute function private.shift_guard_pending_stake();
create trigger shift_pink_guard_service before insert or update of status on public.business_service_orders for each row execute function private.shift_guard_pending_stake();
create trigger shift_pink_guard_contract before insert on public.shift_drag_contracts for each row execute function private.shift_guard_pending_stake();

create function private.shift_stake_available(v uuid,u uuid) returns boolean language sql volatile set search_path='' as $$
 select exists(select 1 from public.player_vehicles where id=v and owner_id=u and condition_percent>=20)
 and not exists(select 1 from public.marketplace_listings where vehicle_id=v and status='active')
 and not exists(select 1 from public.vehicle_auctions where vehicle_id=v and status='active')
 and not exists(select 1 from public.business_service_orders where vehicle_id=v and status in('open','accepted'))
 and not exists(select 1 from public.shift_drag_contracts where vehicle_id=v and status='running' and expires_at>clock_timestamp());
$$;
revoke all on function private.shift_stake_available(uuid,uuid) from public,anon,authenticated;

-- Snapshot actual persisted components and tune, then decide the elapsed time on the server.
create function private.shift_duel_et(v uuid) returns numeric language plpgsql volatile set search_path='' as $$
declare car public.player_vehicles;vc public.vehicle_catalog;b public.vehicle_builds;h numeric;w numeric;g numeric;lim numeric;ratio numeric;drag_setup numeric;
begin
 select * into car from public.player_vehicles where id=v;
 select * into vc from public.vehicle_catalog where id=car.catalog_vehicle_id;
 select * into b from public.vehicle_builds where vehicle_id=v;
 select vc.horsepower+coalesce(sum((c.attributes->>'horsepower')::numeric),0),greatest(1300,vc.curb_weight+coalesce(sum((c.attributes->>'weight_delta')::numeric),0)),1+coalesce(sum((c.attributes->>'grip')::numeric),0)
 into h,w,g from public.parts_catalog c where c.id in(select distinct on(coalesce(p.attributes->>'slot',p.id)) p.id from public.parts_catalog p where coalesce(b.installed_parts,'[]'::jsonb) ? p.id order by coalesce(p.attributes->>'slot',p.id),p.price desc,p.id);
 h:=greatest(40,h*(1+least(30,greatest(0,coalesce((b.engine_tune->>'boost_psi')::numeric,0)))*.012)*(1+least(20,greatest(-5,coalesce((b.engine_tune->>'ignition_timing')::numeric,0)))*.004)*car.condition_percent/100);
 lim:=least(9000,greatest(5000,coalesce((b.engine_tune->>'rev_limiter')::numeric,7600)));
 ratio:=coalesce(b.final_drive,3.73);
 drag_setup:=case coalesce(b.tire_setup,'street') when 'slick' then .22 when 'drag' then .15 when 'sport' then .07 else 0 end;
 return round(greatest(6,least(32,5.825*power(w/h,1.0/3)-least(.8,(g-1+drag_setup)*2)+abs(ratio-4.0)*.26+abs(lim-7600)/12000+(random()-.5)*.6))::numeric,3);
end $$;
revoke all on function private.shift_duel_et(uuid) from public,anon,authenticated;

create function private.create_shift_pink_duel(p_opponent text,p_vehicle uuid) returns uuid language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); other uuid;uname text;oname text;carname text;rid uuid; n int;cap int;
begin
 if uid is null then raise exception 'Sign in first';end if;
 select id,username into other,oname from public.profiles where lower(username)=lower(trim(p_opponent)) limit 1;
 if other is null or other=uid then raise exception 'Choose another driver by exact username';end if;
 perform pg_advisory_xact_lock(hashtextextended('shift-pink:'||uid::text,0));
 update public.shift_pink_duels set status='expired' where challenger_id=uid and status='pending' and expires_at<=clock_timestamp();
 if exists(select 1 from public.shift_pink_duels where challenger_id=uid and status='pending') then raise exception 'Cancel or finish your existing challenge first';end if;
 if (select count(*) from public.shift_pink_duels where challenger_id=uid and created_at>clock_timestamp()-interval '1 hour')>=10 then raise exception 'Challenge limit reached. Try again later.';end if;
 perform 1 from public.player_vehicles where id=p_vehicle and owner_id=uid for update;
 if not found or not private.shift_stake_available(p_vehicle,uid) then raise exception 'Choose a serviced, unlisted vehicle with no outstanding race or workshop job';end if;
 perform 1 from public.garages where owner_id=uid for update;
 select capacity into cap from public.garages where owner_id=uid order by created_at,id limit 1;
 select count(*) into n from public.player_vehicles where owner_id=uid;
 if n<2 or n>=coalesce(cap,5) then raise exception 'Keep a spare car and an empty garage slot';end if;
 select username into uname from public.profiles where id=uid;
 select c.model_year||' '||c.make||' '||c.model into carname from public.player_vehicles v join public.vehicle_catalog c on c.id=v.catalog_vehicle_id where v.id=p_vehicle;
 insert into public.shift_pink_duels(challenger_id,opponent_id,challenger_vehicle_id,challenger_name,opponent_name,challenger_car)
 values(uid,other,p_vehicle,uname,oname,carname) returning id into rid;
 return rid;
end $$;

create function private.answer_shift_pink_duel(p_duel uuid,p_vehicle uuid,p_accept boolean) returns public.shift_pink_duels language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); d public.shift_pink_duels;a_et numeric;b_et numeric;winner uuid;loser_car uuid;v_name text;ac int;bc int;acap int;bcap int;
begin
 if uid is null then raise exception 'Sign in first';end if;
 select * into d from public.shift_pink_duels where id=p_duel and uid in(challenger_id,opponent_id) for update;
 if not found then raise exception 'Challenge not found';end if;
 if d.status<>'pending' then return d;end if;
 if d.expires_at<=clock_timestamp() then update public.shift_pink_duels set status='expired' where id=d.id returning * into d;return d;end if;
 if p_accept is distinct from true then
   update public.shift_pink_duels set status=case when uid=d.challenger_id then 'cancelled' else 'declined' end where id=d.id returning * into d;return d;
 end if;
 if uid<>d.opponent_id or p_vehicle is null or p_vehicle=d.challenger_vehicle_id then raise exception 'Only the invited driver can accept with their own car';end if;
 -- All competing operations lock the vehicle rows. Lock both in stable order, then both garages.
 perform 1 from public.player_vehicles where id in(d.challenger_vehicle_id,p_vehicle) order by id for update;
 if not private.shift_stake_available(d.challenger_vehicle_id,d.challenger_id) or not private.shift_stake_available(p_vehicle,uid) then raise exception 'A stake vehicle is no longer eligible';end if;
 if exists(select 1 from public.shift_pink_duels where challenger_vehicle_id=p_vehicle and status='pending' and expires_at>clock_timestamp()) then raise exception 'Your car is already reserved for another challenge';end if;
 perform 1 from public.garages where owner_id in(d.challenger_id,uid) order by owner_id,id for update;
 select capacity into acap from public.garages where owner_id=d.challenger_id order by created_at,id limit 1;
 select capacity into bcap from public.garages where owner_id=uid order by created_at,id limit 1;
 select count(*) into ac from public.player_vehicles where owner_id=d.challenger_id;
 select count(*) into bc from public.player_vehicles where owner_id=uid;
 if ac<2 or bc<2 or ac>=coalesce(acap,5) or bc>=coalesce(bcap,5) then raise exception 'Both drivers need a spare car and an empty garage slot';end if;
 -- Lock builds before computing a result; all parts and conditions are read from the database.
 perform 1 from public.vehicle_builds where vehicle_id in(d.challenger_vehicle_id,p_vehicle) order by vehicle_id for update;
 a_et:=private.shift_duel_et(d.challenger_vehicle_id);b_et:=private.shift_duel_et(p_vehicle);
 if a_et<b_et then winner:=d.challenger_id;loser_car:=p_vehicle;elsif b_et<a_et then winner:=uid;loser_car:=d.challenger_vehicle_id;end if;
 select c.model_year||' '||c.make||' '||c.model into v_name from public.player_vehicles v join public.vehicle_catalog c on c.id=v.catalog_vehicle_id where v.id=p_vehicle;
 update public.shift_pink_duels set status='settled',opponent_vehicle_id=p_vehicle,opponent_car=v_name,challenger_et=a_et,opponent_et=b_et,winner_id=winner,transferred_vehicle_id=loser_car,settled_at=clock_timestamp() where id=d.id returning * into d;
 update public.player_vehicles set odometer_miles=odometer_miles+.25,condition_percent=greatest(0,condition_percent-.8) where id in(d.challenger_vehicle_id,p_vehicle);
 update public.vehicle_lifetime_stats set total_miles=total_miles+.25,race_starts=race_starts+1,
 race_wins=race_wins+case when winner=case when vehicle_id=d.challenger_vehicle_id then d.challenger_id else uid end then 1 else 0 end,
 race_losses=race_losses+case when winner is not null and winner<>case when vehicle_id=d.challenger_vehicle_id then d.challenger_id else uid end then 1 else 0 end,
 best_elapsed_seconds=least(coalesce(best_elapsed_seconds,case when vehicle_id=d.challenger_vehicle_id then a_et else b_et end),case when vehicle_id=d.challenger_vehicle_id then a_et else b_et end),updated_at=clock_timestamp()
 where vehicle_id in(d.challenger_vehicle_id,p_vehicle);
 insert into public.race_results(player_id,event_type,vehicle_id,elapsed_seconds,opponent_label,won,event_data)
 values(d.challenger_id,'drag',d.challenger_vehicle_id,a_et,d.opponent_name,coalesce(winner=d.challenger_id,false),jsonb_build_object('source','server_pink_duel','duel_id',d.id)),
 (uid,'drag',p_vehicle,b_et,d.challenger_name,coalesce(winner=uid,false),jsonb_build_object('source','server_pink_duel','duel_id',d.id));
 if winner is not null then
   perform set_config('mco.vehicle_transfer_type','pink_slip',true);
   update public.player_vehicles set owner_id=winner where id=loser_car;
   update public.vehicle_builds set owner_id=winner where vehicle_id=loser_car;
 end if;
 return d;
end $$;
create function public.create_shift_pink_duel(p_opponent text,p_vehicle uuid) returns uuid language sql security invoker set search_path='' as $$ select private.create_shift_pink_duel(p_opponent,p_vehicle); $$;
create function public.answer_shift_pink_duel(p_duel uuid,p_vehicle uuid,p_accept boolean) returns public.shift_pink_duels language sql security invoker set search_path='' as $$ select private.answer_shift_pink_duel(p_duel,p_vehicle,p_accept); $$;
revoke all on function private.create_shift_pink_duel(text,uuid),private.answer_shift_pink_duel(uuid,uuid,boolean),public.create_shift_pink_duel(text,uuid),public.answer_shift_pink_duel(uuid,uuid,boolean) from public,anon;
grant execute on function private.create_shift_pink_duel(text,uuid),private.answer_shift_pink_duel(uuid,uuid,boolean),public.create_shift_pink_duel(text,uuid),public.answer_shift_pink_duel(uuid,uuid,boolean) to authenticated;
