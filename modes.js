(() => {
  const $=id=>document.getElementById(id);
  const keys=new Set();
  let circuit=null,derby=null,last=0;
  const TAU=Math.PI*2;
  function award(type,cash,rep){window.dispatchEvent(new CustomEvent("mco:race-reward",{detail:{type,cash,rep}}))}
  function car(ctx,x,y,angle,color,damage=0){
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);
    ctx.fillStyle="#090d10";ctx.fillRect(-17,-13,34,26);
    ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(-19,-10,38,20,5);ctx.fill();
    ctx.fillStyle="#a8c5ce";ctx.fillRect(-7,-7,14,14);
    ctx.fillStyle="#f4e3b1";ctx.fillRect(14,-7,3,4);ctx.fillRect(14,3,3,4);
    if(damage>8){ctx.strokeStyle="#25201b";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-12,-7);ctx.lineTo(-3,-2);ctx.lineTo(8,-6);ctx.stroke()}
    if(damage>35){ctx.fillStyle="#777";ctx.globalAlpha=.55;ctx.fillRect(-16,-8,8,5);ctx.globalAlpha=1}
    ctx.restore();
  }
  function ovalPoint(theta,lane=0){const rx=310+lane*32,ry=185+lane*21;return{x:480+Math.cos(theta)*rx,y:270+Math.sin(theta)*ry,angle:Math.atan2(Math.cos(theta)*ry,-Math.sin(theta)*rx)}}
  function drawCircuit(ctx,w,h){
    ctx.clearRect(0,0,w,h);ctx.fillStyle="#24352e";ctx.fillRect(0,0,w,h);
    ctx.fillStyle="#18251f";for(let x=0;x<w;x+=80)for(let y=0;y<h;y+=70)ctx.fillRect(x+((y/70)%2)*30,y,35,18);
    ctx.strokeStyle="#303a3f";ctx.lineWidth=112;ctx.beginPath();ctx.ellipse(480,270,310,185,0,0,TAU);ctx.stroke();
    ctx.strokeStyle="#d7d0b6";ctx.lineWidth=4;ctx.beginPath();ctx.ellipse(480,270,366,241,0,0,TAU);ctx.stroke();ctx.beginPath();ctx.ellipse(480,270,254,129,0,0,TAU);ctx.stroke();
    ctx.strokeStyle="#b6b1a0";ctx.lineWidth=2;ctx.setLineDash([18,18]);ctx.beginPath();ctx.ellipse(480,270,310,185,0,0,TAU);ctx.stroke();ctx.setLineDash([]);
    ctx.fillStyle="#37443d";ctx.beginPath();ctx.ellipse(480,270,220,95,0,0,TAU);ctx.fill();
    ctx.fillStyle="#e8e4d6";ctx.fillRect(476,30,8,112);ctx.fillStyle="#20282c";for(let y=30;y<142;y+=16)ctx.fillRect(476,y,8,8);
    if(!circuit)return;
    circuit.bots.forEach((b,i)=>{let p=ovalPoint(b.theta,b.lane);car(ctx,p.x,p.y,p.angle,["#9caeb6","#b45b43","#d0b36b"][i])});
    const p=ovalPoint(circuit.theta,circuit.lane);car(ctx,p.x,p.y,p.angle,"#e5b85c");
    ctx.fillStyle="#fff";ctx.font="bold 17px system-ui";ctx.fillText("MOTOR CITY GRAND CIRCUIT",22,28);
    ctx.font="13px system-ui";ctx.fillText("LAP "+Math.min(circuit.laps+1,3)+" / 3     SPEED "+Math.round(circuit.speed)+" MPH     POSITION "+(circuit.done?(circuit.won?"1ST":"2ND+"):(1+circuit.bots.filter(b=>b.theta>circuit.theta).length))+"/4",22,52);
    if(circuit.done){ctx.fillStyle="#e5b85c";ctx.font="bold 34px system-ui";ctx.fillText(circuit.won?"RACE WINNER":"RACE FINISHED",330,260);ctx.font="16px system-ui";ctx.fillText("Press Start Circuit to race again",350,290)}
  }
  function startCircuit(){
    circuit={theta:Math.PI/2,lane:0,laps:0,speed:0,done:false,won:false,bots:[{theta:Math.PI/2-.16,lane:-.35,speed:91},{theta:Math.PI/2-.34,lane:.3,speed:96},{theta:Math.PI/2-.5,lane:.65,speed:88}]};
    $("circuitStatus").textContent="Race started · W/↑ throttle · S/↓ brake · A/D steer across the track.";
  }
  function updateCircuit(dt){
    if(!circuit||circuit.done)return;
    const accel=keys.has("ArrowUp")||keys.has("KeyW"),brake=keys.has("ArrowDown")||keys.has("KeyS");
    const left=keys.has("ArrowLeft")||keys.has("KeyA"),right=keys.has("ArrowRight")||keys.has("KeyD");
    circuit.speed=Math.max(0,Math.min(150,circuit.speed+(accel?35: -4)*dt-(brake?95*dt:0)));
    circuit.lane=Math.max(-1.65,Math.min(1.65,circuit.lane+((right?1:0)-(left?1:0))*1.65*dt));
    const grip=Math.abs(circuit.lane)>1.2?.55:1;
    circuit.theta+=circuit.speed/250*dt*grip;
    circuit.laps=Math.floor((circuit.theta-Math.PI/2)/TAU);
    circuit.bots.forEach(b=>{b.theta+=b.speed/250*dt});
    if(circuit.laps>=3){circuit.done=true;circuit.won=circuit.bots.every(b=>circuit.theta>=b.theta);$("circuitStatus").textContent=circuit.won?"First place · $1,200 and 5 reputation earned.":"Finish recorded · $500 and 2 reputation earned.";award("circuit",circuit.won?1200:500,circuit.won?5:2)}
  }
  function derbyCar(ctx,b){
    ctx.save();ctx.translate(b.x,b.y);ctx.rotate(b.angle);ctx.fillStyle="#0a0d0f";ctx.fillRect(-21,-15,42,30);ctx.fillStyle=b.color;ctx.beginPath();ctx.roundRect(-22,-12,44,24,4);ctx.fill();ctx.fillStyle="#8ba9b4";ctx.fillRect(-7,-9,14,18);
    if(b.damage>10){ctx.strokeStyle="#24201b";ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(-15,-9);ctx.lineTo(-3,0);ctx.lineTo(12,-8);ctx.stroke()}
    if(b.damage>35){ctx.fillStyle="#6f7473";ctx.globalAlpha=.65;ctx.fillRect(-19,-10,11,7);ctx.globalAlpha=1}
    ctx.restore();
  }
  function drawDerby(ctx,w,h){
    ctx.clearRect(0,0,w,h);ctx.fillStyle="#242c30";ctx.fillRect(0,0,w,h);ctx.fillStyle="#354047";ctx.fillRect(40,40,880,440);
    ctx.strokeStyle="#c6b98e";ctx.lineWidth=12;ctx.strokeRect(40,40,880,440);ctx.strokeStyle="#52616a";ctx.lineWidth=3;ctx.strokeRect(55,55,850,410);
    ctx.fillStyle="#8e9997";ctx.font="bold 18px system-ui";ctx.fillText("MOTOR CITY DEMOLITION ARENA",65,30);
    if(!derby)return;
    derby.bots.forEach(b=>derbyCar(ctx,b));derbyCar(ctx,derby.player);
    if(derby.player.damage>45){ctx.fillStyle="#9ba5a2";ctx.globalAlpha=.35;ctx.beginPath();ctx.arc(derby.player.x-22,derby.player.y-15,12+Math.random()*8,0,TAU);ctx.fill();ctx.globalAlpha=1}
    ctx.fillStyle="#fff";ctx.font="bold 15px system-ui";ctx.fillText("TIME "+Math.ceil(derby.time)+"s   SCORE "+derby.score+"   DAMAGE "+Math.min(100,Math.round(derby.player.damage))+"%",65,505);
    if(derby.done){ctx.fillStyle="#e5b85c";ctx.font="bold 34px system-ui";ctx.fillText("DERBY COMPLETE",340,255);ctx.font="16px system-ui";ctx.fillText("Visual damage only · Press Start Derby to play again",280,286)}
  }
  function startDerby(){
    const converted=$("derbyVehicle")?.value==="converted";derby={time:90,score:0,done:false,player:{x:480,y:260,vx:0,vy:0,angle:0,damage:0,color:converted?"#e5b85c":"#72896d",power:converted?235:190},bots:[
      {x:220,y:160,vx:0,vy:0,angle:1,damage:0,color:"#b45b43"},
      {x:730,y:160,vx:0,vy:0,angle:2,damage:0,color:"#a8b7bd"},
      {x:230,y:390,vx:0,vy:0,angle:-1,damage:0,color:"#b69a5e"},
      {x:740,y:390,vx:0,vy:0,angle:3,damage:0,color:"#688ea1"}]};
    $("derbyStatus").textContent=(converted?"Converted garage car":"Dedicated derby junker")+" · survive 90 seconds · collide to score.";
  }
  function updateDerby(dt){
    if(!derby||derby.done)return;derby.time-=dt;
    const p=derby.player,forward=keys.has("ArrowUp")||keys.has("KeyW"),reverse=keys.has("ArrowDown")||keys.has("KeyS"),left=keys.has("ArrowLeft")||keys.has("KeyA"),right=keys.has("ArrowRight")||keys.has("KeyD");
    const speed=Math.hypot(p.vx,p.vy);p.angle+=((right?1:0)-(left?1:0))*dt*(.8+speed*.025);
    if(forward){p.vx+=Math.cos(p.angle)*p.power*dt;p.vy+=Math.sin(p.angle)*p.power*dt}if(reverse){p.vx-=Math.cos(p.angle)*130*dt;p.vy-=Math.sin(p.angle)*130*dt}
    p.vx*=Math.pow(.985,dt*60);p.vy*=Math.pow(.985,dt*60);p.x+=p.vx*dt;p.y+=p.vy*dt;
    if(p.x<78||p.x>882||p.y<78||p.y>442){p.x=Math.max(78,Math.min(882,p.x));p.y=Math.max(78,Math.min(442,p.y));p.vx*=-.55;p.vy*=-.55;p.damage=Math.min(100,p.damage+2)}
    derby.bots.forEach(b=>{let dx=p.x-b.x,dy=p.y-b.y,d=Math.hypot(dx,dy)||1;b.angle=Math.atan2(dy,dx);b.vx+=dx/d*48*dt;b.vy+=dy/d*48*dt;b.vx*=.992;b.vy*=.992;b.x+=b.vx*dt;b.y+=b.vy*dt;b.x=Math.max(80,Math.min(880,b.x));b.y=Math.max(80,Math.min(440,b.y));if(d<38){const hit=Math.min(16,Math.hypot(p.vx-b.vx,p.vy-b.vy)*.045+3);p.damage=Math.min(100,p.damage+hit);b.damage=Math.min(100,b.damage+hit*1.5);p.vx+=dx/d*65;p.vy+=dy/d*65;b.vx-=dx/d*55;b.vy-=dy/d*55;derby.score+=Math.round(hit*8);if(b.damage>=100&&!b.wrecked){b.wrecked=true;derby.score+=300}}});
    derby.time=Math.max(0,derby.time);if(derby.time<=0||p.damage>=100||derby.bots.every(b=>b.damage>=100)){derby.done=true;const won=p.damage<100;const cash=500+derby.score;const rep=won?4:2;$("derbyStatus").textContent="Derby complete · "+cash+" cash · "+rep+" reputation.";award("derby",cash,rep)}
  }
  function loop(now){const dt=Math.min(.04,(now-last)/1000||.016);last=now;
    if($("circuit")?.classList.contains("active")){updateCircuit(dt);const c=$("circuitCanvas");if(c)drawCircuit(c.getContext("2d"),c.width,c.height)}
    if($("derby")?.classList.contains("active")){updateDerby(dt);const c=$("derbyCanvas");if(c)drawDerby(c.getContext("2d"),c.width,c.height)}
    requestAnimationFrame(loop)}
  document.addEventListener("keydown",e=>{if(!["circuit","derby"].some(id=>$ (id)?.classList.contains("active")))return;if(["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Space"].includes(e.code))e.preventDefault();keys.add(e.code)});
  document.addEventListener("keyup",e=>keys.delete(e.code));
  $("startCircuit").onclick=startCircuit;$("resetCircuit").onclick=()=>{circuit=null;$("circuitStatus").textContent="Ready · start a three-lap race."};
  $("startDerby").onclick=startDerby;$("resetDerby").onclick=()=>{derby=null;$("derbyStatus").textContent="Ready · start a 90-second demolition event."};
  requestAnimationFrame(loop);
})();