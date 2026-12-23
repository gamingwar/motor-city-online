drop policy if exists "drag room members can view members" on public.online_drag_members;
create policy "drag room members can view members" on public.online_drag_members for select to authenticated
using(exists(select 1 from public.online_drag_members mine where mine.room_id=online_drag_members.room_id and mine.player_id=(select auth.uid())));
drop policy if exists "drag room members can view results" on public.online_drag_results;
create policy "drag room members can view results" on public.online_drag_results for select to authenticated
using(exists(select 1 from public.online_drag_members mine where mine.room_id=online_drag_results.room_id and mine.player_id=(select auth.uid())));
