create index if not exists online_drag_rooms_expiry_idx on public.online_drag_rooms(expires_at);
create or replace function private.create_online_drag_room(p_vehicle_id uuid)
returns table(room_id uuid,room_code text)
language plpgsql security definer set search_path=''
as $$
declare uid uuid:=auth.uid();rid uuid;code text;display text;
begin
 if uid is null then raise exception 'Sign in to create a race room';end if;
 update public.online_drag_rooms set status='cancelled' where status in('waiting','ready','racing') and expires_at<now();
 if not exists(select 1 from public.player_vehicles where id=p_vehicle_id and owner_id=uid) then raise exception 'Choose a vehicle in your online garage';end if;
 if exists(select 1 from public.online_drag_members m join public.online_drag_rooms r on r.id=m.room_id where m.player_id=uid and r.status in('waiting','ready','racing') and r.expires_at>now()) then raise exception 'Leave your current online drag room first';end if;
 select coalesce(display_name,'Driver') into display from public.profiles where id=uid;
 code:=upper(substr(encode(gen_random_bytes(4),'hex'),1,6));
 insert into public.online_drag_rooms(room_code,host_user_id) values(code,uid) returning id into rid;
 insert into public.online_drag_members(room_id,player_id,vehicle_id,display_name) values(rid,uid,p_vehicle_id,coalesce(display,'Driver'));
 return query select rid,code;
end $$;
create or replace function private.set_online_drag_ready(p_room_id uuid,p_ready boolean)
returns text language plpgsql security definer set search_path=''
as $$
declare uid uuid:=auth.uid();n integer;ready_count integer;state text;expiry timestamptz;
begin
 if uid is null then raise exception 'Authentication required';end if;
 update public.online_drag_members set is_ready=p_ready where room_id=p_room_id and player_id=uid;
 if not found then raise exception 'You are not in this race room';end if;
 select status,expires_at into state,expiry from public.online_drag_rooms where id=p_room_id for update;
 if state not in('waiting','ready') or expiry<now() then raise exception 'This race room has expired or is already underway';end if;
 select count(*),count(*) filter(where is_ready) into n,ready_count from public.online_drag_members where room_id=p_room_id;
 if n=2 and ready_count=2 then update public.online_drag_rooms set status='ready' where id=p_room_id;return 'ready';end if;
 update public.online_drag_rooms set status='waiting' where id=p_room_id;
 return 'waiting';
end $$;
create or replace function private.start_online_drag_room(p_room_id uuid)
returns timestamptz language plpgsql security definer set search_path=''
as $$
declare uid uuid:=auth.uid();r public.online_drag_rooms;n integer;ready_count integer;start_time timestamptz;
begin
 if uid is null then raise exception 'Authentication required';end if;
 select * into r from public.online_drag_rooms where id=p_room_id for update;
 if not found or r.host_user_id<>uid then raise exception 'Only the room host can start the race';end if;
 if r.status<>'ready' or r.expires_at<now() then raise exception 'Room is expired or both drivers are not ready';end if;
 select count(*),count(*) filter(where is_ready) into n,ready_count from public.online_drag_members where room_id=p_room_id;
 if n<>2 or ready_count<>2 then raise exception 'Two ready drivers are required';end if;
 start_time:=now()+interval '4 seconds';
 update public.online_drag_rooms set status='racing',starts_at=start_time,expires_at=start_time+interval '2 minutes' where id=p_room_id;
 return start_time;
end $$;
create or replace function private.submit_online_drag_result(p_room_id uuid,p_elapsed_seconds numeric,p_reaction_seconds numeric)
returns text language plpgsql security definer set search_path=''
as $$
declare uid uuid:=auth.uid();r public.online_drag_rooms;n integer;
begin
 if uid is null then raise exception 'Authentication required';end if;
 select * into r from public.online_drag_rooms where id=p_room_id for update;
 if not found or r.status<>'racing' or r.starts_at is null or r.expires_at<now() or now()<r.starts_at then raise exception 'Race is not accepting results';end if;
 if not exists(select 1 from public.online_drag_members where room_id=p_room_id and player_id=uid) then raise exception 'You are not in this race';end if;
 if p_elapsed_seconds not between 5 and 60 or p_reaction_seconds not between 0 and 5 then raise exception 'Invalid practice result';end if;
 insert into public.online_drag_results(room_id,player_id,elapsed_seconds,reaction_seconds) values(p_room_id,uid,round(p_elapsed_seconds,3),round(p_reaction_seconds,3)) on conflict(room_id,player_id) do nothing;
 select count(*) into n from public.online_drag_results where room_id=p_room_id;
 if n=2 then update public.online_drag_rooms set status='completed' where id=p_room_id;return 'results_ready';end if;
 return 'result_saved_waiting_for_opponent';
end $$;
