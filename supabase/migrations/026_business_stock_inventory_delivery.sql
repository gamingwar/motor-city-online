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
 insert into public.player_inventory(owner_id,part_id,quantity) values(uid,st.part_id,p_quantity)
 on conflict(owner_id,part_id) do update set quantity=public.player_inventory.quantity+excluded.quantity;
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
revoke all on function private.buy_business_stock(uuid,integer) from public,anon;
grant execute on function private.buy_business_stock(uuid,integer) to authenticated;
create or replace function public.buy_business_stock(p_stock_id uuid,p_quantity integer) returns bigint language sql security invoker set search_path='' as $$ select private.buy_business_stock(p_stock_id,p_quantity); $$;
revoke all on function public.buy_business_stock(uuid,integer) from public,anon;
grant execute on function public.buy_business_stock(uuid,integer) to authenticated;