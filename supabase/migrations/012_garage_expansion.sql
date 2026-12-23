create or replace function private.expand_garage(p_slots integer default 1) returns integer language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid();g public.garages;cost bigint;balance bigint;new_capacity integer;
begin if uid is null then raise exception 'Authentication required';end if;if p_slots<1 or p_slots>5 then raise exception 'You can add between one and five slots at a time';end if;perform private.initialize_motor_city_player();
select * into g from public.garages where owner_id=uid order by created_at limit 1 for update;if not found then raise exception 'Garage not found';end if;
new_capacity:=g.capacity+p_slots;if new_capacity>50 then raise exception 'Garage capacity is limited to 50 vehicles';end if;cost:=p_slots*5000;
update public.player_wallets set cash=cash-cost,updated_at=now() where player_id=uid and cash>=cost;if not found then raise exception 'Insufficient funds';end if;
update public.garages set capacity=new_capacity where id=g.id;select cash into balance from public.player_wallets where player_id=uid;
insert into public.wallet_transactions(player_id,delta,balance_after,transaction_type,reference_id,description) values(uid,-cost,balance,'garage_expansion',g.id,'Expanded garage by '||p_slots||' slot(s)');return new_capacity;end $$;
alter table public.wallet_transactions drop constraint if exists wallet_transactions_transaction_type_check;
alter table public.wallet_transactions add constraint wallet_transactions_transaction_type_check check(transaction_type in('welcome_grant','vehicle_purchase','part_purchase','marketplace_purchase','marketplace_sale','business_license','race_reward','repair','business_wage','crew_contribution','crew_withdrawal','territory_investment','auction_bid','auction_refund','auction_sale','garage_expansion'));
revoke all on function private.expand_garage(integer) from public,anon;grant execute on function private.expand_garage(integer) to authenticated;
create or replace function public.expand_garage(p_slots integer default 1) returns integer language sql security invoker set search_path='' as $$ select private.expand_garage(p_slots); $$;
revoke all on function public.expand_garage(integer) from public,anon;grant execute on function public.expand_garage(integer) to authenticated;