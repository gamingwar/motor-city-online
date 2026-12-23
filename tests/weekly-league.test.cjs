const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const sql=fs.readFileSync('supabase/migrations/037_shift_weekly_league.sql','utf8'),cloud=fs.readFileSync('cloud.js','utf8'),html=fs.readFileSync('index.html','utf8');
const art=require('../drag-art.js');
test('league ranks only settled server contracts, using one result per class and driver',()=>{
 assert.match(sql,/distinct on\(c.event_class,c.player_id\)/i);
 assert.match(sql,/c.status='finished'/);
 assert.match(sql,/row_number\(\) over\(partition by event_class/);
 assert.match(sql,/at time zone 'UTC'/i);
 assert.match(sql,/r.rank<=10 or r.player_id=uid/);
});
test('weekly rewards are server checked, atomic and inaccessible to clients',()=>{
 assert.match(sql,/primary key\(player_id,week_start,objective\)/);
 assert.match(sql,/alter table private.shift_weekly_claims enable row level security/);
 assert.match(sql,/goal.progress<goal.target/);
 assert.match(sql,/on conflict do nothing/);
 assert.match(sql,/revoke all on private.shift_weekly_claims from public,anon,authenticated/);
 assert.match(sql,/cash=cash\+goal.cash_reward/);
});
test('league UI uses safe text elements, server data and navigable sections',()=>{
 assert.match(cloud,/rpc\/shift_league_dashboard/);
 assert.match(cloud,/rpc\/claim_shift_weekly_objective/);
 assert.match(cloud,/leagueText\("b",r.driver/);
 assert.match(cloud,/league:"League"/);
 assert.match(html,/data-online-section-link="league"/);
});
test('drag artwork is lightweight and uses ten distinct silhouettes and safe paint',()=>{
 assert.equal(Object.keys(art.profiles).length,10);
 assert.equal(new Set(Object.values(art.profiles).map(JSON.stringify)).size,10);
 assert.equal(art.validColor('#111316'),'#111316');
 assert.equal(art.validColor('invalid-color'),'#5a9daf');
 let draws=0;
 const ctx=new Proxy({createLinearGradient(){return {addColorStop(){}}}},{get(o,k){return k in o?o[k]:(...args)=>{draws++}}});
 for(const id of Object.keys(art.profiles))art.draw({getContext:()=>ctx},id,'#111316',2);
 assert.ok(draws>100);
 assert.match(html,/drag-art\.js/);assert.match(html,/drawDragCars\(\)/);
});
test('garage keeps vehicle selection visible and separates maintenance, tuning and history',()=>{
 for(const panel of ['overview','parts','tune','service','history'])assert.match(html,new RegExp('data-garage-tab="'+panel+'"'));
 assert.match(html,/id="shiftPartsStatus"/);assert.match(html,/id="shiftGlovebox"/);
 assert.match(html,/id="ledgerScope"/);assert.match(html,/s.owned.includes\(c.id\)/);
 assert.match(html,/p.hidden=!p.dataset.garageView.split/);
});
