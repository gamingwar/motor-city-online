create or replace function private.create_online_drag_room(p_vehicle_id uuid)
returns table(room_id uuid,room_code text)
language plpgsql security definer set search_path=''
as $$
declare uid uuid:=auth.uid();rid uuid;code text;display text;
begin
 if uid is null then raise exception 'Sign in to create a race room';end if;
 perform pg_advisory_xact_lock(hashtextextended(uid::text,0));
 update public.online_drag_rooms set status='cancelled' where status in('waiting','ready','racing') and expires_at<now();
 if not exists(select 1 from public.player_vehicles where id=p_vehicle_id and owner_id=uid) then raise exception 'Choose a vehicle in your online garage';end if;
 if exists(select 1 from public.online_drag_members m join public.online_drag_rooms r on r.id=m.room_id where m.player_id=uid and r.status in('waiting','ready','racing') and r.expires_at>now()) then raise exception 'Leave your current online drag room first';end if;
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
 perform pg_advisory_xact_lock(hashtextextended(uid::text,0));
 if not exists(select 1 from public.player_vehicles where id=p_vehicle_id and owner_id=uid) then raise exception 'Choose a vehicle in your online garage';end if;
 if exists(select 1 from public.online_drag_members m join public.online_drag_rooms rr on rr.id=m.room_id where m.player_id=uid and rr.status in('waiting','ready','racing') and rr.expires_at>now()) then raise exception 'Leave your current online drag room first';end if;
 select * into r from public.online_drag_rooms where room_code=upper(trim(p_room_code)) for update;
 if not found or r.status<>'waiting' or r.expires_at<now() then raise exception 'Race room not found or no longer accepting drivers';end if;
 select count(*) into member_count from public.online_drag_members where room_id=r.id;
 if member_count>=2 then raise exception 'Race room is full';end if;
 select coalesce(display_name,'Driver') into display from public.profiles where id=uid;
 insert into public.online_drag_members(room_id,player_id,vehicle_id,display_name) values(r.id,uid,p_vehicle_id,coalesce(display,'Driver'));
 return r.id;
end $$;