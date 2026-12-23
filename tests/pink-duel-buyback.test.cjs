const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const duel=fs.readFileSync('supabase/migrations/038_shift_pink_slip_duels.sql','utf8'),buy=fs.readFileSync('supabase/migrations/039_shift_workshop_buyback.sql','utf8'),guard=fs.readFileSync('supabase/migrations/040_shift_vehicle_reservation_hardening.sql','utf8'),cloud=fs.readFileSync('cloud.js','utf8'),html=fs.readFileSync('index.html','utf8');
test('pink slips are participant-only, server simulated, and settled exactly once',()=>{
 assert.match(duel,/alter table public.shift_pink_duels enable row level security/);
 assert.match(duel,/auth.uid\(\)\) in\(challenger_id,opponent_id\)/);
 assert.match(duel,/revoke all on public.shift_pink_duels from public,anon,authenticated/);
 assert.match(duel,/where id=p_duel and uid in\(challenger_id,opponent_id\) for update/);
 assert.match(duel,/if d.status<>'pending' then return d/);
 assert.match(duel,/private.shift_duel_et\(d.challenger_vehicle_id\)/);
 assert.match(duel,/set_config\('mco.vehicle_transfer_type','pink_slip',true\)/);
 assert.match(duel,/update public.vehicle_builds set owner_id=winner/);
 assert.match(duel,/ac<2 or bc<2/);
});
test('reserved cars cannot be transferred, listed, auctioned or used in overlapping events',()=>{
 assert.match(duel,/before insert or update of owner_id on public.player_vehicles/);
 for(const table of ['marketplace_listings','vehicle_auctions','business_service_orders','shift_drag_contracts'])assert.match(duel,new RegExp('on public\\.'+table+' for each row'));
 assert.match(guard,/select owner_id into owner from public.player_vehicles where id=vid for update/);
 assert.match(guard,/owner is distinct from actor/);
 assert.match(guard,/Vehicle already reserved by a listing or auction/);
});
test('NPC buyback checks inventory and fixed prices, and tuning locks current owner',()=>{
 assert.match(buy,/part.price\*\.40/);assert.match(buy,/qty<p_quantity/);
 assert.match(buy,/delete from public.player_inventory/);
 assert.match(buy,/cash=cash\+proceeds/);
 assert.match(buy,/wallet_transactions/);assert.match(buy,/revoke all on function .*sell_shift_inventory_part.* from public,anon/);
 assert.match(buy,/where id=p_vehicle_id and owner_id=uid for update/);
});
test('online UI exposes private invites, explicit acceptance and instant buyback',()=>{
 assert.match(cloud,/pink:"Pink slips"/);assert.match(cloud,/rpc\/create_shift_pink_duel/);assert.match(cloud,/rpc\/answer_shift_pink_duel/);
 assert.match(cloud,/confirm\("Stake "/);assert.match(cloud,/rpc\/sell_shift_inventory_part/);
 assert.match(html,/data-online-section-link="pink"/);
});
test('lifetime online record separates verified contracts and pink slips from practice',()=>{
 const stats=fs.readFileSync('supabase/migrations/041_shift_driver_record.sql','utf8');
 assert.match(stats,/security invoker/);
 assert.match(stats,/where player_id=uid and status='finished'/);
 assert.match(stats,/uid in\(challenger_id,opponent_id\) and status='settled'/);
 assert.match(stats,/not in\('server_contract','server_pink_duel'\)/);
 assert.match(stats,/wallet_transactions where player_id=uid/);
 assert.match(stats,/revoke all on function public.shift_driver_record\(\) from public,anon/);
 assert.match(cloud,/rpc\/shift_driver_record/);
 assert.match(html,/data-online-section-link="record"/);
});
