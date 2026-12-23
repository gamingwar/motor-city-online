create table if not exists public.business_stock(
 id uuid primary key default gen_random_uuid(),
 business_id uuid not null references public.player_businesses(id) on delete cascade,
 part_id text not null references public.parts_catalog(id),
 quantity integer not null default 0 check(quantity between 0 and 9999),
 sale_price bigint not null check(sale_price>0),
 updated_at timestamptz not null default now(),
 unique(business_id,part_id)
);
create index if not exists business_stock_part_idx on public.business_stock(part_id,quantity desc);
alter table public.business_stock enable row level security;
revoke all on public.business_stock from anon,authenticated;
grant select on public.business_stock to authenticated;
drop policy if exists "players can view business stock" on public.business_stock;
create policy "players can view business stock" on public.business_stock for select to authenticated using(true);
alter table public.wallet_transactions drop constraint if exists wallet_transactions_transaction_type_check;
alter table public.wallet_transactions add constraint wallet_transactions_transaction_type_check check(transaction_type in('welcome_grant','daily_reward','vehicle_purchase','part_purchase','marketplace_purchase','marketplace_sale','business_license','business_upgrade','business_stock_purchase','business_stock_sale','race_reward','repair','business_wage','business_revenue','crew_contribution','crew_withdrawal','territory_investment','auction_bid','auction_refund','auction_sale','garage_expansion'));
create or replace function private.purchase_business_stock(p_business_id uuid,p_part_id text,p_quantity integer,p_sale_price bigint)
returns bigint language plpgsql security definer set search_path=''
as $$
declare uid uuid:=auth.uid();b public.player_businesses;p public.parts_catalog;cost bigint;
begin
 if uid is null then raise exception 'Authentication required';end if;
 select * into b from public.player_businesses where id=p_business_id and owner_id=uid for update;
 if not found then raise exception 'Business not owned';end if;
 if p_quantity not between 1 and 100 then raise exception 'Stock quantity must be between 1 and 100';end if;
 select * into p from public.parts_catalog where id=p_part_id and active;
 if not found then raise exception 'Part unavailable';end if;
 if p_sale_price<floor(p.price*0.5) or p_sale_price>p.price*5 then raise exception 'Set a sale price between half and five times the NPC price';end if;
 cost:=floor(p.price*0.65)*p_quantity;
 update public.player_wallets set cash=cash-cost,updated_at=now() where player_id=uid and cash>=cost;
 if not found then raise exception 'Insufficient cash to purchase business stock';end if;
 insert into public.business_stock(business_id,part_id,quantity,sale_price) values(b.id,p.id,p_quantity,p_sale_price)
 on conflict(business_id,part_id) do update set quantity=public.business_stock.quantity+excluded.quantity,sale_price=excluded.sale_price,updated_at=now();
 insert into public.wallet_transactions(player_id,delta,balance_after,transaction_type,reference_id,description)
 select uid,-cost,cash,'business_stock_purchase',b.id,'Wholesale stock for '||b.name from public.player_wallets where player_id=uid;
 return cost;
end $$;
create or replace function private.buy_business_stock(p_stock_id uuid,p_quantity integer)
returns bigint language plpgsql security definer set search_path=''
as $$
declare uid uuid:=auth.uid();st public.business_stock;owner uuid;business_name text;total bigint;buyer_balance bigint;seller_balance bigint;
begin
 if uid is null then raise exception 'Authentication required';end if;
 if p_quantity not between 1 and 100 then raise exception 'Quantity must be between 1 and 100';end if;
 select * into st from public.business_stock where id=p_stock_id for update;
 if not found or st.quantity<p_quantity then raise exception 'Not enough stock available';end if;
 select owner_id,name into owner,business_name from public.player_businesses where id=st.business_id;
 if owner is null or owner=uid then raise exception 'You cannot buy stock from your own business';end if;
 total:=st.sale_price*p_quantity;
 insert into public.player_wallets(player_id) values(uid) on conflict do nothing;
 update public.player_wallets set cash=cash-total,updated_at=now() where player_id=uid and cash>=total;
 if not found then raise exception 'Insufficient cash';end if;
 insert into public.player_wallets(player_id) values(owner) on conflict do nothing;
 update public.player_wallets set cash=cash+total,updated_at=now() where player_id=owner;
 update public.business_stock set quantity=quantity-p_quantity,updated_at=now() where id=st.id;
 delete from public.business_stock where id=st.id and quantity=0;
 select cash into buyer_balance from public.player_wallets where player_id=uid;
 select cash into seller_balance from public.player_wallets where player_id=owner;
 insert into public.wallet_transactions(player_id,delta,balance_after,transaction_type,reference_id,description)
 values(uid,-total,buyer_balance,'business_stock_purchase',st.id,'Purchased stock from '||business_name);
 insert into public.wallet_transactions(player_id,delta,balance_after,transaction_type,reference_id,description)
 values(owner,total,seller_balance,'business_stock_sale',st.id,'Business stock sold: '||business_name);
 return total;
end $$;
revoke all on function private.purchase_business_stock(uuid,text,integer,bigint),private.buy_business_stock(uuid,integer) from public,anon;
grant execute on function private.purchase_business_stock(uuid,text,integer,bigint),private.buy_business_stock(uuid,integer) to authenticated;
create or replace function public.purchase_business_stock(p_business_id uuid,p_part_id text,p_quantity integer,p_sale_price bigint) returns bigint language sql security invoker set search_path='' as $$ select private.purchase_business_stock(p_business_id,p_part_id,p_quantity,p_sale_price); $$;
create or replace function public.buy_business_stock(p_stock_id uuid,p_quantity integer) returns bigint language sql security invoker set search_path='' as $$ select private.buy_business_stock(p_stock_id,p_quantity); $$;
revoke all on function public.purchase_business_stock(uuid,text,integer,bigint),public.buy_business_stock(uuid,integer) from public,anon;
grant execute on function public.purchase_business_stock(uuid,text,integer,bigint),public.buy_business_stock(uuid,integer) to authenticated;