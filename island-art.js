/* Lightweight original atlas art; all roads use the same geometry as navigation. */
(function(root){
 function inside(x,y,poly){let yes=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const [a,b]=poly[i],[c,d]=poly[j];if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)yes=!yes}return yes}
 function segmentDist(x,y,a,b){const dx=b.x-a.x,dy=b.y-a.y,t=Math.max(0,Math.min(1,((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy||1)));return Math.hypot(x-a.x-dx*t,y-a.y-dy*t)}
 function draw(g,island){
  let seed=345+island.name.length*177;const rnd=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296};
  const pts=island.land.map(([x,y])=>({x,y}));
  g.fillStyle(0xa5c7d0,1).fillRect(25,95,968,620);
  // Subtle open-water chart marks.
  g.lineStyle(1,0x8db7c1,.45);for(let y=150;y<700;y+=53)for(let x=42;x<975;x+=87){if(!inside(x,y,island.land))g.lineBetween(x,y,x+22,y+1)}
  g.fillStyle(0x85adb8).fillPoints(pts.map(p=>({x:p.x+4,y:p.y+6})),true);
  g.fillStyle(0x9eb27a).fillPoints(pts,true);g.lineStyle(9,0xc8c19a).strokePoints(pts,true);
  // Terrain and designated park grounds.
  const roads=island.paths.flatMap(p=>p.points.slice(1).map((b,i)=>[p.points[i],b]));
  const dist=(x,y)=>Math.min(...roads.map(([a,b])=>segmentDist(x,y,a,b)));
  for(const [x,y,w,h] of island.parks){g.fillStyle(0x819b68,.85).fillEllipse(x,y,w*2,h*2);g.lineStyle(1,0xc0ca90,.8).strokeEllipse(x,y,w*2,h*2);for(let i=0;i<27;i++){let tx=x+(rnd()-.5)*w*1.65,ty=y+(rnd()-.5)*h*1.5;if(inside(tx,ty,island.land)&&dist(tx,ty)>16){g.fillStyle(0x607e57).fillCircle(tx+1,ty+2,4+rnd()*3);g.fillStyle(0x74945f).fillCircle(tx,ty,4+rnd()*3)}}}
  // Warehouses, city blocks and scattered rural parcels follow the winding roads.
  const palette=island.style==='industrial'?[0xad8e7a,0xbe9f82,0x8c9695,0xb9a68b]:island.style==='urban'?[0xb48e83,0xb6a598,0x9da0a6,0xcead92]:[0xb19b81,0xaaa18b,0xbfae91];
  const occupied=[];
  for(const p of island.paths){
   let run=0;for(let i=1;i<p.points.length;i++){let a=p.points[i-1],b=p.points[i],dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);if(len<1)continue;
    let t=run;for(;t<len;t+=island.style==='rural'?48:30){for(const side of [-1,1]){
     if(rnd()<(island.style==='rural'?.55:.12))continue;
     const ux=dx/len,uy=dy/len,wide=11+rnd()*8,deep=9+rnd()*9,offset=24+deep*.55+rnd()*5,x=a.x+ux*t-uy*offset*side,y=a.y+uy*t+ux*offset*side;
     if(x<42||x>976||y<112||y>700||!inside(x,y,island.land)||dist(x,y)<21||island.parks.some(([px,py,w,h])=>Math.hypot((x-px)/w,(y-py)/h)<1.1)||occupied.some(o=>Math.hypot(x-o.x,y-o.y)<24))continue;
     if(island.id==='speedway'&&x>414&&x<694&&y>265&&y<430)continue;
     const corners=(w,h,ox=0,oy=0)=>[[-w,-h],[w,-h],[w,h],[-w,h]].map(([u,v])=>({x:x+ux*u-uy*v+ox,y:y+uy*u+ux*v+oy}));
     if(corners(wide,deep).some(q=>!inside(q.x,q.y,island.land)||dist(q.x,q.y)<11))continue;
     occupied.push({x,y});g.fillStyle(0x8e9272,.5).fillPoints(corners(wide+2,deep+2),true);g.fillStyle(0x677c70,.35).fillPoints(corners(wide-1,deep-1,3,3),true);g.fillStyle(palette[Math.floor(rnd()*palette.length)]).fillPoints(corners(wide-1,deep-1),true);g.lineStyle(1,0xc8bca1,.85).strokePoints(corners(wide-1,deep-1),true);
    }}run=t-len;
   }
  }
  // Recognizable landmarks, distinct from the street network.
  if(island.id==='harbor'){
   for(let i=0;i<4;i++){g.fillStyle(0xc2b99c).fillRect(103+i*23,459+i*11,50,9);g.lineStyle(1,0x8a9a97).strokeRect(103+i*23,459+i*11,50,9)}
   for(let i=0;i<5;i++){g.fillStyle(i%2?0x9b7b6f:0x809398).fillRect(645+i*14,174,10,24)}
  }
  if(island.id==='bay'){
   g.fillStyle(0x88aea7).fillEllipse(510,510,68,47);g.lineStyle(2,0xd9d4b8).strokeEllipse(510,510,79,57);
   g.fillStyle(0xcfc3a5).fillRect(750,554,52,12);for(let i=0;i<4;i++)g.fillStyle(0xb9b09a).fillRect(764+i*12,564,5,20);
  }
  if(island.id==='speedway'){
   // Race complex: oval, paved paddock and grandstands.
   g.fillStyle(0xb5b49a).fillRoundedRect(429,273,245,154,34);g.fillStyle(0x78837d).fillRoundedRect(443,284,215,128,55);g.lineStyle(2,0xf4e8cc).strokeRoundedRect(451,292,199,112,48);g.fillStyle(0x91a578).fillRoundedRect(466,306,169,84,35);
   g.fillStyle(0xc3c0a8).fillRect(464,420,184,9);for(let i=0;i<12;i++)g.fillStyle(i%2?0x8b9794:0xe5dac0).fillRect(464+i*15,420,12,9);
  }
  // Water crossings have darker embankments and explicit deck lines.
  for(const p of island.paths){g.lineStyle(p.bridge?21:19,p.bridge?0x819593:0xb3b095,1).strokePoints(p.points,false);g.lineStyle(p.bridge?15:13,0xf0ead8,1).strokePoints(p.points,false)}
  for(const p of island.paths){g.lineStyle(1,p.bridge?0xc4bbaa:0xdad0b6,.85).strokePoints(p.points,false)}
  // Compass and chart scale.
  g.fillStyle(0x365460).fillTriangle(950,133,942,153,958,153);g.lineStyle(1,0x365460).lineBetween(950,153,950,163);
  g.lineStyle(2,0x3e616b).lineBetween(50,689,111,689).lineBetween(50,684,50,694).lineBetween(111,684,111,694);
 }
 root.ShiftIslandArt={draw,inside};
})(typeof globalThis!=='undefined'?globalThis:window);
