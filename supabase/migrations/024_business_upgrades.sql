alter table public.wallet_transactions drop constraint if exists wallet_transactions_transaction_type_check;
alter table public.wallet_transactions add constraint wallet_transactions_transaction_type_check check(transaction_type in('welcome_grant','daily_reward','vehicle_purchase','part_purchase','marketplace_purchase','marketplace_sale','business_license','business_upgrade','race_reward','repair','business_wage','business_revenue','crew_contribution','crew_withdrawal','territory_investment','auction_bid','auction_refund','auction_sale','garage_expansion'));
create or replace function private.upgrade_player_business(p_business_id uuid)
returns integer language plpgsql security definer set search_path=''
as $$
declare uid uuid:=auth.uid();b public.player_businesses;cost bigint;balance bigint;new_level integer;
begin
 if uid is null then raise exception 'Authentication required';end if;
 select * into b from public.player_businesses where id=p_business_id and owner_id=uid for update;
 if not found then raise exception 'Business not owned';end if;
 if b.level>=20 then raise exception 'Business is already max level';end if;
 cost:=5000*b.level;
 update public.player_wallets set cash=cash-cost,updated_at=now() where player_id=uid and cash>=cost;
 if not found then raise exception 'Insufficient funds. Upgrade cost: $'||cost;end if;
 update public.player_businesses set level=level+1 where id=b.id returning level into new_level;
 select cash into balance from public.player_wallets where player_id=uid;
 insert into public.wallet_transactions(player_id,delta,balance_after,transaction_type,reference_id,description)
 values(uid,-cost,balance,'business_upgrade',b.id,'Upgraded '||b.name||' to level '||new_level);
 return new_level;
end $$;
revoke all on function private.upgrade_player_business(uuid) from public,anon;
grant execute on function private.upgrade_player_business(uuid) to authenticated;
create or replace function public.upgrade_player_business(p_business_id uuid) returns integer language sql security invoker set search_path='' as $$ select private.upgrade_player_business(p_business_id); $$;
revoke all on function public.upgrade_player_business(uuid) from public,anon;
grant execute on function public.upgrade_player_business(uuid) to authenticated;