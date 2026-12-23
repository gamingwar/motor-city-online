const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const w=require('../workshop.js'),g=require('../game-engine.js');
const base={hp:350,weight:3400,condition:100,grip:1,cooling:1};
const tune={gears:[3.2,2.1,1.5,1,.8],finalDrive:3.73,tire:'street',front:50,rear:50,revLimiter:7600};
test('workshop catalog has unique component IDs and replacement slots',()=>{
 assert.equal(w.parts.length,38);assert.equal(new Set(w.parts.map(p=>p.id)).size,38);
 assert.deepEqual(w.install(['intake','exhaust'],'intake_race'),['exhaust','intake_race']);
 assert.deepEqual(w.normalize(['intake','intake_race','unknown']),['intake_race']);
});
test('dyno accounts for tuning and wear; performance components affect their intended systems',()=>{
 const build=w.build(base,['turbo_street','tires_slick','radiator','weight_stage3','coilovers_race'],{boost:10});
 assert.ok(build.hp>435&&build.weight<3400&&build.grip>1&&build.handling>1&&build.cooling>1);
 const healthy=w.dyno(base,['intake'],tune,100),worn=w.dyno(base,['intake'],tune,60);
 assert.ok(healthy.peakHP>worn.peakHP&&healthy.peakTorque>worn.peakTorque);
 assert.ok(healthy.data.every(p=>p.rpm<=7600&&p.hp>0&&p.torque>0));
});
test('drag throttle, shift downtime and distance are physically meaningful',()=>{
 const state={speed:30,gear:0,temp:100,dist:0,time:0,launchQuality:1};
 const go=g.dragStep(state,{throttle:true},.05,base,tune), coast=g.dragStep(state,{throttle:false},.05,base,tune), shift=g.dragStep({...state,shiftDelay:.2},{throttle:true},.05,base,tune);
 assert.ok(go.speed>30&&coast.speed<30&&shift.speed<30);
 assert.ok(go.dist>0&&go.time===.05&&shift.shiftDelay<.2);
 assert.ok(g.launchQuality(3500)>g.launchQuality(6500));
});
test('server contracts are isolated with RLS, unique active entries and restricted functions',()=>{
 const sql=fs.readFileSync('supabase/migrations/036_shift_workshop_contracts.sql','utf8');
 assert.match(sql,/enable row level security/i);
 assert.match(sql,/unique index shift_drag_one_active/i);
 assert.match(sql,/revoke all on function public\..*settle_shift_contract.*from public,anon/i);
 assert.match(sql,/for update/i);
});
test('local pink slips require a spare car, preserve lineage, and forfeit on abandonment',()=>{
 const html=fs.readFileSync('index.html','utf8');
 assert.match(html,/s\.owned\.length<2\|\|!available\.length/);
 assert.match(html,/event:"Pink-slip win"/);assert.match(html,/event:"Pink-slip loss"/);
 assert.match(html,/if\(s\.pendingPinkSlip\)\{const lost=completePinkSlip\(false\)/);
 assert.match(html,/if\(s\.pendingPinkSlip&&!confirm\("Forfeit/);
 assert.match(html,/data-sellcar/);
});
