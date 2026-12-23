const test=require("node:test");
const assert=require("node:assert/strict");
const engine=require("../game-engine.js");

test("drag acceleration responds to gearing, horsepower, condition and grip",()=>{
 const base={hp:350,condition:100,temp:90,gearRatio:3.2,finalDrive:3.73,tire:"street",front:50,rear:50,launchQuality:1,weight:3400};
 const stock=engine.dragAcceleration(base);
 assert.ok(engine.dragAcceleration({...base,hp:500})>stock);
 assert.ok(engine.dragAcceleration({...base,condition:70})<stock);
 assert.ok(engine.dragAcceleration({...base,gearRatio:4.0})>stock);
 assert.ok(engine.dragAcceleration({...base,tire:"drag"})>stock);
});
test("overheating reduces acceleration",()=>{
 const base={hp:500,condition:100,gearRatio:3.2,finalDrive:3.73,tire:"street",front:50,rear:50,launchQuality:1,weight:3400};
 assert.ok(engine.dragAcceleration({...base,temp:260})<engine.dragAcceleration({...base,temp:90}));
});
test("manual shift window and wear are bounded",()=>{
 assert.equal(engine.shiftQuality(5500),"clean");
 assert.equal(engine.shiftQuality(7000),"miss");
 assert.ok(engine.conditionAfterRun(100,280,2)<100);
 assert.equal(engine.conditionAfterRun(55,280,5),55);
});
test("repair price and race payout are deterministic",()=>{
 assert.equal(engine.repairCost(100),0);
 assert.equal(engine.repairCost(90),650);
 assert.equal(engine.racePayout(true),900);
 assert.equal(engine.racePayout(false),250);
});
test("opponent pace adjusts to car power",()=>{
 assert.ok(engine.opponentET(350,500,.5)<engine.opponentET(350,350,.5));
});

test("engine settings change drag power and shift window",()=>{
 const base={hp:350,condition:100,temp:90,gearRatio:3.2,finalDrive:3.73,tire:"street",front:50,rear:50,launchQuality:1,weight:3400,tune:{boost:0,timing:0,fuelMap:0}};
 const stock=engine.dragAcceleration(base);
 assert.ok(engine.dragAcceleration({...base,tune:{boost:20,timing:0,fuelMap:0}})>stock);
 assert.ok(engine.dragAcceleration({...base,tune:{boost:0,timing:15,fuelMap:0}})>stock);
 assert.ok(engine.dragAcceleration({...base,tune:{boost:0,timing:0,fuelMap:8}})>stock);
 assert.equal(engine.shiftQuality(7000,9000),"clean");
 assert.equal(engine.shiftQuality(8000,9000),"miss");
});
