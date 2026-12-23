(function(root){
"use strict";
const raw=[
["intake","Cold-air intake","intake","engine",850,18,0,0,0],["intake_race","Race ram-air intake","intake","engine",2450,35,0,0,0],["intake_individual","Individual throttle bodies","intake","engine",5400,52,0,0,0],
["exhaust","Performance exhaust","exhaust","engine",1250,24,0,0,-12],["exhaust_headers","Long-tube headers","exhaust","engine",3200,40,0,0,-18],["exhaust_race","Titanium race exhaust","exhaust","engine",6900,58,0,0,-38],
["ecu","Street ECU tune","ecu","engine",1800,32,0,0,0],["ecu_track","Programmable race ECU","ecu","engine",4100,55,0,0,0],["ecu_pro","Competition standalone ECU","ecu","engine",8800,85,0,0,0],
["cam","Performance camshaft","camshaft","engine",3200,48,0,0,0],["cam_stage2","Stage 2 cam kit","camshaft","engine",7300,72,0,0,0],["cam_stage3","Race cam and valve springs","camshaft","engine",12200,99,0,0,0],
["turbo_street","Street turbo kit","forced induction","engine",6500,85,0,0,28],["turbo_track","Ball-bearing turbo kit","forced induction","engine",11500,145,0,0,37],["supercharger","Twin-screw supercharger","forced induction","engine",17000,185,0,0,58],
["engine_sport","Built sport long block","engine block","engine",16000,100,0,0,35],["engine_bigblock","Forged high-displacement engine","engine block","engine",28000,190,0,0,65],["engine_race","Competition engine swap","engine block","engine",48000,290,0,0,90],
["clutch_sport","Heavy-duty clutch","clutch","drivetrain",1400,0,.04,0,0],["clutch_race","Twin-disc race clutch","clutch","drivetrain",3900,0,.08,0,-8],["lsd_street","Limited-slip differential","differential","drivetrain",2400,0,.08,0,0],["lsd_race","Competition differential","differential","drivetrain",6500,0,.14,0,0],
["tires","Drag radial tires","tires","tires",2100,0,.15,0,0],["tires_sport","Ultra-high-performance tires","tires","tires",1300,0,.08,.03,0],["tires_slick","Competition slicks","tires","tires",3400,0,.22,.04,0],
["coilovers_street","Adjustable coilovers","suspension","suspension",2800,0,0,.1,-15],["coilovers_race","Track coilovers","suspension","suspension",6800,0,0,.22,-23],["brakes_sport","Performance brake kit","brakes","brakes",1900,0,0,.08,5],["brakes_race","Six-piston racing brakes","brakes","brakes",5800,0,0,.17,2],
["radiator","Aluminum radiator","cooling","utility",1550,0,0,0,-6],["cooling_race","Race cooling package","cooling","utility",4300,0,0,0,-9],
["weight_stage1","Lightweight interior","weight reduction","body",2500,0,0,.04,-110],["weight_stage2","Lightweight panels","weight reduction","body",7800,0,0,.08,-230],["weight_stage3","Competition shell","weight reduction","body",18000,0,0,.13,-390],
["wheels_alloy","Lightweight alloy wheels","wheels","body",1800,0,.03,.03,-28],["wheels_forged","Forged racing wheels","wheels","body",5900,0,.05,.06,-51],
["aero_street","Street aero package","aero","body",2200,0,0,.05,13],["aero_track","Track aero package","aero","body",6700,0,0,.14,25]
];
const parts=raw.map(([id,name,slot,category,cost,hp,grip,handling,weight])=>({id,name,slot,category,cost,hp,grip,handling,weight,desc:[hp&&"+"+hp+" HP",grip&&"+"+Math.round(grip*100)+"% traction",handling&&"+"+Math.round(handling*100)+"% handling",weight&&((weight>0?"+":"")+weight+" lb"),slot==="cooling"&&"Improved heat management"].filter(Boolean).join(" · ")||"Component upgrade"}));
const byId=new Map(parts.map(p=>[p.id,p]));const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
function normalize(ids){const slots=new Map();for(const id of (Array.isArray(ids)?ids:[])){const p=byId.get(id);if(p)slots.set(p.slot,id)}return [...slots.values()]}
function install(ids,id){const p=byId.get(id);if(!p)throw Error("Unknown component");return [...normalize(ids).filter(x=>byId.get(x).slot!==p.slot),id]}
function build(base,ids,tune={}){const p=normalize(ids).map(id=>byId.get(id));const sum=k=>p.reduce((n,x)=>n+x[k],0);const boost=clamp(Number(tune.boost)||0,0,30),timing=clamp(Number(tune.timing)||0,-5,20),fuel=clamp(Number(tune.fuelMap)||0,-10,10);
return {hp:Math.round((base.hp+sum("hp"))*(1+boost*.012)*(1+timing*.004)*(1+fuel*.002)),baseHp:base.hp+sum("hp"),weight:Math.max(1300,base.weight+sum("weight")),grip:1+sum("grip"),handling:1+sum("handling"),cooling:p.some(x=>x.id==="cooling_race")?1.35:p.some(x=>x.id==="radiator")?1.18:1,parts:p.length}}
function dyno(base,ids,tune={},condition=100){const b=build(base,ids,tune),peakHP=Math.round(b.hp*clamp(condition/100,.35,1)),limiter=clamp(Number(tune.revLimiter)||7600,5000,9000),peak=Math.min(limiter-300,Math.round(limiter*.82/100)*100),data=[];for(let rpm=1500;rpm<=limiter;rpm+=250){const x=rpm/peak,horsepower=Math.round(peakHP*Math.max(.15,1-1.48*(x-1)**2)*Math.min(1,x*1.32));data.push({rpm,hp:horsepower,torque:Math.round(horsepower*5252/rpm)})}return{...b,peakHP,peakRPM:peak,peakTorque:Math.max(...data.map(x=>x.torque)),data}}
const api={parts,byId,normalize,install,build,dyno};if(typeof module!=="undefined"&&module.exports)module.exports=api;root.SHIFTWorkshop=api;
})(typeof window!=="undefined"?window:globalThis);
