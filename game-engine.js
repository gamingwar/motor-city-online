(function(root){
  "use strict";
  const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
  function dragAcceleration(o){
    const ratio=(o.gearRatio||0.9)/3.2, final=(o.finalDrive||3.73)/3.73;
    const tire=o.durability?.traction?1:({street:1,sport:1.08,drag:1.18,slick:1.22}[o.tire]||1);
    const balance=1-Math.abs((o.front??50)-(o.rear??50))/500;
    const heat=o.temp>225?Math.max(.65,1-(o.temp-225)/180):1;
    const power=(o.hp/350)*(clamp(o.condition,0,100)/100)*heat;
    const settings=o.tune||{};
    const boost=1+clamp(settings.boost??0,0,30)*.012;
    const timing=1+clamp(settings.timing??0,-5,20)*.004;
    const fuel=1+clamp(settings.fuelMap??0,-10,10)*.002;
    const d=o.durability||{};
    return (13.8*power*boost*timing*fuel*ratio*final*tire*balance*(d.engine??1)*(d.transmission??1)*(d.traction??1)*(d.suspension??1)*(d.electrical??1)*(.65+clamp(o.launchQuality,0,1)*.45))/(o.weight/3400);
  }
  function shiftQuality(rpm,revLimiter=7600){const low=revLimiter*.68,high=revLimiter*.84;return rpm>=low&&rpm<=high?"clean":"miss";}
  function conditionAfterRun(condition,temp,penalty){return clamp(condition-.8-penalty*.8-Math.max(0,temp-220)*.035,55,100);}
  function repairCost(condition){return Math.ceil((100-clamp(condition,0,100))*65);}
  function racePayout(won){return won?900:250;}
  function opponentET(baseHp,playerHp,random=.5){return 14.8+(random-.5)*1.8-(playerHp-baseHp)*.003;}
  function streetDriveStep(speed,steering,input,dt,vehicle={}){
    dt=clamp(dt,0,.05);const power=clamp((vehicle.hp||350)/350*3400/(vehicle.weight||3400),.55,1.65),condition=clamp((vehicle.condition??100)/100,.35,1);
    const limit=clamp(82+18*(power-1),68,100),forward=!!input.forward,reverse=!!input.reverse,handbrake=!!input.handbrake;
    if(handbrake||forward&&reverse){const brake=(handbrake?62:48)*dt;speed=Math.sign(speed)*Math.max(0,Math.abs(speed)-brake)}
    else if(forward){speed=Math.min(limit,speed+(speed<0?45:25*power*condition*(1-.55*Math.max(0,speed)/limit))*dt)}
    else if(reverse){speed=speed>0?Math.max(0,speed-48*dt):Math.max(-18,speed-17*dt)}
    else{speed=Math.sign(speed)*Math.max(0,Math.abs(speed)-(4+Math.abs(speed)*.06)*dt)}
    const target=(input.right?1:0)-(input.left?1:0);steering+= (target-steering)*Math.min(1,dt*7);
    const turn=steering*dt*(.25+Math.min(Math.abs(speed)/20,1)*1.4)*(handbrake?1.3:1)*Math.sign(speed)*Math.min(Math.abs(speed)/3,1);
    return {speed,steering,turn};
  }
  const api={streetDriveStep,dragAcceleration,shiftQuality,conditionAfterRun,repairCost,racePayout,opponentET};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  root.MCOEngine=api;
})(typeof window!=="undefined"?window:globalThis);

