-- Private Realtime presence and broadcast access is limited to authenticated users in an active city instance.
drop policy if exists "mco city channel read authorization" on realtime.messages;
create policy "mco city channel read authorization" on realtime.messages for select to authenticated using(
 extension in('broadcast','presence')
 and realtime.topic() ~ '^city:[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}:live$'
 and exists(select 1 from public.city_instances ci where ci.id=substring(realtime.topic() from 6 for 36)::uuid and ci.status='online'));
drop policy if exists "mco city channel write authorization" on realtime.messages;
create policy "mco city channel write authorization" on realtime.messages for insert to authenticated with check(
 extension in('broadcast','presence')
 and realtime.topic() ~ '^city:[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}:live$'
 and exists(select 1 from public.city_instances ci where ci.id=substring(realtime.topic() from 6 for 36)::uuid and ci.status='online'));