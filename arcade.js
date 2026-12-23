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
  constructor(){super('city');this.selected=city.groups[0];this.busy=false;this.menu=[];this.mapItems=[];this.island=this.selected.island;}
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
   this.drawMap();this.routeInk=this.add.graphics().setDepth(2);this.makeCar();
   this.side=this.add.graphics();this.hud();this.drawSidebar();
   const nav=document.querySelector('#accessible-nav');city.groups.forEach(d=>{const b=document.createElement('button');b.textContent=d.name;b.addEventListener('click',()=>this.travel(d));nav.appendChild(b)});
   this.input.keyboard.on('keydown',e=>{if(!facility.hidden)return;const n=Number(e.key);if(n>=1&&n<=5)this.travel(city.groups[n-1]);});
   document.querySelector('#loading').hidden=true;status.textContent='City loaded. Select a destination.';send({action:'ping'});
  }
  hud(){if(!this.cashText)return;this.cashText.setText('CASH  '+player.cash);this.repText.setText('REP '+player.rep+'   ·   WINS '+player.wins);if(this.carLabel?.active)this.carLabel.setText(player.car)}
  drawMap(){
   for(const o of this.mapItems)o.destroy();this.mapItems=[];const add=(...o)=>this.mapItems.push(...o);
   const island=city.islands.find(i=>i.id===this.island);
   const g=this.add.graphics();g.setDepth(0);add(g);this.panel(g,24,94,970,682,0x18252c,0x52645c,4);window.ShiftIslandArt.draw(g,island);
   add(this.txt(42,110,island.name.toUpperCase(),25,'#24424b',{fontStyle:'bold'}));
   add(this.txt(44,140,island.subtitle,11,'#385c64',{fontStyle:'bold',letterSpacing:1}));
   add(this.txt(950,113,'N',13,'#365460',{fontStyle:'bold'}).setOrigin(.5,0));
   add(this.txt(51,699,'CITY MAP',9,'#3e616b',{fontStyle:'bold'}));
   for(const [x,y,label] of island.labels)add(this.txt(x,y,label,10,'#45574e',{fontStyle:'bold',backgroundColor:'#c8c9a7',padding:{x:3,y:2}}).setOrigin(.5));
   // Island tabs travel to the island's hub, without dropping the active game save.
   city.islands.forEach((i,n)=>add(...this.button(43+n*157,159,149,32,i.name,()=>this.travel(city.groups.find(d=>d.id===i.hub)),{size:13,bold:true,fill:i.id===island.id?0x2f5962:0x457882,edge:0x63868b})));
   const strip=this.add.graphics();strip.fillStyle(0x17262d).fillRect(25,715,968,60);strip.lineStyle(1,0x4c6268).lineBetween(25,715,993,715);add(strip);
   add(this.txt(43,728,'MAP LEGEND',11,'#9eb2b9',{fontStyle:'bold'}));
   city.groups.forEach((d,i)=>{const x=43+i*160;const dot=this.add.circle(x+7,752,6,d.color).setStrokeStyle(1,0xffffff,.5);const t=this.txt(x+19,744,d.name,14,'#e5ece9');add(dot,t);const hit=this.add.rectangle(x,739,145,29,0xffffff,0.001).setOrigin(0).setInteractive({useHandCursor:true});hit.on('pointerdown',()=>this.travel(d));add(hit)});
   add(this.txt(855,730,'CLICK TO TRAVEL',10,'#9eb2b9',{fontStyle:'bold'}));
   city.groups.filter(d=>d.island===island.id).forEach(d=>this.pin(d));
  }
  pin(d){
   const x=d.x,y=d.y;
   let halo=this.add.circle(x,y,16,d.color,.14).setStrokeStyle(2,d.color,.6).setDepth(3);
   let dot=this.add.circle(x,y,7,d.color,1).setStrokeStyle(2,0x152025).setDepth(4);
   const title=d.name.toUpperCase(),w=Math.max(104,title.length*9+24);
   const bg=this.add.rectangle(x,y-30,w,30,0x142127,.96).setStrokeStyle(1,d.color).setDepth(5).setInteractive({useHandCursor:true});
   const text=this.txt(x,y-30,title,15,'#edf3ef',{fontStyle:'bold'}).setOrigin(.5).setDepth(6);
   bg.on('pointerdown',()=>this.travel(d)).on('pointerover',()=>{bg.setFillStyle(d.color,.9);text.setColor('#102026')}).on('pointerout',()=>{bg.setFillStyle(0x142127,.96);text.setColor('#edf3ef')});
   dot.setInteractive({useHandCursor:true}).on('pointerdown',()=>this.travel(d));this.mapItems.push(halo,dot,bg,text);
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
   const journey=city.route(this.selected,d);this.selected=d;this.busy=true;this.drawSidebar();status.textContent='Driving to '+d.name;
   let i=0;const leg=()=>{
    if(i>=journey.length){this.busy=false;this.routeInk.clear();this.drawSidebar();status.textContent='Arrived at '+d.name;return;}
    const {island,points}=journey[i++];
    if(this.island!==island){this.island=island;this.drawMap();this.car.setPosition(points[0].x,points[0].y);this.cameras.main.flash(220,190,218,221,false)}
    this.routeInk.clear().lineStyle(5,d.color,.85).strokePoints(points,false);
    const lengths=[0];for(let j=1;j<points.length;j++)lengths.push(lengths[j-1]+Math.hypot(points[j].x-points[j-1].x,points[j].y-points[j-1].y));
    const total=lengths.at(-1),progress={distance:0};
    this.tweens.add({targets:progress,distance:total,duration:Math.max(300,total*1.6),ease:'Linear',onUpdate:()=>{
     let j=1;while(j<lengths.length-1&&lengths[j]<progress.distance)j++;const a=points[j-1],b=points[j],t=(progress.distance-lengths[j-1])/Math.max(1,lengths[j]-lengths[j-1]);
     this.car.setPosition(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t);this.car.setAngle(Phaser.Math.RadToDeg(Math.atan2(b.y-a.y,b.x-a.x)));
    },onComplete:()=>{this.car.setPosition(points.at(-1).x,points.at(-1).y);leg()}});
   };leg();
  }
 }
 new Phaser.Game({type:Phaser.AUTO,parent:'phaser-world',width:1280,height:800,backgroundColor:'#121b20',scale:{mode:Phaser.Scale.FIT,autoCenter:Phaser.Scale.CENTER_BOTH},scene:CityScene,render:{antialias:true,pixelArt:false},audio:{noAudio:true}});
}
const sources=['https://cdn.jsdelivr.net/npm/phaser@3.90.0/dist/phaser.min.js','https://cdnjs.cloudflare.com/ajax/libs/phaser/3.90.0/phaser.min.js'];
function load(i){if(window.Phaser){boot();return}if(i>=sources.length){document.querySelector('#loading-text').textContent='The game engine could not load. Try the classic version or reload.';return}const s=document.createElement('script');s.src=sources[i];s.onload=()=>window.Phaser?boot():load(i+1);s.onerror=()=>load(i+1);document.head.appendChild(s)}
load(0);
})();
