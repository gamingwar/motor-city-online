-- Expand persistent builds and add server-adjudicated drag contracts.
alter table public.player_vehicles add column if not exists paint_color text check(paint_color is null or paint_color ~ '^#[0-9A-Fa-f]{6}$');

create table if not exists public.shift_drag_contracts(
 id uuid primary key default gen_random_uuid(),
 player_id uuid not null references auth.users(id) on delete cascade,
 vehicle_id uuid not null references public.player_vehicles(id) on delete cascade,
 vehicle_name text not null,
 event_class text not null check(event_class in('rookie','street','pro')),
 status text not null default 'running' check(status in('running','finished','expired')),
 started_at timestamptz not null default now(),
 ready_at timestamptz not null,
 expires_at timestamptz not null,
 elapsed_seconds numeric(8,3) not null,
 opponent_seconds numeric(8,3) not null,
 entry_fee bigint not null,
 payout bigint not null default 0,
 won boolean,
 horsepower integer not null,
 weight_lb integer not null,
 launch_rpm integer not null,
 shift_rpm integer not null,
 finished_at timestamptz
);
alter table public.shift_drag_contracts enable row level security;
create policy "Players see their own entries and completed contract standings" on public.shift_drag_contracts for select to authenticated using(player_id=(select auth.uid()) or status='finished');
revoke all on public.shift_drag_contracts from public,anon,authenticated;
grant select on public.shift_drag_contracts to authenticated;
grant all on public.shift_drag_contracts to service_role;
create unique index shift_drag_one_active on public.shift_drag_contracts(player_id) where status='running';
create index shift_drag_rank_idx on public.shift_drag_contracts(event_class,elapsed_seconds) where status='finished';
create index shift_drag_vehicle_idx on public.shift_drag_contracts(vehicle_id);

-- Slot replacement is atomic. A removed component returns to inventory, never duplicates.
create or replace function private.install_part(p_vehicle_id uuid,p_part_id text)
returns void language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid();part public.parts_catalog;qty integer;old_part text;old_parts jsonb;new_parts jsonb;slot_name text;
begin
 if uid is null then raise exception 'Sign in first';end if;
 perform 1 from public.player_vehicles where id=p_vehicle_id and owner_id=uid for update;
 if not found then raise exception 'Vehicle not owned';end if;
 select * into part from public.parts_catalog where id=p_part_id and active;
 if not found then raise exception 'Part unavailable';end if;
 slot_name:=coalesce(part.attributes->>'slot',part.id);
 insert into public.vehicle_builds(vehicle_id,owner_id) values(p_vehicle_id,uid) on conflict(vehicle_id) do nothing;
 select installed_parts into old_parts from public.vehicle_builds where vehicle_id=p_vehicle_id for update;
 if old_parts ? p_part_id then raise exception 'This component is already installed';end if;
 select quantity into qty from public.player_inventory where owner_id=uid and part_id=p_part_id for update;
 if not found or qty<1 then raise exception 'Part not in inventory';end if;
 if qty=1 then delete from public.player_inventory where owner_id=uid and part_id=p_part_id;
 else update public.player_inventory set quantity=quantity-1 where owner_id=uid and part_id=p_part_id;end if;
 select coalesce(jsonb_agg(x.id),'[]'::jsonb) into new_parts from (
  select distinct elem.id from jsonb_array_elements_text(old_parts) as elem(id) left join public.parts_catalog c on c.id=elem.id
  where coalesce(c.attributes->>'slot',c.id,elem.id)<>slot_name
 ) x;
 for old_part in select distinct elem.id from jsonb_array_elements_text(old_parts) as elem(id) join public.parts_catalog c on c.id=elem.id where coalesce(c.attributes->>'slot',c.id)=slot_name loop
  insert into public.player_inventory(owner_id,part_id,quantity) values(uid,old_part,1) on conflict(owner_id,part_id) do update set quantity=public.player_inventory.quantity+1;
 end loop;
 update public.vehicle_builds set installed_parts=new_parts||jsonb_build_array(p_part_id),owner_id=uid,updated_at=now() where vehicle_id=p_vehicle_id;
end $$;
revoke all on function private.install_part(uuid,text) from public,anon;
grant execute on function private.install_part(uuid,text) to authenticated;

create or replace function private.purchase_install_shift_part(p_vehicle_id uuid,p_part_id text)
returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'Sign in first';end if;
 perform private.purchase_part(p_part_id,1);
 perform private.install_part(p_vehicle_id,p_part_id);
end $$;
create or replace function public.purchase_install_shift_part(p_vehicle_id uuid,p_part_id text)
returns void language sql security invoker set search_path='' as $$ select private.purchase_install_shift_part(p_vehicle_id,p_part_id); $$;

create or replace function private.paint_shift_vehicle(p_vehicle_id uuid,p_color text,p_nickname text)
returns void language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid();balance bigint;
begin
 if uid is null then raise exception 'Sign in first';end if;
 if p_color is null or p_color !~ '^#[0-9A-Fa-f]{6}$' or char_length(coalesce(p_nickname,''))>40 then raise exception 'Invalid workshop customization';end if;
 perform 1 from public.player_vehicles where id=p_vehicle_id and owner_id=uid for update;
 if not found then raise exception 'Vehicle not owned';end if;
 update public.player_wallets set cash=cash-400,updated_at=now() where player_id=uid and cash>=400 returning cash into balance;
 if not found then raise exception 'Not enough funds for paint';end if;
 update public.player_vehicles set paint_color=lower(p_color),nickname=nullif(trim(p_nickname),'') where id=p_vehicle_id;
 insert into public.wallet_transactions(player_id,delta,balance_after,transaction_type,reference_id,description) values(uid,-400,balance,'part_purchase',p_vehicle_id,'Workshop paint and customization');
end $$;
create or replace function public.paint_shift_vehicle(p_vehicle_id uuid,p_color text,p_nickname text)
returns void language sql security invoker set search_path='' as $$ select private.paint_shift_vehicle(p_vehicle_id,p_color,p_nickname); $$;

create or replace function private.start_shift_contract(p_vehicle_id uuid,p_class text,p_launch_rpm integer,p_shift_rpm integer)
returns public.shift_drag_contracts language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid();car public.player_vehicles;vc public.vehicle_catalog;build public.vehicle_builds;h numeric;w numeric;g numeric;limiter numeric;elapsed numeric;rival numeric;fee bigint;balance bigint;stamp timestamptz:=clock_timestamp();r public.shift_drag_contracts;
begin
 if uid is null then raise exception 'Sign in first';end if;
 if p_class is null or p_class not in('rookie','street','pro') or p_launch_rpm is null or p_launch_rpm not between 1500 and 6500 or p_shift_rpm is null or p_shift_rpm not between 3000 and 9000 then raise exception 'Invalid race configuration';end if;
 perform pg_advisory_xact_lock(hashtextextended('shift-contract:'||uid::text,0));
 update public.shift_drag_contracts set status='expired' where player_id=uid and status='running' and expires_at<stamp;
 if exists(select 1 from public.shift_drag_contracts where player_id=uid and status='running') then raise exception 'Finish your existing contract first';end if;
 select * into car from public.player_vehicles where id=p_vehicle_id and owner_id=uid for update;
 if not found or car.condition_percent<20 then raise exception 'Choose a serviced owned vehicle';end if;
 select * into vc from public.vehicle_catalog where id=car.catalog_vehicle_id;
 if not found then raise exception 'Vehicle catalog missing';end if;
 select * into build from public.vehicle_builds where vehicle_id=car.id;
 select vc.horsepower+coalesce(sum((c.attributes->>'horsepower')::numeric),0),greatest(1300,vc.curb_weight+coalesce(sum((c.attributes->>'weight_delta')::numeric),0)),1+coalesce(sum((c.attributes->>'grip')::numeric),0)
 into h,w,g from public.parts_catalog c where c.id in(select distinct on(coalesce(p.attributes->>'slot',p.id)) p.id from public.parts_catalog p where coalesce(build.installed_parts,'[]'::jsonb) ? p.id order by coalesce(p.attributes->>'slot',p.id),p.price desc,p.id);
 h:=greatest(40,h*(1+least(30,greatest(0,coalesce((build.engine_tune->>'boost_psi')::numeric,0)))*.012)*(1+least(20,greatest(-5,coalesce((build.engine_tune->>'ignition_timing')::numeric,0)))*.004)*car.condition_percent/100);
 limiter:=least(9000,greatest(5000,coalesce((build.engine_tune->>'rev_limiter')::numeric,7600)));
 elapsed:=round(least(32,greatest(6,5.825*power(w/h,1.0/3) + abs(p_launch_rpm-(3500+least(750,greatest(0,(g-1)*1600))))/1900 + abs(p_shift_rpm-limiter*.76)/2000 + case when p_shift_rpm>limiter then 1.7 else 0 end)),3);
 fee:=case p_class when 'rookie' then 100 when 'street' then 250 else 500 end;
 rival:=round((case p_class when 'rookie' then 15.7 when 'street' then 13.4 else 11.8 end+(random()-.5)*1.0)::numeric,3);
 update public.player_wallets set cash=cash-fee,updated_at=stamp where player_id=uid and cash>=fee returning cash into balance;
 if not found then raise exception 'Insufficient online cash';end if;
 insert into public.shift_drag_contracts(player_id,vehicle_id,vehicle_name,event_class,started_at,ready_at,expires_at,elapsed_seconds,opponent_seconds,entry_fee,horsepower,weight_lb,launch_rpm,shift_rpm)
 values(uid,car.id,vc.model_year||' '||vc.make||' '||vc.model,p_class,stamp,stamp+make_interval(secs=>elapsed::double precision),stamp+interval '10 minutes',elapsed,rival,fee,round(h),round(w),p_launch_rpm,p_shift_rpm) returning * into r;
 insert into public.wallet_transactions(player_id,delta,balance_after,transaction_type,reference_id,description) values(uid,-fee,balance,'race_reward',r.id,'Online drag contract entry');
 return r;
end $$;

create or replace function private.settle_shift_contract(p_contract_id uuid)
returns public.shift_drag_contracts language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid();r public.shift_drag_contracts;balance bigint;prize bigint;rep bigint;stamp timestamptz:=clock_timestamp();
begin
 if uid is null then raise exception 'Sign in first';end if;
 select * into r from public.shift_drag_contracts where id=p_contract_id and player_id=uid for update;
 if not found then raise exception 'Contract not found';end if;
 if r.status='finished' or r.status='expired' then return r;end if;
 if r.expires_at<stamp then update public.shift_drag_contracts set status='expired' where id=r.id returning * into r;return r;end if;
 if r.ready_at>stamp then raise exception 'Race is still running';end if;
 perform 1 from public.player_vehicles where id=r.vehicle_id and owner_id=uid for update;
 if not found then update public.shift_drag_contracts set status='expired' where id=r.id returning * into r;return r;end if;
 r.won:=r.elapsed_seconds<r.opponent_seconds;
 prize:=case r.event_class when 'rookie' then case when r.won then 900 else 250 end when 'street' then case when r.won then 1900 else 400 end else case when r.won then 4200 else 650 end end;
 rep:=case when r.won then case r.event_class when 'rookie' then 3 when 'street' then 5 else 9 end else 1 end;
 update public.player_wallets set cash=cash+prize,reputation=reputation+rep,updated_at=stamp where player_id=uid returning cash into balance;
 if not found then raise exception 'Wallet missing';end if;
 update public.player_vehicles set odometer_miles=odometer_miles+.25,condition_percent=greatest(0,condition_percent-.8) where id=r.vehicle_id;
 insert into public.vehicle_lifetime_stats(vehicle_id,total_miles,race_starts,race_wins,race_losses) values(r.vehicle_id,.25,1,case when r.won then 1 else 0 end,case when r.won then 0 else 1 end)
 on conflict(vehicle_id) do update set total_miles=public.vehicle_lifetime_stats.total_miles+.25,race_starts=public.vehicle_lifetime_stats.race_starts+1,race_wins=public.vehicle_lifetime_stats.race_wins+excluded.race_wins,race_losses=public.vehicle_lifetime_stats.race_losses+excluded.race_losses,updated_at=stamp;
 insert into public.race_results(player_id,event_type,vehicle_id,elapsed_seconds,opponent_label,won,event_data) values(uid,'drag',r.vehicle_id,r.elapsed_seconds,'Online drag contract',r.won,jsonb_build_object('source','server_contract','contract_id',r.id));
 insert into public.wallet_transactions(player_id,delta,balance_after,transaction_type,reference_id,description) values(uid,prize,balance,'race_reward',r.id,'Online drag contract payout');
 update public.shift_drag_contracts set status='finished',won=r.won,payout=prize,finished_at=stamp where id=r.id returning * into r;
 return r;
end $$;
create or replace function public.start_shift_contract(p_vehicle_id uuid,p_class text,p_launch_rpm integer,p_shift_rpm integer)
returns public.shift_drag_contracts language sql security invoker set search_path='' as $$ select private.start_shift_contract(p_vehicle_id,p_class,p_launch_rpm,p_shift_rpm); $$;
create or replace function public.settle_shift_contract(p_contract_id uuid)
returns public.shift_drag_contracts language sql security invoker set search_path='' as $$ select private.settle_shift_contract(p_contract_id); $$;
revoke all on function private.purchase_install_shift_part(uuid,text),private.paint_shift_vehicle(uuid,text,text),private.start_shift_contract(uuid,text,integer,integer),private.settle_shift_contract(uuid) from public,anon;
grant execute on function private.purchase_install_shift_part(uuid,text),private.paint_shift_vehicle(uuid,text,text),private.start_shift_contract(uuid,text,integer,integer),private.settle_shift_contract(uuid) to authenticated;
revoke all on function public.purchase_install_shift_part(uuid,text),public.paint_shift_vehicle(uuid,text,text),public.start_shift_contract(uuid,text,integer,integer),public.settle_shift_contract(uuid) from public,anon;
grant execute on function public.purchase_install_shift_part(uuid,text),public.paint_shift_vehicle(uuid,text,text),public.start_shift_contract(uuid,text,integer,integer),public.settle_shift_contract(uuid) to authenticated;

-- Server-side component catalog (fixed prices and performance attributes).
insert into public.parts_catalog(id,name,category,price,attributes,rarity) values
('cold_air','Cold-air intake','engine',850,'{"slot":"intake","horsepower":18,"weight_delta":0,"grip":0,"handling":0}'::jsonb,'common'),
('intake_race','Race ram-air intake','engine',2450,'{"slot":"intake","horsepower":35,"weight_delta":0,"grip":0,"handling":0}'::jsonb,'uncommon'),
('intake_individual','Individual throttle bodies','engine',5400,'{"slot":"intake","horsepower":52,"weight_delta":0,"grip":0,"handling":0}'::jsonb,'uncommon'),
('exhaust','Performance exhaust','engine',1250,'{"slot":"exhaust","horsepower":24,"weight_delta":-12,"grip":0,"handling":0}'::jsonb,'common'),
('exhaust_headers','Long-tube headers','engine',3200,'{"slot":"exhaust","horsepower":40,"weight_delta":-18,"grip":0,"handling":0}'::jsonb,'uncommon'),
('exhaust_race','Titanium race exhaust','engine',6900,'{"slot":"exhaust","horsepower":58,"weight_delta":-38,"grip":0,"handling":0}'::jsonb,'rare'),
('street_ecu','Street ECU tune','engine',1800,'{"slot":"ecu","horsepower":32,"weight_delta":0,"grip":0,"handling":0}'::jsonb,'common'),
('ecu_track','Programmable race ECU','engine',4100,'{"slot":"ecu","horsepower":55,"weight_delta":0,"grip":0,"handling":0}'::jsonb,'uncommon'),
('ecu_pro','Competition standalone ECU','engine',8800,'{"slot":"ecu","horsepower":85,"weight_delta":0,"grip":0,"handling":0}'::jsonb,'rare'),
('camshaft','Performance camshaft','engine',3200,'{"slot":"camshaft","horsepower":48,"weight_delta":0,"grip":0,"handling":0}'::jsonb,'uncommon'),
('cam_stage2','Stage 2 cam kit','engine',7300,'{"slot":"camshaft","horsepower":72,"weight_delta":0,"grip":0,"handling":0}'::jsonb,'rare'),
('cam_stage3','Race cam and valve springs','engine',12200,'{"slot":"camshaft","horsepower":99,"weight_delta":0,"grip":0,"handling":0}'::jsonb,'rare'),
('turbo_street','Street turbo kit','engine',6500,'{"slot":"forced induction","horsepower":85,"weight_delta":28,"grip":0,"handling":0}'::jsonb,'rare'),
('turbo_track','Ball-bearing turbo kit','engine',11500,'{"slot":"forced induction","horsepower":145,"weight_delta":37,"grip":0,"handling":0}'::jsonb,'rare'),
('supercharger','Twin-screw supercharger','engine',17000,'{"slot":"forced induction","horsepower":185,"weight_delta":58,"grip":0,"handling":0}'::jsonb,'legendary'),
('engine_sport','Built sport long block','engine',16000,'{"slot":"engine block","horsepower":100,"weight_delta":35,"grip":0,"handling":0}'::jsonb,'legendary'),
('engine_bigblock','Forged high-displacement engine','engine',28000,'{"slot":"engine block","horsepower":190,"weight_delta":65,"grip":0,"handling":0}'::jsonb,'legendary'),
('engine_race','Competition engine swap','engine',48000,'{"slot":"engine block","horsepower":290,"weight_delta":90,"grip":0,"handling":0}'::jsonb,'legendary'),
('clutch_sport','Heavy-duty clutch','drivetrain',1400,'{"slot":"clutch","horsepower":0,"weight_delta":0,"grip":0.04,"handling":0}'::jsonb,'common'),
('clutch_race','Twin-disc race clutch','drivetrain',3900,'{"slot":"clutch","horsepower":0,"weight_delta":-8,"grip":0.08,"handling":0}'::jsonb,'uncommon'),
('limited_slip','Limited-slip differential','drivetrain',2400,'{"slot":"differential","horsepower":0,"weight_delta":0,"grip":0.08,"handling":0}'::jsonb,'uncommon'),
('lsd_race','Competition differential','drivetrain',6500,'{"slot":"differential","horsepower":0,"weight_delta":0,"grip":0.14,"handling":0}'::jsonb,'rare'),
('drag_radials','Drag radial tires','tires',2100,'{"slot":"tires","horsepower":0,"weight_delta":0,"grip":0.15,"handling":0}'::jsonb,'uncommon'),
('tires_sport','Ultra-high-performance tires','tires',1300,'{"slot":"tires","horsepower":0,"weight_delta":0,"grip":0.08,"handling":0.03}'::jsonb,'common'),
('tires_slick','Competition slicks','tires',3400,'{"slot":"tires","horsepower":0,"weight_delta":0,"grip":0.22,"handling":0.04}'::jsonb,'uncommon'),
('coilovers','Adjustable coilovers','suspension',2800,'{"slot":"suspension","horsepower":0,"weight_delta":-15,"grip":0,"handling":0.1}'::jsonb,'uncommon'),
('coilovers_race','Track coilovers','suspension',6800,'{"slot":"suspension","horsepower":0,"weight_delta":-23,"grip":0,"handling":0.22}'::jsonb,'rare'),
('big_brakes','Performance brake kit','brakes',1900,'{"slot":"brakes","horsepower":0,"weight_delta":5,"grip":0,"handling":0.08}'::jsonb,'common'),
('brakes_race','Six-piston racing brakes','brakes',5800,'{"slot":"brakes","horsepower":0,"weight_delta":2,"grip":0,"handling":0.17}'::jsonb,'rare'),
('radiator','Aluminum radiator','utility',1550,'{"slot":"cooling","horsepower":0,"weight_delta":-6,"grip":0,"handling":0}'::jsonb,'common'),
('cooling_race','Race cooling package','utility',4300,'{"slot":"cooling","horsepower":0,"weight_delta":-9,"grip":0,"handling":0}'::jsonb,'uncommon'),
('weight_stage1','Lightweight interior','body',2500,'{"slot":"weight reduction","horsepower":0,"weight_delta":-110,"grip":0,"handling":0.04}'::jsonb,'uncommon'),
('weight_stage2','Lightweight panels','body',7800,'{"slot":"weight reduction","horsepower":0,"weight_delta":-230,"grip":0,"handling":0.08}'::jsonb,'rare'),
('weight_stage3','Competition shell','body',18000,'{"slot":"weight reduction","horsepower":0,"weight_delta":-390,"grip":0,"handling":0.13}'::jsonb,'legendary'),
('wheels_alloy','Lightweight alloy wheels','body',1800,'{"slot":"wheels","horsepower":0,"weight_delta":-28,"grip":0.03,"handling":0.03}'::jsonb,'common'),
('wheels_forged','Forged racing wheels','body',5900,'{"slot":"wheels","horsepower":0,"weight_delta":-51,"grip":0.05,"handling":0.06}'::jsonb,'rare'),
('aero_street','Street aero package','body',2200,'{"slot":"aero","horsepower":0,"weight_delta":13,"grip":0,"handling":0.05}'::jsonb,'uncommon'),
('aero_track','Track aero package','body',6700,'{"slot":"aero","horsepower":0,"weight_delta":25,"grip":0,"handling":0.14}'::jsonb,'rare')
on conflict(id) do update set name=excluded.name,category=excluded.category,price=excluded.price,attributes=public.parts_catalog.attributes||excluded.attributes,rarity=excluded.rarity;
