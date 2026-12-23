(()=>{
'use strict';
const city=window.ShiftCity, shell=document.querySelector('#game-shell'), frame=document.querySelector('#facility-frame'), facility=document.querySelector('#facility'), status=document.querySelector('#game-status');
let scene, ready=false, queued=null, player={cash:'—',rep:'—',wins:'—',car:'Your active car'};
function send(data){frame.contentWindow?.postMessage({source:'shift-city',...data},location.origin)}
function resize(){const s=shell.clientWidth/1280;facility.style.left=24*s+'px';facility.style.top=94*s+'px';facility.style.transform='scale('+s+')'}
new ResizeObserver(resize).observe(shell);resize();
function closeFacility(){facility.hidden=true;queued=null;send({action:'hide'});scene?.game.canvas.focus();}
function openFacility(group,option){
 const [label,screen,garageTab,online]=option;document.querySelector('#facility-title').textContent=group.name+' / '+label;facility.hidden=false;queued={action:'open',screen,garageTab,online};
 if(ready)send(queued);frame.focus();status.textContent='Opened '+label;
}
document.querySelector('#close-facility').addEventListener('click',closeFacility);
window.addEventListener('message',e=>{
 if(e.origin!==location.origin||e.source!==frame.contentWindow||e.data?.source!=='shift-legacy')return;
 if(e.data.action==='ready'){ready=true;if(queued)send(queued)}
 if(e.data.action==='state'){for(const k of ['cash','rep','wins','car'])if(typeof e.data[k]==='string'&&e.data[k].trim())player[k]=e.data[k].trim();scene?.hud()}
});
frame.addEventListener('load',()=>{send({action:'ping'});if(queued)send(queued)});
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&!facility.hidden)closeFacility()});
function boot(){
 const Phaser=window.Phaser;
 class CityScene extends Phaser.Scene{
  constructor(){super('city');this.selected=city.groups[0];this.busy=false;this.menu=[];}
  txt(x,y,t,size=16,color='#e6edec',extra={}){return this.add.text(x,y,t,{fontFamily:'Arial, Helvetica, sans-serif',fontSize:size+'px',color,...extra});}
  panel(g,x,y,w,h,fill=0x1c2930,edge=0x3e5158,r=6){g.fillStyle(fill,1).fillRoundedRect(x,y,w,h,r);g.lineStyle(1,edge,1).strokeRoundedRect(x,y,w,h,r)}
  button(x,y,w,h,label,fn,opts={}){
   const bg=this.add.rectangle(x,y,w,h,opts.fill??0x293941).setOrigin(0).setStrokeStyle(1,opts.edge??0x45565d).setInteractive({useHandCursor:true});
   const t=this.txt(x+(opts.left?12:w/2),y+h/2,label,opts.size??16,opts.color??'#e8efef',{fontStyle:opts.bold?'bold':'normal'}).setOrigin(opts.left?0:.5,.5);
   bg.on('pointerover',()=>bg.setFillStyle(opts.hover??0x40545c));bg.on('pointerout',()=>bg.setFillStyle(opts.fill??0x293941));bg.on('pointerdown',fn);return [bg,t];
  }
  create(){
   scene=this;this.game.canvas.tabIndex=0;this.game.canvas.setAttribute('aria-label','SHIFT city map. Click a destination or use the keyboard navigation.');
   this.cameras.main.setBackgroundColor('#121b20');
   const g=this.add.graphics();g.fillStyle(0x0e171c,1).fillRect(0,0,1280,89);g.fillStyle(0xe5b65a,1).fillRect(0,87,1280,2);
   this.txt(24,18,'SHIFT',38,'#efbd61',{fontStyle:'bold italic'});this.txt(27,61,'CITY DRIVE',11,'#a8b9ba',{letterSpacing:3});
   this.navBtns={};city.groups.forEach((d,i)=>{this.navBtns[d.id]=this.button(190+i*115,24,107,40,d.name,()=>this.travel(d),{bold:true});});
   this.cashText=this.txt(785,19,'',18,'#f0c66d',{fontStyle:'bold'});this.repText=this.txt(785,44,'',13,'#b3c7ca');
   this.button(1170,23,86,42,'FULL ↗',()=>{if(document.fullscreenElement)document.exitFullscreen?.();else document.documentElement.requestFullscreen?.().catch(()=>{});},{size:14});
   this.drawMap();this.routeInk=this.add.graphics().setDepth(2);
   this.pins={};city.groups.forEach(d=>this.pin(d));this.makeCar();
   this.side=this.add.graphics();this.hud();this.drawSidebar();
   const nav=document.querySelector('#accessible-nav');city.groups.forEach(d=>{const b=document.createElement('button');b.textContent=d.name;b.addEventListener('click',()=>this.travel(d));nav.appendChild(b)});
   this.input.keyboard.on('keydown',e=>{if(!facility.hidden)return;const n=Number(e.key);if(n>=1&&n<=5)this.travel(city.groups[n-1]);});
   document.querySelector('#loading').hidden=true;status.textContent='City loaded. Select a destination.';send({action:'ping'});
  }
  hud(){if(!this.cashText)return;this.cashText.setText('CASH  '+player.cash);this.repText.setText('REP '+player.rep+'   ·   WINS '+player.wins);if(this.carLabel?.active)this.carLabel.setText(player.car)}
  drawMap(){
   const g=this.add.graphics();this.panel(g,24,94,970,682,0x243a39,0x52645c,4);
   const {x:xs,y:ys}=city.roads;
   let seed=1933;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
   const fills=[0x45615b,0x52706b,0x3d5455,0x455d5e,0x625e53,0x57676a];
   // Distinct block shapes, rooftop details and curbside parking.
   for(let i=0;i<xs.length-1;i++)for(let j=0;j<ys.length-1;j++){
    const x=xs[i]+18,y=ys[j]+18,w=xs[i+1]-xs[i]-36,h=ys[j+1]-ys[j]-36;
    g.fillStyle(0x344b46).fillRect(x,y,w,h);g.lineStyle(1,0x64776b,.55).strokeRect(x,y,w,h);
    if(i===3&&j===0){
     g.fillStyle(0x222d30).fillRoundedRect(x+7,y+7,w-14,h-14,15);g.lineStyle(5,0x6c817f).strokeRoundedRect(x+16,y+14,w-32,h-28,15);g.fillStyle(0x395648).fillRoundedRect(x+30,y+28,w-60,h-56,8);
     for(let z=0;z<9;z++)g.fillStyle(z%2?0xddd8c4:0x363e41).fillRect(x+13+z*7,y+8,6,5);
     continue;
    }
    if(i===4&&j===0){g.fillStyle(0x303b3d).fillRect(x+8,y+7,w-16,h-14);for(let n=0;n<3;n++){g.lineStyle(1,0x939c91,.8).lineBetween(x+12,y+18+n*27,x+w-12,y+18+n*27)}g.fillStyle(0xe4d3ab).fillRect(x+w-19,y+7,6,h-14);continue}
    if(i===2&&j===2){g.fillStyle(0x345d49).fillRect(x+4,y+4,w-8,h-8);g.fillStyle(0x43776d).fillEllipse(x+w*.60,y+h*.52,w*.57,h*.62);for(let n=0;n<20;n++){let tx=x+10+rnd()*(w-20),ty=y+10+rnd()*(h-20);if(Math.abs(tx-(x+w*.6))>w*.30||Math.abs(ty-(y+h*.52))>h*.30){g.fillStyle(0x1e4036).fillCircle(tx+2,ty+3,7);g.fillStyle(0x53885d).fillCircle(tx,ty,6)}}continue}
    const cols=i===0||i===1?2:3,rows=j===3?1:2;for(let a=0;a<cols;a++)for(let b=0;b<rows;b++){
     const cw=w/cols,ch=h/rows,bx=x+a*cw+5+rnd()*4,by=y+b*ch+6,bw=cw-14,bh=ch-14;
     if(rnd()<.13){g.fillStyle(0x273536).fillRect(bx,by,bw,bh);for(let q=0;q<4;q++)g.lineStyle(1,0x697c77,.7).lineBetween(bx+q*bw/4,by,bx+q*bw/4,by+bh);continue}
     g.fillStyle(0x19292b,.72).fillRect(bx+5,by+6,bw,bh);g.fillStyle(fills[Math.floor(rnd()*fills.length)]).fillRect(bx,by,bw,bh);g.lineStyle(1,0x80908b,.6).strokeRect(bx,by,bw,bh);g.fillStyle(0x2d4142,.8).fillRect(bx+4,by+4,bw-8,5);
     if(bw>35)g.fillStyle(0x8f9c91,.65).fillRect(bx+bw*.55,by+bh*.35,10,9);
    }
   }
   // Road network sits above the blocks: clean Flash-style street geometry.
   for(const x of xs){g.fillStyle(0x718076).fillRect(x-16,112,32,646);g.fillStyle(0x2c383c).fillRect(x-13,112,26,646);}
   for(const y of ys){g.fillStyle(0x718076).fillRect(40,y-16,938,32);g.fillStyle(0x2c383c).fillRect(40,y-13,938,26);}
   g.lineStyle(1,0xbeb9a0,.6);
   for(const x of xs)for(let y=120;y<750;y+=18)if(!ys.some(v=>Math.abs(v-y)<20))g.lineBetween(x,y,x,y+8);
   for(const y of ys)for(let x=44;x<970;x+=18)if(!xs.some(v=>Math.abs(v-x)<20))g.lineBetween(x,y,x+8,y);
   for(const x of xs)for(const y of ys){g.fillStyle(0xc0c8b8,.22);for(let k=-9;k<=9;k+=5){g.fillRect(x+k,y-17,3,5);g.fillRect(x-17,y+k,5,3)}}
   this.txt(38,110,'MOTOR CITY',14,'#ced8ce',{fontStyle:'bold',backgroundColor:'#293f3d',padding:{x:8,y:5}});
   this.txt(40,747,'Click a district to drive there automatically.',13,'#d1dcd6',{backgroundColor:'#263a37',padding:{x:7,y:4}});
  }
  pin(d){
   const x=d.x,y=d.y;
   let halo=this.add.circle(x,y,16,d.color,.14).setStrokeStyle(2,d.color,.6).setDepth(3);
   let dot=this.add.circle(x,y,7,d.color,1).setStrokeStyle(2,0x152025).setDepth(4);
   const title=d.name.toUpperCase(),w=Math.max(104,title.length*9+24);
   const bg=this.add.rectangle(x,y-30,w,30,0x142127,.96).setStrokeStyle(1,d.color).setDepth(5).setInteractive({useHandCursor:true});
   const text=this.txt(x,y-30,title,15,'#edf3ef',{fontStyle:'bold'}).setOrigin(.5).setDepth(6);
   bg.on('pointerdown',()=>this.travel(d)).on('pointerover',()=>{bg.setFillStyle(d.color,.9);text.setColor('#102026')}).on('pointerout',()=>{bg.setFillStyle(0x142127,.96);text.setColor('#edf3ef')});
   dot.setInteractive({useHandCursor:true}).on('pointerdown',()=>this.travel(d));this.pins[d.id]={halo};
  }
  makeCar(){
   const p=this.selected,g=this.add.graphics();
   g.fillStyle(0x0e1518,.7).fillRoundedRect(-15,-8,30,16,5);
   g.fillStyle(0x12181b).fillRect(-11,-9,6,3).fillRect(5,-9,6,3).fillRect(-11,6,6,3).fillRect(5,6,6,3);
   g.fillStyle(0xe9b75a).fillRoundedRect(-13,-6,26,12,3);g.fillStyle(0x253c43).fillRoundedRect(-5,-5,9,10,2);g.fillStyle(0xffe7a0).fillRect(11,-5,2,3).fillRect(11,2,2,3);g.fillStyle(0xd05844).fillRect(-13,-5,2,3).fillRect(-13,2,2,3);
   this.car=this.add.container(p.x,p.y,[g]).setDepth(10);this.car.setAngle(0);
  }
  drawSidebar(){
   for(const item of this.menu)item.destroy();this.menu=[];this.carLabel=null;this.side.clear();this.panel(this.side,1006,94,250,682,0x18252c,0x40545a,4);
   const d=this.selected,add=(...o)=>this.menu.push(...o);
   this.side.fillStyle(d.color,1).fillRect(1007,95,248,4);
   add(this.txt(1022,116,this.busy?'EN ROUTE':d.district,11,'#a3b5b9',{fontStyle:'bold',letterSpacing:1}));
   add(this.txt(1022,140,d.name.toUpperCase(),29,'#e9efed',{fontStyle:'bold'}));
   add(this.txt(1022,184,this.busy?'Driving automatically…':d.description,15,'#adbec1',{wordWrap:{width:218}}));
   this.side.lineStyle(1,0x40545a).lineBetween(1022,232,1240,232);
   if(this.busy){add(this.txt(1022,256,'Please wait for arrival.',15,'#e5b65a'));return}
   d.options.forEach((o,i)=>add(...this.button(1022,249+i*58,218,48,o[0]+'   ›',()=>openFacility(d,o),{left:true,size:15,bold:true,edge:0x42545b})));
   add(this.txt(1022,712,'ACTIVE RIDE',11,'#99adaf',{fontStyle:'bold'}));this.carLabel=this.txt(1022,730,player.car,14,'#e5b65a',{wordWrap:{width:215}});add(this.carLabel);
  }
  travel(d){
   if(this.busy)return;if(!facility.hidden)closeFacility();
   if(d.id===this.selected.id){this.drawSidebar();return}
   const path=city.route(this.selected,d);this.selected=d;this.busy=true;this.drawSidebar();status.textContent='Driving to '+d.name;
   this.routeInk.clear().lineStyle(5,d.color,.8).strokePoints(path,false);
   const next=i=>{
    if(i>=path.length){this.busy=false;this.routeInk.clear();this.drawSidebar();status.textContent='Arrived at '+d.name;return;}
    const p=path[i],dx=p.x-this.car.x,dy=p.y-this.car.y;
    this.car.setAngle(Phaser.Math.RadToDeg(Math.atan2(dy,dx)));
    this.tweens.add({targets:this.car,x:p.x,y:p.y,duration:Math.max(350,Math.hypot(dx,dy)*3),ease:'Sine.easeInOut',onComplete:()=>next(i+1)});
   };next(1);
  }
 }
 new Phaser.Game({type:Phaser.AUTO,parent:'phaser-world',width:1280,height:800,backgroundColor:'#121b20',scale:{mode:Phaser.Scale.FIT,autoCenter:Phaser.Scale.CENTER_BOTH},scene:CityScene,render:{antialias:true,pixelArt:false},audio:{noAudio:true}});
}
const sources=['https://cdn.jsdelivr.net/npm/phaser@3.90.0/dist/phaser.min.js','https://cdnjs.cloudflare.com/ajax/libs/phaser/3.90.0/phaser.min.js'];
function load(i){if(window.Phaser){boot();return}if(i>=sources.length){document.querySelector('#loading-text').textContent='The game engine could not load. Try the classic version or reload.';return}const s=document.createElement('script');s.src=sources[i];s.onload=()=>window.Phaser?boot():load(i+1);s.onerror=()=>load(i+1);document.head.appendChild(s)}
load(0);
})();
