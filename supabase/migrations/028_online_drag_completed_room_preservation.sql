create or replace function private.leave_online_drag_room(p_room_id uuid)
returns void language plpgsql security definer set search_path=''
as $$
declare uid uuid:=auth.uid();host uuid;state text;
begin
 if uid is null then raise exception 'Authentication required';end if;
 select host_user_id,status into host,state from public.online_drag_rooms where id=p_room_id for update;
 if not found or not exists(select 1 from public.online_drag_members where room_id=p_room_id and player_id=uid) then raise exception 'Race room not found';end if;
 if host=uid then
  update public.online_drag_rooms set status='cancelled' where id=p_room_id;
 else
  delete from public.online_drag_members where room_id=p_room_id and player_id=uid;
  update public.online_drag_rooms set status=case when state='racing' then 'cancelled' when state in('waiting','ready') then 'waiting' else state end where id=p_room_id;
 end if;
end $$;
revoke all on function private.leave_online_drag_room(uuid) from public,anon;
grant execute on function private.leave_online_drag_room(uuid) to authenticated;
create or replace function public.leave_online_drag_room(p_room_id uuid) returns void language sql security invoker set search_path='' as $$ select private.leave_online_drag_room(p_room_id); $$;
revoke all on function public.leave_online_drag_room(uuid) from public,anon;
grant execute on function public.leave_online_drag_room(uuid) to authenticated;