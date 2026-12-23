create or replace function private.is_online_drag_member(p_room_id uuid)
returns boolean language sql stable security definer set search_path=''
as $$ select exists(select 1 from public.online_drag_members m where m.room_id=p_room_id and m.player_id=auth.uid()); $$;
revoke all on function private.is_online_drag_member(uuid) from public,anon;
grant execute on function private.is_online_drag_member(uuid) to authenticated;
drop policy if exists "drag room members can view rooms" on public.online_drag_rooms;
create policy "drag room members can view rooms" on public.online_drag_rooms for select to authenticated using(private.is_online_drag_member(id));
drop policy if exists "drag room members can view members" on public.online_drag_members;
create policy "drag room members can view members" on public.online_drag_members for select to authenticated using(private.is_online_drag_member(online_drag_members.room_id));
drop policy if exists "drag room members can view results" on public.online_drag_results;
create policy "drag room members can view results" on public.online_drag_results for select to authenticated using(private.is_online_drag_member(online_drag_results.room_id));
