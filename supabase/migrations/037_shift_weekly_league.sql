-- Weekly time trial rankings and achievement rewards are based only on settled server contracts.
create table private.shift_weekly_claims (
 player_id uuid not null references auth.users(id) on delete cascade,
 week_start date not null,
 objective text not null check(objective in('starter','contender','winner','speedster')),
 cash_reward bigint not null check(cash_reward>0),
 rep_reward bigint not null check(rep_reward>0),
 claimed_at timestamptz not null default clock_timestamp(),
 primary key(player_id,week_start,objective)
);
alter table private.shift_weekly_claims enable row level security;
revoke all on private.shift_weekly_claims from public,anon,authenticated;
create index shift_contract_week_idx on public.shift_drag_contracts(finished_at,event_class,player_id,elapsed_seconds) where status='finished';
create index shift_contract_personal_idx on public.shift_drag_contracts(player_id,finished_at) where status='finished';

create function private.shift_week_start() returns date language sql stable set search_path='' as $$
 select date_trunc('week',now() at time zone 'UTC')::date;
$$;
revoke all on function private.shift_week_start() from public,anon,authenticated;

create function private.shift_weekly_objectives(p_uid uuid,p_week date)
returns table(objective text,label text,target bigint,progress bigint,cash_reward bigint,rep_reward bigint,claimed boolean)
language sql stable security invoker set search_path='' as $$
 with stats as (
 select count(*) as races, count(*) filter(where won) as wins,
 count(*) filter(where elapsed_seconds<=12) as fast
 from public.shift_drag_contracts
 where player_id=p_uid and status='finished'
 and finished_at>=p_week::timestamp at time zone 'UTC'
 and finished_at<(p_week+7)::timestamp at time zone 'UTC'
 ), goals as (
 select v.* from stats cross join lateral (values
 ('starter','Complete 3 verified races',3::bigint,stats.races,1200::bigint,4::bigint),
 ('contender','Complete 12 verified races',12::bigint,stats.races,3500::bigint,10::bigint),
 ('winner','Win 5 verified races',5::bigint,stats.wins,2500::bigint,8::bigint),
 ('speedster','Run a 12-second or faster pass',1::bigint,stats.fast,2000::bigint,6::bigint)
 ) as v(objective,label,target,progress,cash_reward,rep_reward)
 )
 select g.*,exists(select 1 from private.shift_weekly_claims c where c.player_id=p_uid and c.week_start=p_week and c.objective=g.objective)
 from goals g;
$$;
revoke all on function private.shift_weekly_objectives(uuid,date) from public,anon,authenticated;

create function private.shift_league_dashboard(p_previous boolean default false)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare uid uuid:=auth.uid();week date;result jsonb;
begin
 if uid is null then raise exception 'Sign in first';end if;
 week:=private.shift_week_start()-case when p_previous then 7 else 0 end;
 with best as (
   select distinct on(c.event_class,c.player_id) c.event_class,c.player_id,c.vehicle_name,c.elapsed_seconds,c.finished_at
   from public.shift_drag_contracts c where c.status='finished'
   and c.finished_at>=week::timestamp at time zone 'UTC'
   and c.finished_at<(week+7)::timestamp at time zone 'UTC'
   order by c.event_class,c.player_id,c.elapsed_seconds,c.finished_at,c.id
 ), ranked as (
   select b.*,row_number() over(partition by event_class order by elapsed_seconds,finished_at,player_id) as rank
   from best b
 ), board as (
   select r.event_class,r.rank,coalesce(p.username,'Driver') as driver,r.vehicle_name,r.elapsed_seconds,(r.player_id=uid) as is_you
   from ranked r left join public.profiles p on p.id=r.player_id where r.rank<=10 or r.player_id=uid
 ), weekly as (
 select count(*) races,count(*) filter(where won) wins,min(elapsed_seconds) best_et,coalesce(sum(payout-entry_fee),0) net
 from public.shift_drag_contracts where status='finished' and player_id=uid
 and finished_at>=week::timestamp at time zone 'UTC' and finished_at<(week+7)::timestamp at time zone 'UTC'
 ), lifetime as (
 select count(*) races,count(*) filter(where won) wins,min(elapsed_seconds) best_et,coalesce(sum(payout-entry_fee),0) net
 from public.shift_drag_contracts where status='finished' and player_id=uid
 )
 select jsonb_build_object('week_start',week,'week_end',week+7,'previous',coalesce(p_previous,false),
  'weekly',(select to_jsonb(w) from weekly w),'lifetime',(select to_jsonb(l) from lifetime l),
  'leaderboard',coalesce((select jsonb_agg(to_jsonb(b) order by b.event_class,b.rank) from board b),'[]'::jsonb),
  'objectives',coalesce((select jsonb_agg(to_jsonb(o)) from private.shift_weekly_objectives(uid,week) o),'[]'::jsonb)
 ) into result;
 return result;
end $$;
create function public.shift_league_dashboard(p_previous boolean default false) returns jsonb
language sql stable security invoker set search_path='' as $$select private.shift_league_dashboard(p_previous);$$;

create function private.claim_shift_weekly_objective(p_objective text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid();week date:=private.shift_week_start();goal record;balance bigint;
begin
 if uid is null then raise exception 'Sign in first';end if;
 select * into goal from private.shift_weekly_objectives(uid,week) where objective=p_objective;
 if not found then raise exception 'Unknown objective';end if;
 if goal.progress<goal.target then raise exception 'Objective is not complete';end if;
 insert into private.shift_weekly_claims(player_id,week_start,objective,cash_reward,rep_reward)
 values(uid,week,p_objective,goal.cash_reward,goal.rep_reward) on conflict do nothing;
 if not found then raise exception 'Objective already claimed this week';end if;
 update public.player_wallets set cash=cash+goal.cash_reward,reputation=reputation+goal.rep_reward,updated_at=clock_timestamp()
 where player_id=uid returning cash into balance;
 if not found then raise exception 'Wallet missing';end if;
 insert into public.wallet_transactions(player_id,delta,balance_after,transaction_type,description)
 values(uid,goal.cash_reward,balance,'race_reward','Weekly league: '||goal.label);
 return jsonb_build_object('cash_reward',goal.cash_reward,'rep_reward',goal.rep_reward,'balance',balance);
end $$;
create function public.claim_shift_weekly_objective(p_objective text) returns jsonb
language sql security invoker set search_path='' as $$select private.claim_shift_weekly_objective(p_objective);$$;
revoke all on function private.shift_league_dashboard(boolean),private.claim_shift_weekly_objective(text),public.shift_league_dashboard(boolean),public.claim_shift_weekly_objective(text) from public,anon;
grant execute on function private.shift_league_dashboard(boolean),private.claim_shift_weekly_objective(text),public.shift_league_dashboard(boolean),public.claim_shift_weekly_objective(text) to authenticated;

-- Record personal bests for verified contracts on settlement, including existing stats rows.
create function private.shift_record_verified_best() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.status='finished' and old.status is distinct from new.status then
  update public.vehicle_lifetime_stats
   set best_elapsed_seconds=least(coalesce(best_elapsed_seconds,new.elapsed_seconds),new.elapsed_seconds)
   where vehicle_id=new.vehicle_id;
 end if;
 return new;
end $$;
revoke all on function private.shift_record_verified_best() from public,anon,authenticated;
create trigger shift_record_verified_best after update of status on public.shift_drag_contracts
 for each row execute function private.shift_record_verified_best();
