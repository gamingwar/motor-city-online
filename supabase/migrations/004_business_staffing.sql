-- AI and player employee hiring for player-owned automotive businesses.
create table if not exists public.business_employee_invites(
 id uuid primary key default gen_random_uuid(),business_id uuid not null references public.player_businesses(id) on delete cascade,
 owner_id uuid not null references auth.users(id) on delete cascade,invited_player_id uuid not null references auth.users(id) on delete cascade,
 wage_per_day bigint not null default 0 check(wage_per_day between 0 and 50000),
 status text not null default 'pending' check(status in('pending','accepted','declined','cancelled')),
 created_at timestamptz not null default now(),responded_at timestamptz,unique(business_id,invited_player_id));
create index if not exists business_invites_inbox_idx on public.business_employee_invites(invited_player_id,status,created_at desc);
alter table public.business_employee_invites enable row level security;
drop policy if exists "business invites visible to owner or invited player" on public.business_employee_invites;
create policy "business invites visible to owner or invited player" on public.business_employee_invites for select to authenticated using(owner_id=(select auth.uid()) or invited_player_id=(select auth.uid()));
revoke all on public.business_employee_invites from anon,authenticated;
grant select on public.business_employee_invites to authenticated;
grant all on public.business_employee_invites to service_role;
create or replace function public.hire_npc_employee(p_business_id uuid,p_role text,p_wage bigint default 0) returns uuid language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid();new_id uuid;begin
if uid is null then raise exception 'Authentication required';end if;if p_role not in('mechanic','sales','restoration','detailer','manager') then raise exception 'Invalid AI employee role';end if;
if p_wage<0 or p_wage>50000 then raise exception 'Invalid wage';end if;if not exists(select 1 from public.player_businesses where id=p_business_id and owner_id=uid) then raise exception 'Business not owned';end if;
insert into public.business_employees(business_id,npc_role,wage_per_day) values(p_business_id,p_role,p_wage) returning id into new_id;return new_id;end $$;
create or replace function public.invite_business_employee(p_business_id uuid,p_username text,p_wage bigint default 0) returns uuid language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid();target uuid;invite_id uuid;begin
if uid is null then raise exception 'Authentication required';end if;if p_wage<0 or p_wage>50000 then raise exception 'Invalid wage';end if;
if not exists(select 1 from public.player_businesses where id=p_business_id and owner_id=uid) then raise exception 'Business not owned';end if;
select id into target from public.profiles where lower(username)=lower(trim(p_username));if target is null then raise exception 'Player username not found';end if;if target=uid then raise exception 'You already own this business';end if;
if exists(select 1 from public.business_employees where business_id=p_business_id and player_id=target) then raise exception 'Player already works here';end if;
insert into public.business_employee_invites(business_id,owner_id,invited_player_id,wage_per_day) values(p_business_id,uid,target,p_wage)
on conflict(business_id,invited_player_id) do update set owner_id=excluded.owner_id,wage_per_day=excluded.wage_per_day,status='pending',created_at=now(),responded_at=null returning id into invite_id;return invite_id;end $$;
create or replace function public.respond_business_employee_invite(p_invite_id uuid,p_accept boolean) returns void language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid();inv public.business_employee_invites;begin
if uid is null then raise exception 'Authentication required';end if;select * into inv from public.business_employee_invites where id=p_invite_id and invited_player_id=uid and status='pending' for update;
if not found then raise exception 'Invitation unavailable';end if;update public.business_employee_invites set status=case when p_accept then 'accepted' else 'declined' end,responded_at=now() where id=inv.id;
if p_accept then insert into public.business_employees(business_id,player_id,wage_per_day) values(inv.business_id,uid,inv.wage_per_day);end if;end $$;
create or replace function public.remove_business_employee(p_business_id uuid,p_employee_id uuid) returns void language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid();begin if uid is null then raise exception 'Authentication required';end if;if not exists(select 1 from public.player_businesses where id=p_business_id and owner_id=uid) then raise exception 'Business not owned';end if;delete from public.business_employees where id=p_employee_id and business_id=p_business_id;end $$;
revoke all on function public.hire_npc_employee(uuid,text,bigint),public.invite_business_employee(uuid,text,bigint),public.respond_business_employee_invite(uuid,boolean),public.remove_business_employee(uuid,uuid) from public,anon;
grant execute on function public.hire_npc_employee(uuid,text,bigint),public.invite_business_employee(uuid,text,bigint),public.respond_business_employee_invite(uuid,boolean),public.remove_business_employee(uuid,uuid) to authenticated;