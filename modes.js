(() => {
  "use strict";
  const $=id=>document.getElementById(id),keys=new Set(),TAU=Math.PI*2;
  let circuit=null,derby=null,last=0,seed=7419;
  const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const palette={city:{name:"Downtown Rush",grass:"#172a2c",road:"#343a40",edge:"#e3d6b4",accent:"#f0bd58"},forest:{name:"Pine Ridge Run",grass:"#183a2c",road:"#3a403b",edge:"#d0c9a9",accent:"#b9d58c"},quarry:{name:"Redline Quarry",grass:"#514235",road:"#46413b",edge:"#d7a76a",accent:"#e8c17a"},harbor:{name:"Harbor Run",grass:"#20404d",road:"#374148",edge:"#b6d4dd",accent:"#67c5ce"},airfield:{name:"Airfield Sprint",grass:"#5a6251",road:"#44494c",edge:"#e0e2c9",accent:"#f0d477"}};
  function award(type,cash,rep,extra={}){window.dispatchEvent(new CustomEvent("mco:race-reward",{detail:{type,cash,rep,...extra}}))}
  function vehicle(ctx,x,y,angle,color,damage=0,scale=1){
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(scale,scale);
    ctx.shadowColor="#000b";ctx.shadowBlur=12;ctx.shadowOffsetY=5;
    ctx.fillStyle="#0008";ctx.beginPath();ctx.ellipse(0,3,28,17,0,0,TAU);ctx.fill();
    ctx.fillStyle="#080b0e";ctx.beginPath();ctx.roundRect(-23,-14,46,28,7);ctx.fill();ctx.shadowBlur=0;
    ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(-22,-10);ctx.quadraticCurveTo(-18,-14,-8,-14);ctx.lineTo(11,-13);ctx.quadraticCurveTo(20,-11,22,-5);ctx.lineTo(23,8);ctx.quadraticCurveTo(20,13,12,13);ctx.lineTo(-15,13);ctx.quadraticCurveTo(-23,10,-22,-10);ctx.fill();
    ctx.strokeStyle="#ffffffaa";ctx.lineWidth=2;ctx.stroke();
    ctx.strokeStyle="#ffffff55";ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(-17,-7);ctx.lineTo(-9,-10);ctx.lineTo(12,-9);ctx.stroke();
    ctx.fillStyle="#0d1920";ctx.beginPath();ctx.moveTo(-9,-10);ctx.lineTo(8,-10);ctx.lineTo(14,-5);ctx.lineTo(14,6);ctx.lineTo(-10,6);ctx.closePath();ctx.fill();
    ctx.fillStyle="#8eb5c3";ctx.globalAlpha=.86;ctx.fillRect(-7,-8,8,12);ctx.fillStyle="#b5d0d5";ctx.fillRect(3,-8,8,12);ctx.globalAlpha=1;
    ctx.fillStyle="#080b0d";ctx.fillRect(-17,-16,11,5);ctx.fillRect(7,-16,11,5);ctx.fillRect(-17,11,11,5);ctx.fillRect(7,11,11,5);ctx.strokeStyle="#9eafb3";ctx.lineWidth=1.6;for(const x of [-11,13]){ctx.beginPath();ctx.arc(x,-14,2.5,0,TAU);ctx.arc(x,14,2.5,0,TAU);ctx.stroke()}
    ctx.fillStyle="#fff1c4";ctx.fillRect(19,-8,3,5);ctx.fillRect(19,3,3,5);ctx.fillStyle="#ed574c";ctx.fillRect(-22,-8,3,5);ctx.fillRect(-22,3,3,5);
    ctx.fillStyle="#ffffff88";ctx.fillRect(-2,-12,6,24);
    if(damage>8){ctx.strokeStyle="#2a211c";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-16,-8);ctx.lineTo(-7,-2);ctx.lineTo(4,-7);ctx.stroke()}
    if(damage>35){ctx.fillStyle="#777";ctx.globalAlpha=.7;ctx.fillRect(-20,-9,10,7);ctx.globalAlpha=1}
    ctx.restore();
  }
  function trackPoint(theta,lane=0,map=circuit?.map||$("trackMap")?.value||"city"){
 const shape={city:[310,174,0,0],forest:[285,170,22,10],quarry:[321,159,13,-9],harbor:[305,166,-24,8],airfield:[334,148,0,-5]}[map]||[310,174,0,0];
 const [rx,ry,wave,twist]=shape;return {x:480+Math.cos(theta)*(rx+lane*31+wave*Math.cos(2*theta)),y:270+Math.sin(theta)*(ry+lane*20+twist*Math.cos(3*theta))}
 }
 function ovalPoint(theta,lane=0){const p=trackPoint(theta,lane),q=trackPoint(theta+.002,lane);return {...p,angle:Math.atan2(q.y-p.y,q.x-p.x)}}
 function trackPath(ctx,map,lane=0){ctx.beginPath();for(let i=0;i<=120;i++){const p=trackPoint(i*TAU/120,lane,map);i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y)}ctx.closePath()}

  function obstacleSet(map){
    const specs=map==="harbor"?["forklift","barrel","taxi","water","barrier","cone","forklift","barrel","water","cone"]:map==="airfield"?["cone","barrier","water","forklift","cone","barrel","cone","barrier","water"]:map==="forest"?["deer","fox","log","rocks","rabbit","fallen","raccoon","deer","log","fox","rabbit","rocks"]:map==="city"?["taxi","ped","cone","ambulance","ped","barrier","taxi","ped","cone","ambulance","ped","barrier"]:["barrel","forklift","rocks","ramp","barrel","water","forklift","rocks","ramp","barrel","water","barrier"];
    return specs.map((type,i)=>({type,theta:.28+i*TAU/specs.length+(rand()-.5)*.18,lane:(rand()-.5)*1.9,phase:rand()*TAU,hit:false,move:(["deer","fox","rabbit","raccoon","taxi","ambulance","ped"].includes(type))?(rand()>.5?1:-1):0}));
  }
  function drawBackground(ctx,map){
    const p=palette[map];ctx.clearRect(0,0,960,540);ctx.fillStyle=p.grass;ctx.fillRect(0,0,960,540);
    for(let i=0;i<130;i++){let x=(i*137+31)%960,y=(i*83+19)%540;ctx.fillStyle=map==="forest"?"#8fb17a22":map==="quarry"?"#d7a76a18":"#dce7e51b";ctx.beginPath();ctx.arc(x,y,2+(i%4),0,TAU);ctx.fill()}
    if(map==="city"){
      for(let i=0;i<14;i++){let x=(i*79+22)%940,y=i%2?8:470;ctx.fillStyle=["#53636a","#34434a","#6a6258"][i%3];ctx.fillRect(x,y,35,55);ctx.fillStyle="#d7c08a";for(let j=0;j<3;j++)ctx.fillRect(x+6+j*9,y+10,4,8)}
      ctx.fillStyle="#27343b";ctx.fillRect(20,200,110,130);ctx.fillStyle="#53636a";ctx.fillRect(34,213,82,102);ctx.fillStyle="#25343a";ctx.fillRect(810,205,125,126);
    }else if(map==="forest"){
      for(let i=0;i<54;i++){let x=(i*173+43)%960,y=(i*97+27)%540;let q=ovalPoint(Math.atan2((y-270)/185,(x-480)/310));if(Math.abs(Math.hypot((x-480)/310,(y-270)/185)-1)<.5)continue;ctx.fillStyle=i%2?"#315a3b":"#244b35";ctx.beginPath();ctx.arc(x,y,12+i%9,0,TAU);ctx.fill();ctx.fillStyle="#718c56";ctx.beginPath();ctx.arc(x-4,y-5,7,0,TAU);ctx.fill()}
      ctx.fillStyle="#91a87b";ctx.globalAlpha=.28;ctx.beginPath();ctx.ellipse(480,270,165,83,0,0,TAU);ctx.fill();ctx.globalAlpha=1;
    }else{
      for(let i=0;i<25;i++){let x=(i*211+13)%960,y=(i*137+43)%540;ctx.fillStyle=i%2?"#92704c":"#6c5744";ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+28,y-18);ctx.lineTo(x+65,y+4);ctx.lineTo(x+18,y+19);ctx.fill()}
      ctx.fillStyle="#6b5140";ctx.fillRect(35,35,105,50);ctx.fillStyle="#d9a45f";ctx.fillRect(48,46,78,5);
    }
    ctx.strokeStyle="#101619";ctx.lineWidth=124;trackPath(ctx,map);ctx.stroke();
    ctx.strokeStyle=p.edge;ctx.lineWidth=4;trackPath(ctx,map,1.9);ctx.stroke();trackPath(ctx,map,-1.9);ctx.stroke();
    ctx.strokeStyle=p.road;ctx.lineWidth=116;trackPath(ctx,map);ctx.stroke();
    ctx.strokeStyle="#ffffff55";ctx.lineWidth=2;ctx.setLineDash([18,18]);trackPath(ctx,map);ctx.stroke();ctx.setLineDash([]);
    // Arcade track dressing: painted curbs, shoulder bands, skid arcs and light pools.
    ctx.strokeStyle=p.accent+"55";ctx.lineWidth=7;ctx.setLineDash([34,24]);trackPath(ctx,map,1.8);ctx.stroke();ctx.setLineDash([]);
    for(let i=0;i<48;i++){const a=i*TAU/48,pt=ovalPoint(a,1.34);ctx.save();ctx.translate(pt.x,pt.y);ctx.rotate(pt.angle);ctx.fillStyle=i%2?"#f2eee0":"#df6455";ctx.fillRect(-10,-5,20,10);ctx.restore()}
    ctx.strokeStyle="#080d11aa";ctx.lineWidth=3;for(let j=0;j<4;j++){ctx.beginPath();ctx.ellipse(480,270,290+j*7,165+j*7,.03*j,.18,.9);ctx.stroke()}
    for(let i=0;i<72;i++){let a=i*TAU/72,pt=ovalPoint(a,1.65);ctx.fillStyle=i%2?"#f4eee1":"#bf5545";ctx.save();ctx.translate(pt.x,pt.y);ctx.rotate(pt.angle);ctx.fillRect(-6,-4,12,8);ctx.restore()}
    ctx.fillStyle=map==="forest"?"#34553b":map==="quarry"?"#6d5b48":"#3b4d48";ctx.beginPath();ctx.ellipse(480,270,205,83,0,0,TAU);ctx.fill();
    const line=ovalPoint(Math.PI/2);ctx.save();ctx.translate(line.x,line.y);ctx.rotate(line.angle);for(let i=0;i<10;i++)for(let j=0;j<2;j++){ctx.fillStyle=(i+j)%2?"#131c21":"#eee9d8";ctx.fillRect(j*7-7,i*11-55,7,11)}ctx.restore();
    ctx.fillStyle="#fff";ctx.font="bold 17px system-ui";ctx.fillText(p.name.toUpperCase(),22,28);
  }
  function drawObstacle(ctx,o,pt,map){
    ctx.save();ctx.translate(pt.x,pt.y);ctx.rotate(pt.angle);
    if(["deer","fox","rabbit","raccoon"].includes(o.type)){const animal={deer:{body:"#9c7951",head:"#9c7951",size:1},fox:{body:"#b86d39",head:"#c17b45",size:.88},rabbit:{body:"#b8b2a3",head:"#c7c0b2",size:.62},raccoon:{body:"#777d7c",head:"#818887",size:.72}}[o.type];ctx.scale(animal.size,animal.size);ctx.fillStyle=animal.body;ctx.beginPath();ctx.ellipse(0,0,13,7,0,0,TAU);ctx.fill();ctx.fillStyle=animal.head;ctx.beginPath();ctx.arc(10,-3,5,0,TAU);ctx.fill();if(o.type==="deer"){ctx.strokeStyle="#d2b28a";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(12,-6);ctx.lineTo(15,-13);ctx.lineTo(19,-15);ctx.moveTo(13,-7);ctx.lineTo(9,-14);ctx.stroke()}else if(o.type==="rabbit"){ctx.fillStyle="#c7c0b2";ctx.beginPath();ctx.ellipse(8,-11,2.2,7,-.2,0,TAU);ctx.ellipse(13,-11,2.2,7,.2,0,TAU);ctx.fill()}else if(o.type==="fox"){ctx.fillStyle="#e4d0a9";ctx.beginPath();ctx.moveTo(12,-3);ctx.lineTo(23,0);ctx.lineTo(12,2);ctx.fill();ctx.beginPath();ctx.ellipse(-15,1,9,3,-.4,0,TAU);ctx.fill()}else{ctx.fillStyle="#202a2d";ctx.fillRect(8,-5,7,3)}ctx.strokeStyle="#493a2d";ctx.beginPath();ctx.moveTo(-7,5);ctx.lineTo(-9,12);ctx.moveTo(5,5);ctx.lineTo(7,12);ctx.stroke()}
    else if(o.type==="taxi"||o.type==="ambulance"){ctx.fillStyle=o.type==="taxi"?"#e4b94d":"#e8e9e3";ctx.fillRect(-16,-9,32,18);ctx.fillStyle="#16252b";ctx.fillRect(-6,-7,13,14);ctx.fillStyle=o.type==="taxi"?"#20272b":"#d94d45";ctx.fillRect(-4,-12,9,4);if(o.type==="ambulance"){ctx.fillStyle="#d94d45";ctx.fillRect(-2,-1,4,9);ctx.fillRect(-5,2,10,3)}}
    else if(o.type==="ped"){ctx.fillStyle="#e2c39c";ctx.beginPath();ctx.arc(0,-5,4,0,TAU);ctx.fill();ctx.strokeStyle="#e5d7c4";ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(0,-1);ctx.lineTo(0,8);ctx.moveTo(0,2);ctx.lineTo(-6,6);ctx.moveTo(0,2);ctx.lineTo(6,6);ctx.stroke()}
    else if(o.type==="cone"){ctx.fillStyle="#f27a38";ctx.beginPath();ctx.moveTo(0,-11);ctx.lineTo(8,9);ctx.lineTo(-8,9);ctx.fill();ctx.fillStyle="#fff";ctx.fillRect(-5,2,10,3)}
    else if(o.type==="barrier"){ctx.fillStyle="#e7dfc9";ctx.fillRect(-17,-8,34,16);ctx.fillStyle="#c74d42";for(let x=-13;x<15;x+=10){ctx.save();ctx.translate(x,0);ctx.rotate(-.5);ctx.fillRect(-3,-10,5,20);ctx.restore()}}
    else if(o.type==="log"){ctx.fillStyle="#87613c";ctx.fillRect(-18,-6,36,12);ctx.fillStyle="#c49a68";ctx.beginPath();ctx.arc(-18,0,6,0,TAU);ctx.fill()}
    else if(o.type==="fallen"){ctx.fillStyle="#5e4733";ctx.fillRect(-22,-5,44,10);ctx.strokeStyle="#a58b66";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-10,-5);ctx.lineTo(-4,5);ctx.moveTo(9,-5);ctx.lineTo(15,5);ctx.stroke()}
    else if(o.type==="rocks"){ctx.fillStyle="#817f73";ctx.beginPath();ctx.moveTo(-13,7);ctx.lineTo(-8,-8);ctx.lineTo(4,-12);ctx.lineTo(15,2);ctx.lineTo(8,9);ctx.fill()}
    else if(o.type==="barrel"){ctx.fillStyle="#bd653c";ctx.fillRect(-8,-11,16,22);ctx.fillStyle="#e3bd77";ctx.fillRect(-8,-5,16,3);ctx.fillRect(-8,5,16,3)}
    else if(o.type==="forklift"){ctx.fillStyle="#d8a640";ctx.fillRect(-13,-8,25,16);ctx.fillStyle="#18252a";ctx.fillRect(-4,-6,10,12);ctx.fillRect(12,-13,3,26);ctx.fillRect(15,9,13,3)}
    else if(o.type==="ramp"){ctx.fillStyle="#b98953";ctx.beginPath();ctx.moveTo(-18,9);ctx.lineTo(17,9);ctx.lineTo(12,-9);ctx.closePath();ctx.fill();ctx.strokeStyle="#e8c48a";ctx.stroke()}
    else if(o.type==="water"){ctx.fillStyle="#5b8a91";ctx.beginPath();ctx.ellipse(0,0,18,9,0,0,TAU);ctx.fill();ctx.strokeStyle="#b6d5d5";ctx.beginPath();ctx.moveTo(-10,0);ctx.lineTo(10,0);ctx.stroke()}
    ctx.restore();
  }
  function drawCircuit(ctx){
    const map=circuit?.map||$("trackMap")?.value||"city";drawBackground(ctx,map);
    if(!circuit)return;
    circuit.obstacles.forEach(o=>{const a=o.theta+(o.move?Math.sin(circuit.time*1.7+o.phase)*.14:0),lane=o.lane+(o.move?Math.cos(circuit.time*1.2+o.phase)*.4:0);drawObstacle(ctx,o,ovalPoint(a,lane),map)});
    circuit.bots.forEach((b,i)=>{const p=ovalPoint(b.theta,b.lane);vehicle(ctx,p.x,p.y,p.angle,["#a8bdc6","#b75b43","#d2b56b"][i])});
    const p=ovalPoint(circuit.theta,circuit.lane);vehicle(ctx,p.x,p.y,p.angle,circuit.color||"#f0bd58",circuit.damage);
    ctx.fillStyle="#f5f2e8";ctx.font="bold 13px system-ui";ctx.fillText("LAP "+Math.min(circuit.laps+1,3)+" / 3    SPEED "+Math.round(circuit.speed)+" MPH    POSITION "+(1+circuit.bots.filter(b=>b.theta>circuit.theta).length)+"/4    DAMAGE "+Math.round(circuit.damage)+"%",22,51);
    if(circuit.done){ctx.fillStyle="#f0bd58";ctx.font="bold 34px system-ui";ctx.fillText(circuit.won?"CHECKERED FLAG":"RACE FINISHED",320,258);ctx.font="15px system-ui";ctx.fillText("Obstacles hit: "+circuit.hits+" · "+Math.round(circuit.miles*1000)/1000+" miles logged",345,286)}
  }
  function startCircuit(){
    if(circuit&&!circuit.done&&circuit.milesPending>0)window.dispatchEvent(new CustomEvent("mco:vehicle-mileage",{detail:{miles:circuit.milesPending,vehicle_id:circuit.vehicleId,mode:"circuit"}}));
    const map=$("trackMap")?.value||"city";const model={...(window.MCOLocalCar||{})},difficulty=$("circuitDifficulty")?.value||"street",botFactor={rookie:.84,street:1,pro:1.16}[difficulty];seed=(Date.now()^Math.floor(Math.random()*4294967295))>>>0;
    circuit={map,vehicleId:model.id||"coupe",model,color:model.color,difficulty,lastLap:0,lapTimes:[],theta:Math.PI/2,lane:0,laps:0,speed:0,done:false,won:false,time:0,damage:0,hits:0,miles:0,milesPending:0,obstacles:obstacleSet(map),bots:[{theta:Math.PI/2-.16,lane:-.35,speed:91*botFactor},{theta:Math.PI/2-.34,lane:.3,speed:96*botFactor},{theta:Math.PI/2-.5,lane:.65,speed:88*botFactor}]};
    $("circuitStatus").textContent=palette[map].name+" · three laps · avoid traffic, wildlife and track hazards.";
  }
  function updateCircuit(dt){
    if(!circuit||circuit.done)return;
    circuit.time+=dt;
    const accel=keys.has("ArrowUp")||keys.has("KeyW"),brake=keys.has("ArrowDown")||keys.has("KeyS"),left=keys.has("ArrowLeft")||keys.has("KeyA"),right=keys.has("ArrowRight")||keys.has("KeyD");
    const wear=window.SHIFTDurability?.performance(circuit.vehicleId)||{},power=clamp((circuit.model.hp||350)/350*3400/(circuit.model.weight||3400),.6,1.5),handling=circuit.model.handling||1;
    circuit.speed=clamp(circuit.speed+(accel?35*power*(wear.engine||1):-4)*dt-(brake?95*(wear.brakes||1)*dt:0),0,150);
    circuit.lane=clamp(circuit.lane+((right?1:0)-(left?1:0))*1.65*handling*(wear.suspension||1)*dt,-1.65,1.65);
    circuit.theta+=circuit.speed/250*dt; circuit.miles+=circuit.speed*dt/3600;circuit.milesPending+=circuit.speed*dt/3600;if(circuit.milesPending>=.01){window.dispatchEvent(new CustomEvent("mco:vehicle-mileage",{detail:{miles:circuit.milesPending,vehicle_id:circuit.vehicleId,mode:"circuit"}}));circuit.milesPending=0;}
    const grip=Math.abs(circuit.lane)>1.2?.55:1;circuit.speed*=grip===1?1:Math.pow(.995,dt*60);
    circuit.bots.forEach(b=>{b.theta+=b.speed/250*dt});
    for(const o of circuit.obstacles){
      if(o.hit)continue;
      const a=o.theta+(o.move?Math.sin(circuit.time*1.7+o.phase)*.14:0),lane=o.lane+(o.move?Math.cos(circuit.time*1.2+o.phase)*.4:0);
      let delta=Math.abs(Math.atan2(Math.sin(circuit.theta-a),Math.cos(circuit.theta-a)));
      if(delta<.055&&Math.abs(circuit.lane-lane)<.36){o.hit=true;circuit.hits++;const impact=o.type==="deer"||o.type==="ped"?12:o.type==="taxi"||o.type==="ambulance"||o.type==="forklift"?10:7;circuit.damage=Math.min(100,circuit.damage+impact);circuit.speed=Math.max(18,circuit.speed-(o.type==="cone"?10:30));$("circuitStatus").textContent="Impact: "+o.type.toUpperCase()+" · speed lost · "+circuit.hits+" hazards hit."}
    }
    const laps=Math.floor((circuit.theta-Math.PI/2)/TAU);if(laps>circuit.laps){circuit.lapTimes.push(circuit.time-circuit.lastLap);circuit.lastLap=circuit.time;circuit.obstacles.forEach(o=>o.hit=false);$("circuitStatus").textContent="Lap "+laps+" complete · "+circuit.lapTimes.at(-1).toFixed(2)+"s"}circuit.laps=laps;
    if(circuit.laps>=3){circuit.done=true;circuit.won=circuit.bots.every(b=>circuit.theta>=b.theta);window.dispatchEvent(new CustomEvent("mco:vehicle-mileage",{detail:{miles:circuit.milesPending,vehicle_id:circuit.vehicleId,mode:"circuit"}}));const mult={rookie:.75,street:1,pro:1.6}[circuit.difficulty],cash=Math.round((circuit.won?1200:500)*mult),rep=circuit.won?5:2;$("circuitStatus").textContent=(circuit.won?"First place":"Finish recorded")+" · "+cash+" cash · "+rep+" rep · "+circuit.hits+" hazards hit.";award("circuit",cash,rep,{miles:circuit.milesPending,damage:circuit.damage,hits:circuit.hits,won:circuit.won,elapsed_seconds:circuit.time,opponent_label:palette[circuit.map].name,vehicle_id:circuit.vehicleId})}
  }
  function derbyCar(ctx,b){
    ctx.save();ctx.translate(b.x,b.y);ctx.rotate(b.angle);ctx.shadowColor="#0009";ctx.shadowBlur=10;ctx.fillStyle="#080b0e";ctx.beginPath();ctx.roundRect(-24,-16,48,32,6);ctx.fill();ctx.shadowBlur=0;ctx.fillStyle=b.color;ctx.beginPath();ctx.roundRect(-22,-12,44,24,5);ctx.fill();ctx.fillStyle="#8eb4c0";ctx.fillRect(-7,-9,15,18);ctx.fillStyle="#101417";ctx.fillRect(-15,-16,10,4);ctx.fillRect(8,-16,10,4);ctx.fillRect(-15,12,10,4);ctx.fillRect(8,12,10,4);if(b.damage>10){ctx.strokeStyle="#25201b";ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(-15,-9);ctx.lineTo(-3,0);ctx.lineTo(12,-8);ctx.stroke()}if(b.damage>35){ctx.fillStyle="#6f7473";ctx.globalAlpha=.65;ctx.fillRect(-19,-10,11,7);ctx.globalAlpha=1}ctx.restore();
  }
  function drawDerby(ctx,w,h){
    ctx.clearRect(0,0,w,h);const g=ctx.createLinearGradient(0,0,0,h);g.addColorStop(0,"#344149");g.addColorStop(1,"#1c272d");ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
    for(let i=0;i<90;i++){ctx.fillStyle=i%2?"#ffffff09":"#00000012";ctx.fillRect((i*137)%w,(i*79)%h,24,3)}
    ctx.fillStyle=derby?.arena==="dirt"?"#65533e":derby?.arena==="scrap"?"#3d4544":"#30383b";ctx.fillRect(40,40,880,440);ctx.strokeStyle="#e3b96b";ctx.lineWidth=12;ctx.strokeRect(40,40,880,440);ctx.strokeStyle="#8c9b9e";ctx.lineWidth=3;ctx.strokeRect(55,55,850,410);
    ctx.fillStyle="#aebbc0";ctx.font="bold 18px system-ui";ctx.fillText("MOTOR CITY DEMOLITION ARENA",65,30);
    if(!derby)return;derby.bots.forEach(b=>derbyCar(ctx,b));derbyCar(ctx,derby.player);
    ctx.fillStyle="#fff";ctx.font="bold 15px system-ui";ctx.fillText("TIME "+Math.ceil(derby.time)+"s   SCORE "+derby.score+"   DAMAGE "+Math.min(100,Math.round(derby.player.damage))+"%",65,505);
    if(derby.done){ctx.fillStyle="#f0bd58";ctx.font="bold 34px system-ui";ctx.fillText("DERBY COMPLETE",340,255);ctx.font="16px system-ui";ctx.fillText("Visual damage only · Press Start Derby to play again",280,286)}
  }
  function startDerby(){
    if(derby&&!derby.done&&derby.milesPending>0)window.dispatchEvent(new CustomEvent("mco:vehicle-mileage",{detail:{miles:derby.milesPending,vehicle_id:derby.vehicleId,mode:"derby"}}));
    const converted=$("derbyVehicle")?.value==="converted",model=window.MCOLocalCar||{},arena=$("derbyArena")?.value||"concrete";derby={arena,vehicleId:converted?(model.id||"coupe"):"junker",time:90,score:0,done:false,miles:0,milesPending:0,impacts:0,player:{x:480,y:260,vx:0,vy:0,angle:0,damage:0,color:converted?(model.color||"#f0bd58"):"#72896d",power:converted?clamp(235*(model.hp||350)/350,180,370):190},bots:[{x:220,y:160,vx:0,vy:0,angle:1,damage:0,color:"#b75b43"},{x:730,y:160,vx:0,vy:0,angle:2,damage:0,color:"#a8bdc6"},{x:230,y:390,vx:0,vy:0,angle:-1,damage:0,color:"#b69a5e"},{x:740,y:390,vx:0,vy:0,angle:3,damage:0,color:"#688ea1"}]};
    $("derbyStatus").textContent=(converted?"Converted garage car":"Dedicated derby junker")+" · survive 90 seconds · collide to score.";
  }
  function updateDerby(dt){
    if(!derby||derby.done)return;derby.time-=dt;const p=derby.player,forward=keys.has("ArrowUp")||keys.has("KeyW"),reverse=keys.has("ArrowDown")||keys.has("KeyS"),left=keys.has("ArrowLeft")||keys.has("KeyA"),right=keys.has("ArrowRight")||keys.has("KeyD");
    const speed=Math.hypot(p.vx,p.vy);derby.miles+=speed*dt*.00015;derby.milesPending+=speed*dt*.00015;if(derby.milesPending>=.05){window.dispatchEvent(new CustomEvent("mco:vehicle-mileage",{detail:{miles:derby.milesPending,vehicle_id:derby.vehicleId,mode:"derby"}}));derby.milesPending=0;}p.angle+=((right?1:0)-(left?1:0))*dt*(.8+speed*.025);
    if(forward){p.vx+=Math.cos(p.angle)*p.power*dt;p.vy+=Math.sin(p.angle)*p.power*dt}if(reverse){p.vx-=Math.cos(p.angle)*130*dt;p.vy-=Math.sin(p.angle)*130*dt}
    const surface=derby.arena==="dirt"?.972:.985;p.vx*=Math.pow(surface,dt*60);p.vy*=Math.pow(surface,dt*60);p.x+=p.vx*dt;p.y+=p.vy*dt;
    if(p.x<78||p.x>882||p.y<78||p.y>442){p.x=clamp(p.x,78,882);p.y=clamp(p.y,78,442);p.vx*=-.55;p.vy*=-.55;p.damage=Math.min(100,p.damage+2)}
    derby.bots.forEach(b=>{if(b.wrecked)return;b.cooldown=Math.max(0,(b.cooldown||0)-dt);let dx=p.x-b.x,dy=p.y-b.y,d=Math.hypot(dx,dy)||1;b.angle=Math.atan2(dy,dx);b.vx+=dx/d*48*dt;b.vy+=dy/d*48*dt;b.vx*=.992;b.vy*=.992;b.x+=b.vx*dt;b.y+=b.vy*dt;b.x=clamp(b.x,80,880);b.y=clamp(b.y,80,440);if(d<38&&!b.cooldown){b.cooldown=.65;const hit=Math.min(16,Math.hypot(p.vx-b.vx,p.vy-b.vy)*.045+3);p.damage=Math.min(100,p.damage+hit);b.damage=Math.min(100,b.damage+hit*1.5);p.vx+=dx/d*65;p.vy+=dy/d*65;b.vx-=dx/d*55;b.vy-=dy/d*55;derby.impacts++;derby.score+=Math.round(hit*8);if(b.damage>=100&&!b.wrecked){b.wrecked=true;derby.score+=300}}});
    derby.time=Math.max(0,derby.time);if(derby.time<=0||p.damage>=100||derby.bots.every(b=>b.damage>=100)){derby.done=true;window.dispatchEvent(new CustomEvent("mco:vehicle-mileage",{detail:{miles:derby.milesPending,vehicle_id:derby.vehicleId,mode:"derby"}}));const won=p.damage<100,cash=500+derby.score,rep=won?4:2;$("derbyStatus").textContent="Derby complete · "+cash+" cash · "+rep+" reputation.";award("derby",cash,rep,{damage:p.damage,score:derby.score,won,hits:derby.impacts,miles:derby.milesPending,elapsed_seconds:90-derby.time,opponent_label:"AI demolition field",vehicle_id:derby.vehicleId})}
  }
  function loop(now){
    const dt=Math.min(.04,(now-last)/1000||.016);last=now;
    if($("circuit")?.classList.contains("active")){updateCircuit(dt);const c=$("circuitCanvas");if(c)drawCircuit(c.getContext("2d"))}
    if($("derby")?.classList.contains("active")){updateDerby(dt);const c=$("derbyCanvas");if(c)drawDerby(c.getContext("2d"),c.width,c.height)}
    requestAnimationFrame(loop);
  }
  document.addEventListener("keydown",e=>{if(!["circuit","derby"].some(id=>$(id)?.classList.contains("active")))return;if(["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Space"].includes(e.code))e.preventDefault();keys.add(e.code)});
  document.addEventListener("keyup",e=>keys.delete(e.code));window.addEventListener("blur",()=>keys.clear());
  $("startCircuit").onclick=startCircuit;$("resetCircuit").onclick=()=>{if(circuit&&!circuit.done&&circuit.milesPending>0)window.dispatchEvent(new CustomEvent("mco:vehicle-mileage",{detail:{miles:circuit.milesPending,vehicle_id:circuit.vehicleId,mode:"circuit"}}));circuit=null;$("circuitStatus").textContent="Ready · choose a map and start a three-lap race.";drawCircuit($("circuitCanvas").getContext("2d"))};
  $("trackMap").onchange=()=>{if(circuit&&!circuit.done&&circuit.milesPending>0)window.dispatchEvent(new CustomEvent("mco:vehicle-mileage",{detail:{miles:circuit.milesPending,vehicle_id:circuit.vehicleId,mode:"circuit"}}));circuit=null;drawCircuit($("circuitCanvas").getContext("2d"))};
  $("startDerby").onclick=startDerby;$("resetDerby").onclick=()=>{if(derby&&!derby.done&&derby.milesPending>0)window.dispatchEvent(new CustomEvent("mco:vehicle-mileage",{detail:{miles:derby.milesPending,vehicle_id:derby.vehicleId,mode:"derby"}}));derby=null;$("derbyStatus").textContent="Ready · start a 90-second demolition event."};
  requestAnimationFrame(loop);
})();
