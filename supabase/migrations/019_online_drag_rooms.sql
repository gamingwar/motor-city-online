-- Friendly online drag rooms: private, two-driver realtime rooms. Results are unranked client-reported practice data.
create table if not exists public.online_drag_rooms (
 id uuid primary key default gen_random_uuid(),
 room_code text not null unique check(room_code ~ '^[A-F0-9]{6}$'),
 host_user_id uuid not null references auth.users(id) on delete cascade,
 status text not null default 'waiting' check(status in('waiting','ready','racing','completed','cancelled')),
 starts_at timestamptz,
 created_at timestamptz not null default now(),
 expires_at timestamptz not null default now()+interval '30 minutes'
);
create table if not exists public.online_drag_members (
 room_id uuid not null references public.online_drag_rooms(id) on delete cascade,
 player_id uuid not null references auth.users(id) on delete cascade,
 vehicle_id uuid not null references public.player_vehicles(id) on delete cascade,
 display_name text not null default 'Driver',
 is_ready boolean not null default false,
 joined_at timestamptz not null default now(),
 primary key(room_id,player_id),
 unique(room_id,vehicle_id)
);
create table if not exists public.online_drag_results (
 room_id uuid not null references public.online_drag_rooms(id) on delete cascade,
 player_id uuid not null references auth.users(id) on delete cascade,
 elapsed_seconds numeric(7,3) not null check(elapsed_seconds between 5 and 60),
 reaction_seconds numeric(6,3) not null check(reaction_seconds between 0 and 5),
 submitted_at timestamptz not null default now(),
 primary key(room_id,player_id)
);
create index if not exists online_drag_rooms_waiting_idx on public.online_drag_rooms(status,created_at desc);
create index if not exists online_drag_members_player_idx on public.online_drag_members(player_id,joined_at desc);
alter table public.online_drag_rooms enable row level security;
alter table public.online_drag_members enable row level security;
alter table public.online_drag_results enable row level security;
grant select on public.online_drag_rooms,public.online_drag_members,public.online_drag_results to authenticated;
drop policy if exists "drag room members can view rooms" on public.online_drag_rooms;
create policy "drag room members can view rooms" on public.online_drag_rooms for select to authenticated using(exists(select 1 from public.online_drag_members m where m.room_id=id and m.player_id=(select auth.uid())));
drop policy if exists "drag room members can view members" on public.online_drag_members;
create policy "drag room members can view members" on public.online_drag_members for select to authenticated using(exists(select 1 from public.online_drag_members mine where mine.room_id=room_id and mine.player_id=(select auth.uid())));
drop policy if exists "drag room members can view results" on public.online_drag_results;
create policy "drag room members can view results" on public.online_drag_results for select to authenticated using(exists(select 1 from public.online_drag_members m where m.room_id=room_id and m.player_id=(select auth.uid())));
create or replace function private.create_online_drag_room(p_vehicle_id uuid)
returns table(room_id uuid,room_code text)
language plpgsql security definer set search_path=''
as $$
declare uid uuid:=auth.uid();rid uuid;code text;display text;
begin
 if uid is null then raise exception 'Sign in to create a race room';end if;
 if not exists(select 1 from public.player_vehicles where id=p_vehicle_id and owner_id=uid) then raise exception 'Choose a vehicle in your online garage';end if;
 if exists(select 1 from public.online_drag_members m join public.online_drag_rooms r on r.id=m.room_id where m.player_id=uid and r.status in('waiting','ready','racing')) then raise exception 'Leave your current online drag room first';end if;
 select coalesce(display_name,'Driver') into display from public.profiles where id=uid;
 code:=upper(substr(encode(gen_random_bytes(4),'hex'),1,6));
 insert into public.online_drag_rooms(room_code,host_user_id) values(code,uid) returning id into rid;
 insert into public.online_drag_members(room_id,player_id,vehicle_id,display_name) values(rid,uid,p_vehicle_id,coalesce(display,'Driver'));
 return query select rid,code;
end $$;
create or replace function private.join_online_drag_room(p_room_code text,p_vehicle_id uuid)
returns uuid language plpgsql security definer set search_path=''
as $$
declare uid uuid:=auth.uid();r public.online_drag_rooms;display text;member_count integer;
begin
 if uid is null then raise exception 'Sign in to join a race';end if;
 if not exists(select 1 from public.player_vehicles where id=p_vehicle_id and owner_id=uid) then raise exception 'Choose a vehicle in your online garage';end if;
 if exists(select 1 from public.online_drag_members m join public.online_drag_rooms rr on rr.id=m.room_id where m.player_id=uid and rr.status in('waiting','ready','racing')) then raise exception 'Leave your current online drag room first';end if;
 select * into r from public.online_drag_rooms where room_code=upper(trim(p_room_code)) for update;
 if not found or r.status<>'waiting' or r.expires_at<now() then raise exception 'Race room not found or no longer accepting drivers';end if;
 select count(*) into member_count from public.online_drag_members where room_id=r.id;
 if member_count>=2 then raise exception 'Race room is full';end if;
 select coalesce(display_name,'Driver') into display from public.profiles where id=uid;
 insert into public.online_drag_members(room_id,player_id,vehicle_id,display_name) values(r.id,uid,p_vehicle_id,coalesce(display,'Driver'));
 return r.id;
end $$;
create or replace function private.set_online_drag_ready(p_room_id uuid,p_ready boolean)
returns text language plpgsql security definer set search_path=''
as $$
declare uid uuid:=auth.uid();n integer;ready_count integer;host uuid;state text;
begin
 if uid is null then raise exception 'Authentication required';end if;
 update public.online_drag_members set is_ready=p_ready where room_id=p_room_id and player_id=uid;
 if not found then raise exception 'You are not in this race room';end if;
 select status,host_user_id into state,host from public.online_drag_rooms where id=p_room_id for update;
 if state not in('waiting','ready') then raise exception 'This race is already underway';end if;
 select count(*),count(*) filter(where is_ready) into n,ready_count from public.online_drag_members where room_id=p_room_id;
 if n=2 and ready_count=2 then update public.online_drag_rooms set status='ready' where id=p_room_id;return 'ready';end if;
 update public.online_drag_rooms set status='waiting' where id=p_room_id;
 return 'waiting';
end $$;
create or replace function private.start_online_drag_room(p_room_id uuid)
returns timestamptz language plpgsql security definer set search_path=''
as $$
declare uid uuid:=auth.uid();r public.online_drag_rooms; n integer;ready_count integer;
begin
 if uid is null then raise exception 'Authentication required';end if;
 select * into r from public.online_drag_rooms where id=p_room_id for update;
 if not found or r.host_user_id<>uid then raise exception 'Only the room host can start the race';end if;
 if r.status<>'ready' then raise exception 'Both drivers must be ready first';end if;
 select count(*),count(*) filter(where is_ready) into n,ready_count from public.online_drag_members where room_id=p_room_id;
 if n<>2 or ready_count<>2 then raise exception 'Two ready drivers are required';end if;
 update public.online_drag_rooms set status='racing',starts_at=now()+interval '4 seconds',expires_at=now()+interval '2 minutes' where id=p_room_id;
 return now()+interval '4 seconds';
end $$;
create or replace function private.submit_online_drag_result(p_room_id uuid,p_elapsed_seconds numeric,p_reaction_seconds numeric)
returns text language plpgsql security definer set search_path=''
as $$
declare uid uuid:=auth.uid();r public.online_drag_rooms;n integer;winner uuid;my_time numeric;other_time numeric;
begin
 if uid is null then raise exception 'Authentication required';end if;
 select * into r from public.online_drag_rooms where id=p_room_id for update;
 if not found or r.status<>'racing' or r.starts_at is null or now()<r.starts_at then raise exception 'Race is not accepting results';end if;
 if not exists(select 1 from public.online_drag_members where room_id=p_room_id and player_id=uid) then raise exception 'You are not in this race';end if;
 if p_elapsed_seconds not between 5 and 60 or p_reaction_seconds not between 0 and 5 then raise exception 'Invalid practice result';end if;
 insert into public.online_drag_results(room_id,player_id,elapsed_seconds,reaction_seconds) values(p_room_id,uid,round(p_elapsed_seconds,3),round(p_reaction_seconds,3)) on conflict(room_id,player_id) do nothing;
 select count(*) into n from public.online_drag_results where room_id=p_room_id;
 if n=2 then
  select player_id into winner from public.online_drag_results where room_id=p_room_id order by elapsed_seconds+reaction_seconds asc limit 1;
  update public.online_drag_rooms set status='completed' where id=p_room_id;
  select elapsed_seconds into my_time from public.online_drag_results where room_id=p_room_id and player_id=uid;
  select elapsed_seconds into other_time from public.online_drag_results where room_id=p_room_id and player_id<>uid;
  return case when my_time<other_time then 'results_ready' else 'results_ready' end;
 end if;
 return 'result_saved_waiting_for_opponent';
end $$;
create or replace function private.leave_online_drag_room(p_room_id uuid)
returns void language plpgsql security definer set search_path=''
as $$
declare uid uuid:=auth.uid();host uuid;
begin
 if uid is null then raise exception 'Authentication required';end if;
 select host_user_id into host from public.online_drag_rooms where id=p_room_id for update;
 if not found or not exists(select 1 from public.online_drag_members where room_id=p_room_id and player_id=uid) then raise exception 'Race room not found';end if;
 if host=uid then update public.online_drag_rooms set status='cancelled' where id=p_room_id;
 else delete from public.online_drag_members where room_id=p_room_id and player_id=uid;update public.online_drag_rooms set status='waiting' where id=p_room_id and status in('waiting','ready');end if;
end $$;
revoke all on function private.create_online_drag_room(uuid),private.join_online_drag_room(text,uuid),private.set_online_drag_ready(uuid,boolean),private.start_online_drag_room(uuid),private.submit_online_drag_result(uuid,numeric,numeric),private.leave_online_drag_room(uuid) from public,anon;
grant execute on function private.create_online_drag_room(uuid),private.join_online_drag_room(text,uuid),private.set_online_drag_ready(uuid,boolean),private.start_online_drag_room(uuid),private.submit_online_drag_result(uuid,numeric,numeric),private.leave_online_drag_room(uuid) to authenticated;
create or replace function public.create_online_drag_room(p_vehicle_id uuid) returns table(room_id uuid,room_code text) language sql security invoker set search_path='' as $$ select * from private.create_online_drag_room(p_vehicle_id); $$;
create or replace function public.join_online_drag_room(p_room_code text,p_vehicle_id uuid) returns uuid language sql security invoker set search_path='' as $$ select private.join_online_drag_room(p_room_code,p_vehicle_id); $$;
create or replace function public.set_online_drag_ready(p_room_id uuid,p_ready boolean) returns text language sql security invoker set search_path='' as $$ select private.set_online_drag_ready(p_room_id,p_ready); $$;
create or replace function public.start_online_drag_room(p_room_id uuid) returns timestamptz language sql security invoker set search_path='' as $$ select private.start_online_drag_room(p_room_id); $$;
create or replace function public.submit_online_drag_result(p_room_id uuid,p_elapsed_seconds numeric,p_reaction_seconds numeric) returns text language sql security invoker set search_path='' as $$ select private.submit_online_drag_result(p_room_id,p_elapsed_seconds,p_reaction_seconds); $$;
create or replace function public.leave_online_drag_room(p_room_id uuid) returns void language sql security invoker set search_path='' as $$ select private.leave_online_drag_room(p_room_id); $$;
revoke all on function public.create_online_drag_room(uuid),public.join_online_drag_room(text,uuid),public.set_online_drag_ready(uuid,boolean),public.start_online_drag_room(uuid),public.submit_online_drag_result(uuid,numeric,numeric),public.leave_online_drag_room(uuid) from public,anon;
grant execute on function public.create_online_drag_room(uuid),public.join_online_drag_room(text,uuid),public.set_online_drag_ready(uuid,boolean),public.start_online_drag_room(uuid),public.submit_online_drag_result(uuid,numeric,numeric),public.leave_online_drag_room(uuid) to authenticated;
drop policy if exists "mco drag room channel read authorization" on realtime.messages;
create policy "mco drag room channel read authorization" on realtime.messages for select to authenticated using(
 extension in('broadcast','presence')
 and realtime.topic() ~ '^drag:[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
 and exists(select 1 from public.online_drag_members m where m.room_id=substring(realtime.topic() from 6 for 36)::uuid and m.player_id=(select auth.uid())));
drop policy if exists "mco drag room channel write authorization" on realtime.messages;
create policy "mco drag room channel write authorization" on realtime.messages for insert to authenticated with check(
 extension in('broadcast','presence')
 and realtime.topic() ~ '^drag:[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
 and exists(select 1 from public.online_drag_members m where m.room_id=substring(realtime.topic() from 6 for 36)::uuid and m.player_id=(select auth.uid())));
