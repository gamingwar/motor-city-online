-- Escrowed customer jobs make player-owned workshops operational.
create table if not exists public.business_service_orders(
 id uuid primary key default gen_random_uuid(),
 business_id uuid not null references public.player_businesses(id) on delete cascade,
 customer_id uuid not null references auth.users(id) on delete cascade,
 vehicle_id uuid not null references public.player_vehicles(id) on delete cascade,
 service_type text not null check(service_type in('repair','restoration','detailing','inspection')),
 description text not null default '' check(char_length(description)<=240),
 quoted_price bigint not null check(quoted_price between 100 and 500000),
 status text not null default 'open' check(status in('open','accepted','completed','cancelled')),
 accepted_by uuid references auth.users(id) on delete set null,
 created_at timestamptz not null default now(),
 accepted_at timestamptz,
 completed_at timestamptz
);
create index if not exists business_service_orders_board_idx on public.business_service_orders(status,created_at desc) where status='open';
create index if not exists business_service_orders_customer_idx on public.business_service_orders(customer_id,created_at desc);
create index if not exists business_service_orders_business_idx on public.business_service_orders(business_id,status,created_at desc);
alter table public.business_service_orders enable row level security;
drop policy if exists "service orders visible to customers and available shops" on public.business_service_orders;
create policy "service orders visible to customers and available shops" on public.business_service_orders for select to authenticated
using(
 status='open' or customer_id=(select auth.uid())
 or exists(select 1 from public.player_businesses b where b.id=business_id and b.owner_id=(select auth.uid()))
 or exists(select 1 from public.business_employees e where e.business_id=business_service_orders.business_id and e.player_id=(select auth.uid()))
);
revoke all on public.business_service_orders from anon,authenticated;
grant select on public.business_service_orders to authenticated;
grant all on public.business_service_orders to service_role;

create or replace function private.create_business_service_order(
 p_business_id uuid,p_vehicle_id uuid,p_service_type text,p_description text,p_quoted_price bigint
) returns uuid language plpgsql security definer set search_path=''
as $$
declare uid uuid:=auth.uid();b public.player_businesses;new_id uuid;balance bigint;
begin
 if uid is null then raise exception 'Authentication required';end if;
 if p_service_type not in('repair','restoration','detailing','inspection') or p_quoted_price<100 or p_quoted_price>500000 then raise exception 'Invalid service order terms';end if;
 if char_length(coalesce(p_description,''))>240 then raise exception 'Description is too long';end if;
 select * into b from public.player_businesses where id=p_business_id for share;
 if not found or b.owner_id=uid then raise exception 'Choose another player''s active business';end if;
 if not exists(select 1 from public.player_vehicles where id=p_vehicle_id and owner_id=uid for update) then raise exception 'Vehicle not owned by this driver';end if;
 update public.player_wallets set cash=cash-p_quoted_price,updated_at=now() where player_id=uid and cash>=p_quoted_price;
 if not found then raise exception 'Insufficient funds for escrow';end if;
 select cash into balance from public.player_wallets where player_id=uid;
 insert into public.business_service_orders(business_id,customer_id,vehicle_id,service_type,description,quoted_price)
 values(p_business_id,uid,p_vehicle_id,p_service_type,coalesce(p_description,''),p_quoted_price) returning id into new_id;
 insert into public.wallet_transactions(player_id,delta,balance_after,transaction_type,reference_id,description)
 values(uid,-p_quoted_price,balance,'repair',new_id,'Escrowed business service order');
 return new_id;
end $$;
revoke all on function private.create_business_service_order(uuid,uuid,text,text,bigint) from public,anon;
grant execute on function private.create_business_service_order(uuid,uuid,text,text,bigint) to authenticated;
create or replace function public.create_business_service_order(p_business_id uuid,p_vehicle_id uuid,p_service_type text,p_description text,p_quoted_price bigint)
returns uuid language sql security invoker set search_path=''
as $$ select private.create_business_service_order(p_business_id,p_vehicle_id,p_service_type,p_description,p_quoted_price); $$;
revoke all on function public.create_business_service_order(uuid,uuid,text,text,bigint) from public,anon;
grant execute on function public.create_business_service_order(uuid,uuid,text,text,bigint) to authenticated;

create or replace function private.accept_business_service_order(p_order_id uuid)
returns void language plpgsql security definer set search_path=''
as $$
declare uid uuid:=auth.uid();o public.business_service_orders;owner uuid;
begin
 if uid is null then raise exception 'Authentication required';end if;
 select * into o from public.business_service_orders where id=p_order_id for update;
 if not found or o.status<>'open' then raise exception 'Service order is no longer open';end if;
 select owner_id into owner from public.player_businesses where id=o.business_id;
 if uid<>owner and not exists(select 1 from public.business_employees where business_id=o.business_id and player_id=uid) then raise exception 'Only this business owner or its player employees can accept the job';end if;
 update public.business_service_orders set status='accepted',accepted_by=uid,accepted_at=now() where id=o.id;
end $$;
revoke all on function private.accept_business_service_order(uuid) from public,anon;
grant execute on function private.accept_business_service_order(uuid) to authenticated;
create or replace function public.accept_business_service_order(p_order_id uuid)
returns void language sql security invoker set search_path=''
as $$ select private.accept_business_service_order(p_order_id); $$;
revoke all on function public.accept_business_service_order(uuid) from public,anon;
grant execute on function public.accept_business_service_order(uuid) to authenticated;

create or replace function private.complete_business_service_order(p_order_id uuid)
returns bigint language plpgsql security definer set search_path=''
as $$
declare uid uuid:=auth.uid();o public.business_service_orders;b public.player_businesses;balance bigint;condition numeric;
begin
 if uid is null then raise exception 'Authentication required';end if;
 select * into o from public.business_service_orders where id=p_order_id for update;
 if not found or o.status<>'accepted' then raise exception 'Service order is not accepted';end if;
 select * into b from public.player_businesses where id=o.business_id;
 if uid<>b.owner_id and uid<>o.accepted_by then raise exception 'Only the assigned employee or business owner can complete this job';end if;
 select condition_percent into condition from public.player_vehicles where id=o.vehicle_id and owner_id=o.customer_id for update;
 if not found then raise exception 'Customer no longer owns the vehicle';end if;
 if o.service_type in('repair','restoration') then
  update public.player_vehicles set condition_percent=100 where id=o.vehicle_id;
  insert into public.vehicle_lifetime_stats(vehicle_id,repair_spend) values(o.vehicle_id,o.quoted_price)
  on conflict(vehicle_id) do update set repair_spend=public.vehicle_lifetime_stats.repair_spend+excluded.repair_spend,updated_at=now();
 elsif o.service_type='detailing' then
  update public.player_vehicles set condition_percent=least(100,condition_percent+2) where id=o.vehicle_id;
 end if;
 insert into public.player_wallets(player_id) values(b.owner_id) on conflict(player_id) do nothing;
 update public.player_wallets set cash=cash+o.quoted_price,updated_at=now() where player_id=b.owner_id;
 select cash into balance from public.player_wallets where player_id=b.owner_id;
 insert into public.wallet_transactions(player_id,delta,balance_after,transaction_type,reference_id,description)
 values(b.owner_id,o.quoted_price,balance,'business_revenue',o.id,'Completed player service order: '||o.service_type);
 update public.business_service_orders set status='completed',completed_at=now() where id=o.id;
 return o.quoted_price;
end $$;
revoke all on function private.complete_business_service_order(uuid) from public,anon;
grant execute on function private.complete_business_service_order(uuid) to authenticated;
create or replace function public.complete_business_service_order(p_order_id uuid)
returns bigint language sql security invoker set search_path=''
as $$ select private.complete_business_service_order(p_order_id); $$;
revoke all on function public.complete_business_service_order(uuid) from public,anon;
grant execute on function public.complete_business_service_order(uuid) to authenticated;

create or replace function private.cancel_business_service_order(p_order_id uuid)
returns bigint language plpgsql security definer set search_path=''
as $$
declare uid uuid:=auth.uid();o public.business_service_orders;balance bigint;
begin
 if uid is null then raise exception 'Authentication required';end if;
 select * into o from public.business_service_orders where id=p_order_id for update;
 if not found or o.customer_id<>uid or o.status<>'open' then raise exception 'Only your open service orders can be cancelled';end if;
 update public.player_wallets set cash=cash+o.quoted_price,updated_at=now() where player_id=uid;
 select cash into balance from public.player_wallets where player_id=uid;
 insert into public.wallet_transactions(player_id,delta,balance_after,transaction_type,reference_id,description)
 values(uid,o.quoted_price,balance,'repair',o.id,'Refunded cancelled business service order');
 update public.business_service_orders set status='cancelled' where id=o.id;
 return o.quoted_price;
end $$;
revoke all on function private.cancel_business_service_order(uuid) from public,anon;
grant execute on function private.cancel_business_service_order(uuid) to authenticated;
create or replace function public.cancel_business_service_order(p_order_id uuid)
returns bigint language sql security invoker set search_path=''
as $$ select private.cancel_business_service_order(p_order_id); $$;
revoke all on function public.cancel_business_service_order(uuid) from public,anon;
grant execute on function public.cancel_business_service_order(uuid) to authenticated;

create or replace function private.guard_service_orders_on_vehicle_transfer()
returns trigger language plpgsql security definer set search_path=''
as $$
declare o public.business_service_orders;balance bigint;
begin
 if new.owner_id is distinct from old.owner_id then
  if exists(select 1 from public.business_service_orders where vehicle_id=old.id and status='accepted') then
   raise exception 'Vehicle has an accepted service job. Complete it before transferring the vehicle.';
  end if;
  for o in select * from public.business_service_orders where vehicle_id=old.id and status='open' for update loop
   update public.player_wallets set cash=cash+o.quoted_price,updated_at=now() where player_id=o.customer_id;
   select cash into balance from public.player_wallets where player_id=o.customer_id;
   insert into public.wallet_transactions(player_id,delta,balance_after,transaction_type,reference_id,description)
   values(o.customer_id,o.quoted_price,balance,'repair',o.id,'Refunded service order because vehicle ownership changed');
   update public.business_service_orders set status='cancelled' where id=o.id;
  end loop;
 end if;
 return new;
end $$;
revoke all on function private.guard_service_orders_on_vehicle_transfer() from public,anon,authenticated;
drop trigger if exists guard_service_orders_on_vehicle_transfer on public.player_vehicles;
create trigger guard_service_orders_on_vehicle_transfer before update of owner_id on public.player_vehicles
for each row execute function private.guard_service_orders_on_vehicle_transfer();
