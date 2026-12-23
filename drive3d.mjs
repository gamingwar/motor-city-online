import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.172.0/build/three.module.js";

const mount=document.getElementById("drive3dMount");
const status=document.getElementById("drive3dStatus");
const speedLabel=document.getElementById("drive3dSpeed");
const keys=new Set();
if(mount){
 const scene=new THREE.Scene();scene.background=new THREE.Color(0x18242a);scene.fog=new THREE.Fog(0x18242a,90,360);
 const camera=new THREE.PerspectiveCamera(62,1,.1,650);
 const renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.18;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;mount.append(renderer.domElement);renderer.domElement.style.width="100%";renderer.domElement.style.height="100%";renderer.domElement.style.display="block";
 scene.add(new THREE.HemisphereLight(0xc7d9e2,0x263027,2));
 const sun=new THREE.DirectionalLight(0xffe2b4,2.5);sun.position.set(-80,130,65);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);scene.add(sun);
 const ground=new THREE.Mesh(new THREE.PlaneGeometry(620,620),new THREE.MeshStandardMaterial({color:0x34473b,roughness:1}));ground.rotation.x=-Math.PI/2;ground.position.y=-.12;ground.receiveShadow=true;scene.add(ground);
 const roadMat=new THREE.MeshStandardMaterial({color:0x30383d,roughness:.95}),lineMat=new THREE.MeshStandardMaterial({color:0xd6c89a}),buildingMats=[0x4c565b,0x62676a,0x3c4b53,0x756f65,0x515b61].map(color=>new THREE.MeshStandardMaterial({color,roughness:.92}));
 const boxGeo=new THREE.BoxGeometry(1,1,1),laneGeo=new THREE.BoxGeometry(1,.025,1);
 for(let i=-3;i<=3;i++){
  const roadX=new THREE.Mesh(new THREE.PlaneGeometry(22,600),roadMat);roadX.rotation.x=-Math.PI/2;roadX.position.set(i*80,0,0);roadX.receiveShadow=true;scene.add(roadX);
  const roadZ=new THREE.Mesh(new THREE.PlaneGeometry(600,22),roadMat);roadZ.rotation.x=-Math.PI/2;roadZ.position.set(0,0,i*80);roadZ.receiveShadow=true;scene.add(roadZ);
  for(let side of [-1,1]){const line=new THREE.Mesh(new THREE.PlaneGeometry(.22,600),lineMat);line.rotation.x=-Math.PI/2;line.position.set(i*80+side*10,.02,0);scene.add(line);const line2=new THREE.Mesh(new THREE.PlaneGeometry(600,.22),lineMat);line2.rotation.x=-Math.PI/2;line2.position.set(0,.02,i*80+side*10);scene.add(line2)}
 }
 // Painted lane dashes, raised curbs, sidewalks and arcade street lamps.
 const dashMat=new THREE.MeshStandardMaterial({color:0xf2d58a,emissive:0x3b2910,emissiveIntensity:.18});
 const curbMat=new THREE.MeshStandardMaterial({color:0xd65d4d,roughness:.78});
 const walkMat=new THREE.MeshStandardMaterial({color:0x69777b,roughness:1});
 const lampMat=new THREE.MeshStandardMaterial({color:0x25343b,metalness:.35,roughness:.55});
 const lampGlow=new THREE.MeshStandardMaterial({color:0xf4d58a,emissive:0xffc85b,emissiveIntensity:1.8});
 const dashGeo=new THREE.BoxGeometry(.18,.035,3.2),sideGeo=new THREE.BoxGeometry(3.2,.16,600),curbGeo=new THREE.BoxGeometry(.28,.22,600);
 for(let i=-3;i<=3;i++){
  for(const side of [-1,1]){
   const walkX=new THREE.Mesh(sideGeo,walkMat);walkX.position.set(i*80+side*12.7,.01,0);scene.add(walkX);
   const walkZ=new THREE.Mesh(new THREE.BoxGeometry(600,.16,3.2),walkMat);walkZ.position.set(0,.01,i*80+side*12.7);scene.add(walkZ);
   const curbX=new THREE.Mesh(curbGeo,curbMat);curbX.position.set(i*80+side*11.15,.1,0);scene.add(curbX);
   const curbZ=new THREE.Mesh(new THREE.BoxGeometry(600,.22,.28),curbMat);curbZ.position.set(0,.1,i*80+side*11.15);scene.add(curbZ);
  }
  for(let k=-2;k<=2;k++)for(const side of [-1,1]){
   const dx=new THREE.Mesh(dashGeo,dashMat);dx.position.set(i*80+side*5.25,.035,k*18);scene.add(dx);
   const dz=new THREE.Mesh(new THREE.BoxGeometry(3.2,.035,.18),dashMat);dz.position.set(k*18,.035,i*80+side*5.25);scene.add(dz);
  }
  for(const side of [-1,1]){
   const x=i*80+side*16.1,z=(i%2?1:-1)*37;
   const post=new THREE.Mesh(new THREE.CylinderGeometry(.12,.18,6,8),lampMat);post.position.set(x,3,z);scene.add(post);
   const arm=new THREE.Mesh(new THREE.BoxGeometry(1.3,.12,.12),lampMat);arm.position.set(x-side*.55,5.8,z);scene.add(arm);
   const bulb=new THREE.Mesh(new THREE.SphereGeometry(.28,8,8),lampGlow);bulb.position.set(x-side*1.1,5.65,z);scene.add(bulb);
  }
 }
 const obstacles=[];
 for(let gx=-3;gx<3;gx++)for(let gz=-3;gz<3;gz++){
  const bx=gx*80+40,bz=gz*80+40;
  for(let sx of [-1,1])for(let sz of [-1,1]){
   const width=18+(Math.abs(gx*7+gz*11+sx*5+sz*3)%9),depth=17+(Math.abs(gx*13+gz*3+sx*7+sz)%10),height=12+(Math.abs(gx*17+gz*9+sx*11+sz*5)%38);
   const x=bx+sx*(17+width/2),z=bz+sz*(17+depth/2);
   const mesh=new THREE.Mesh(boxGeo,buildingMats[Math.abs(gx*3+gz*5+sx+sz)%buildingMats.length]);mesh.scale.set(width,height,depth);mesh.position.set(x,height/2,z);mesh.castShadow=true;mesh.receiveShadow=true;scene.add(mesh);obstacles.push({x,z,rx:width/2+2,rz:depth/2+2});
  }
 }
 function buildStreetCar(color,accent,styleId="coupe"){
  const g=new THREE.Group();
  // Compact arcade-game proportions vary by vehicle family; static showroom art is authored separately at higher detail.
  const profile={chevelle:[1.1,1.12,.98],muscle:[1.07,1.08,1],classic:[1.04,1.06,1.04],skyline:[1.02,1.04,1.02],wrx:[1.02,1.02,1.04],rx7:[.96,.98,.94],nsx:[.94,.96,.9],sport:[.95,.97,.92],s2000:[.97,.98,.94]}[styleId]||[1,1,1];
  const paint=new THREE.MeshStandardMaterial({color,metalness:.12,roughness:.52}),glass=new THREE.MeshStandardMaterial({color:0x24718a,metalness:.08,roughness:.32}),dark=new THREE.MeshStandardMaterial({color:0x101820,roughness:.88}),trim=new THREE.MeshStandardMaterial({color:accent,metalness:.18,roughness:.48,emissive:accent,emissiveIntensity:.28});
  const add=(geo,mat,pos)=>{const m=new THREE.Mesh(geo,mat);m.position.set(...pos);m.castShadow=true;g.add(m);return m};
  // SHIFT arcade body kit: rounded low-poly shell with a tapered greenhouse.
  const footprint=new THREE.Shape();
  footprint.moveTo(-.82,-2.12);footprint.quadraticCurveTo(-1.08,-2.12,-1.08,-1.78);
  footprint.lineTo(-1.02,1.55);footprint.quadraticCurveTo(-.98,2.05,-.62,2.12);
  footprint.lineTo(.62,2.12);footprint.quadraticCurveTo(.98,2.05,1.02,1.55);
  footprint.lineTo(1.08,-1.78);footprint.quadraticCurveTo(1.08,-2.12,.82,-2.12);
  footprint.closePath();
  const shell=new THREE.Mesh(new THREE.ExtrudeGeometry(footprint,{depth:.5,bevelEnabled:true,bevelSegments:3,steps:1,bevelSize:.07,bevelThickness:.07,curveSegments:5}),paint);
  shell.rotation.x=-Math.PI/2;shell.position.y=.52;shell.castShadow=true;shell.receiveShadow=true;g.add(shell);
  // Faceted cabin with sloped glass surfaces, rather than a solid glass box.
  const cabinGeo=new THREE.BufferGeometry();
  cabinGeo.setAttribute("position",new THREE.Float32BufferAttribute([
   -.87,1.03,1.02,.87,1.03,1.02,.67,1.68,.58,-.67,1.68,.58,
   -.87,1.03,-1.18,.87,1.03,-1.18,.67,1.68,-.78,-.67,1.68,-.78,
   -.87,1.03,1.02,-.67,1.68,.58,.67,1.68,.58,.87,1.03,1.02,
   -.87,1.03,-1.18,.87,1.03,-1.18,.67,1.68,-.78,-.67,1.68,-.78,
   -.67,1.68,.58,.67,1.68,.58,.67,1.68,-.78,-.67,1.68,-.78
  ],3));
  cabinGeo.setIndex([0,1,2,0,2,3,4,6,5,4,7,6,8,9,10,8,10,11,12,13,14,12,14,15,16,17,18,16,18,19]);
  cabinGeo.computeVertexNormals();
  const cabin=new THREE.Mesh(cabinGeo,glass);cabin.material.side=THREE.DoubleSide;cabin.castShadow=true;g.add(cabin);
  add(new THREE.BoxGeometry(1.34,.08,1.22),paint,[0,1.69,-.1]);
  add(new THREE.BoxGeometry(1.18,.035,.06),trim,[0,1.72,-.1]);
  add(new THREE.BoxGeometry(1.9,.12,1.1),paint,[0,1.1,1.48]);
  add(new THREE.BoxGeometry(1.85,.1,.85),paint,[0,1.08,-1.55]);
  add(new THREE.BoxGeometry(2.28,.1,.22),trim,[0,.56,1.95]);
  add(new THREE.BoxGeometry(2.28,.12,.2),dark,[0,.62,-2.05]);
  add(new THREE.BoxGeometry(1.92,.12,.13),trim,[0,1.34,.05]);
  add(new THREE.BoxGeometry(.82,.13,.58),trim,[0,1.12,1.04]);
  add(new THREE.BoxGeometry(2.2,.12,.32),dark,[0,.43,2.12]);
  for(const x of [-1.07,1.07]){add(new THREE.BoxGeometry(.16,.18,2.85),trim,[x,.48,-.05]);add(new THREE.BoxGeometry(.22,.28,.58),paint,[x,.7,1.28]);add(new THREE.BoxGeometry(.22,.28,.58),paint,[x,.7,-1.28]);add(new THREE.BoxGeometry(.2,.16,.35),paint,[x*1.02,1.18,.42])}
  add(new THREE.BoxGeometry(2.12,.11,.36),trim,[0,1.56,-1.88]);
  add(new THREE.BoxGeometry(.12,.3,.12),dark,[-.72,1.4,-1.82]);add(new THREE.BoxGeometry(.12,.3,.12),dark,[.72,1.4,-1.82]);
  add(new THREE.BoxGeometry(.22,.08,.32),dark,[-.62,.47,-2.08]);add(new THREE.BoxGeometry(.22,.08,.32),dark,[.62,.47,-2.08]);
  add(new THREE.BoxGeometry(.14,.07,.3),trim,[-.62,.48,-2.1]);add(new THREE.BoxGeometry(.14,.07,.3),trim,[.62,.48,-2.1]);
  const wheelMat=new THREE.MeshStandardMaterial({color:0x080d14,roughness:.96}),rimMat=new THREE.MeshStandardMaterial({color:0xe1e8e8,metalness:.28,roughness:.52});
  const wheelGeo=new THREE.CylinderGeometry(.43,.43,.3,20),rimGeo=new THREE.CylinderGeometry(.23,.23,.315,12);
  for(const x of [-1.08,1.08])for(const z of [-1.38,1.38]){
  const w=add(wheelGeo,wheelMat,[x,.43,z]);w.rotation.z=Math.PI/2;
  const rim=add(rimGeo,rimMat,[x*1.006,.43,z]);rim.rotation.z=Math.PI/2;
  const ring=add(new THREE.TorusGeometry(.31,.035,8,20),trim,[x*1.145,.43,z]);ring.rotation.y=Math.PI/2;
  for(let s=0;s<5;s++){const a=s*Math.PI*2/5,spoke=add(new THREE.BoxGeometry(.035,.3,.07),rimMat,[x*1.15,.43+Math.cos(a)*.13,z+Math.sin(a)*.13]);spoke.rotation.x=a}
 }
  // Arcade-readable side glazing, mirrors, bumpers and grille slats.
  const windowMat=new THREE.MeshStandardMaterial({color:0x142c3c,metalness:.18,roughness:.22,transparent:true,opacity:.9,side:THREE.DoubleSide});
  for(const side of [-1,1]){
   const sideWindow=new THREE.Mesh(new THREE.BufferGeometry(),windowMat);
   const v=[side*.89,1.08,.82,side*.68,1.61,.47,side*.68,1.61,-.64,side*.89,1.08,-.98];
   sideWindow.geometry.setAttribute("position",new THREE.Float32BufferAttribute(v,3));sideWindow.geometry.setIndex([0,1,2,0,2,3]);sideWindow.geometry.computeVertexNormals();g.add(sideWindow);
   add(new THREE.BoxGeometry(.13,.12,.24),trim,[side*1.03,1.22,.78]);
   add(new THREE.BoxGeometry(.07,.06,.18),dark,[side*1.08,1.24,.78]);
   add(new THREE.BoxGeometry(.09,.12,1.65),dark,[side*1.02,.9,-.12]);
  }
  const grilleMat=new THREE.MeshStandardMaterial({color:0x090e12,metalness:.22,roughness:.72});
  add(new THREE.BoxGeometry(.88,.2,.045),grilleMat,[0,.83,2.19]);
  for(let n=0;n<5;n++)add(new THREE.BoxGeometry(.82,.018,.052),trim,[0,.77+n*.032,2.215]);
  add(new THREE.BoxGeometry(2.32,.13,.2),trim,[0,.54,2.22]);
  add(new THREE.BoxGeometry(2.32,.13,.2),trim,[0,.54,-2.2]);
  for(const x of [-.88,.88]){
   add(new THREE.BoxGeometry(.28,.08,.06),dark,[x,.67,2.2]);
   add(new THREE.BoxGeometry(.3,.075,.06),trim,[x,.68,-2.18]);
  }
  const lampMat=new THREE.MeshStandardMaterial({color:0xfff0c5,emissive:0x9a7135,emissiveIntensity:1.7});
  for(const x of [-.72,.72]){add(new THREE.BoxGeometry(.38,.14,.07),lampMat,[x,.86,2.14]);add(new THREE.BoxGeometry(.3,.12,.06),trim,[x,.78,-2.14])}
  if(styleId==="chevelle"){
   const blackGrille=new THREE.MeshStandardMaterial({color:0x080b0d,metalness:.25,roughness:.55});
   const chrome=new THREE.MeshStandardMaterial({color:0xd7dfe0,metalness:.95,roughness:.18});
   const lens=new THREE.MeshStandardMaterial({color:0xf6e9c9,emissive:0x9b7842,emissiveIntensity:1.3});
   add(new THREE.BoxGeometry(1.28,.2,.075),blackGrille,[0,.82,2.205]);
   for(const x of [-.73,.73]){
    const lamp=add(new THREE.CylinderGeometry(.18,.18,.09,24),lens,[x,.88,2.22]);lamp.rotation.x=Math.PI/2;
    add(new THREE.BoxGeometry(.08,.07,.11),chrome,[x,.66,2.19]);
    add(new THREE.BoxGeometry(.045,.12,3.05),chrome,[x*1.01,.72,-.02]);
   }
   add(new THREE.BoxGeometry(2.38,.13,.14),chrome,[0,.55,2.24]);
   add(new THREE.BoxGeometry(2.34,.13,.14),chrome,[0,.55,-2.22]);
   add(new THREE.BoxGeometry(1.25,.12,.52),dark,[0,1.15,1.2]);
   add(new THREE.BoxGeometry(1.9,.045,.12),trim,[0,.92,-.72]);
   add(new THREE.BoxGeometry(1.9,.045,.12),trim,[0,.92,.2]);
  }
  if(["skyline","wrx","muscle"].includes(styleId)){
   add(new THREE.BoxGeometry(2.12,.12,.22),dark,[0,1.52,-1.92]);
   add(new THREE.BoxGeometry(.16,.34,.18),trim,[-.76,1.36,-1.91]);
   add(new THREE.BoxGeometry(.16,.34,.18),trim,[.76,1.36,-1.91]);
   add(new THREE.BoxGeometry(2.38,.1,.24),trim,[0,1.69,-1.92]);
  }
  if(["sport","nsx","rx7"].includes(styleId)){
   add(new THREE.BoxGeometry(2.42,.1,.42),dark,[0,.4,2.13]);
   add(new THREE.BoxGeometry(.32,.16,.5),trim,[-.94,.48,2.02]);
   add(new THREE.BoxGeometry(.32,.16,.5),trim,[.94,.48,2.02]);
  }
  if(styleId==="classic"||styleId==="muscle"){
   add(new THREE.BoxGeometry(.82,.18,.62),dark,[0,1.13,1.18]);
   add(new THREE.BoxGeometry(.92,.05,.42),trim,[0,1.23,1.18]);
  }
  const stripeMat=new THREE.MeshBasicMaterial({color:accent});
  add(new THREE.BoxGeometry(.13,.035,2.65),stripeMat,[-.46,1.115,-.05]);add(new THREE.BoxGeometry(.13,.035,2.65),stripeMat,[.46,1.115,-.05]);
  const glow=new THREE.Mesh(new THREE.PlaneGeometry(2.5,4.7),new THREE.MeshBasicMaterial({color:accent,transparent:true,opacity:.22,side:THREE.DoubleSide}));glow.rotation.x=-Math.PI/2;glow.position.y=.18;g.add(glow);
  g.scale.set(profile[0],profile[2],profile[1]);
  g.userData.paintMaterial=paint;g.userData.trimMaterial=trim;g.userData.arcadeProfile=profile;return g;
 }
 const initialLocal=window.MCOLocalCar||{},paintPalette={coupe:0x31b6c7,muscle:0xb85b3c,sport:0xd94d46,classic:0xc1a35f,rx7:0x6d91c7,skyline:0x4b79a9,wrx:0x5a84ba,s2000:0xd9d9d2,nsx:0xb64b43,chevelle:0x111316},trimPalette={coupe:0x45d9e5,muscle:0xf2c16e,chevelle:0xd6d6d0,sport:0xf45d58,classic:0xf0d18b,rx7:0x80a9f0,skyline:0x77aee8,wrx:0xe5bd64,s2000:0xe7e8d9,nsx:0xf27b6d};
 const parsePaint=(color,fallback)=>typeof color==="string"&&/^#[0-9a-f]{6}$/i.test(color)?parseInt(color.slice(1),16):fallback;
 const initialPaint=parsePaint(initialLocal.color,paintPalette[initialLocal.id]||0x31b6c7),initialTrim=trimPalette[initialLocal.id]||0x45d9e5;
 let activeCarId=initialLocal.id||"coupe",car=buildStreetCar(initialPaint,initialTrim,activeCarId);scene.add(car);
 window.addEventListener("mco:car-changed",e=>{const id=e.detail?.id;if(!id||paintPalette[id]===undefined)return;if(id===activeCarId){car.userData.paintMaterial.color.setHex(parsePaint(e.detail.color,paintPalette[id]));return}flushMiles();const old=car;car=buildStreetCar(parsePaint(e.detail.color,paintPalette[id]),trimPalette[id],id);car.position.copy(old.position);car.rotation.copy(old.rotation);car.visible=old.visible;scene.remove(old);scene.add(car);activeCarId=id;const geometries=new Set(),materials=new Set();old.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.material)for(const m of [].concat(o.material))materials.add(m)});geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose())});
 const opponentCar=buildStreetCar(0xa84740,0xf2b35c);opponentCar.visible=false;scene.add(opponentCar);
 // Low-poly civilian traffic uses independent lanes and simple pooled geometry.
 const traffic=[];const trafficBodyGeo=new THREE.BoxGeometry(1.8,.65,3.6),trafficCabinGeo=new THREE.BoxGeometry(1.5,.65,1.8),trafficWheelGeo=new THREE.BoxGeometry(.28,.45,.6),trafficGlass=new THREE.MeshStandardMaterial({color:0x203d4b,roughness:.42}),trafficRubber=new THREE.MeshStandardMaterial({color:0x13171a,roughness:1});
 for(let i=0;i<12;i++){const g=new THREE.Group(),paint=new THREE.MeshStandardMaterial({color:[0xc7b57c,0x5d8294,0xb65047,0xd5d8d7,0x535c65,0x9c915a][i%6],roughness:.78});const body=new THREE.Mesh(trafficBodyGeo,paint),cabin=new THREE.Mesh(trafficCabinGeo,trafficGlass);body.position.y=.63;cabin.position.set(0,1.23,-.15);g.add(body,cabin);for(const a of [-1,1])for(const b of [-1,1]){const w=new THREE.Mesh(trafficWheelGeo,trafficRubber);w.position.set(a*.93,.32,b*1.15);g.add(w)}scene.add(g);traffic.push({g,axis:i%2===0?"z":"x",lane:(Math.floor(i/2)-3)*80+(i%4<2?4.2:-4.2),dir:i%4<2?1:-1,position:-250+(i*97)%500,speed:9+(i%4)*2})}
 const mapCtx=document.getElementById("cityMap")?.getContext("2d");
 function drawCityMap(x,z,yaw,checkpoint){if(!mapCtx)return;const c=mapCtx,w=c.canvas.width,h=c.canvas.height,px=v=>w/2+v/600*(w-12),pz=v=>h/2-v/600*(h-12);c.clearRect(0,0,w,h);c.fillStyle="#0b171fdd";c.fillRect(0,0,w,h);c.strokeStyle="#50616a";c.lineWidth=5;for(let i=-3;i<=3;i++){c.beginPath();c.moveTo(px(i*80),5);c.lineTo(px(i*80),h-5);c.moveTo(5,pz(i*80));c.lineTo(w-5,pz(i*80));c.stroke()}if(markers[checkpoint]){const m=markers[checkpoint];c.strokeStyle="#f0c477";c.lineWidth=2;c.beginPath();c.arc(px(m.x),pz(m.z),6,0,Math.PI*2);c.stroke()}c.save();c.translate(px(x),pz(z));c.rotate(yaw);c.fillStyle="#77e3ef";c.beginPath();c.moveTo(0,-7);c.lineTo(5,6);c.lineTo(-5,6);c.closePath();c.fill();c.restore();c.fillStyle="#d9e5e7";c.font="10px system-ui";c.fillText("N",w-15,13)}
 const markers=[];const markerMat=new THREE.MeshStandardMaterial({color:0xe5b85c,emissive:0x6b4212,emissiveIntensity:.8});
 const markerPositions=[[0,160],[160,160],[160,-160],[-160,-160],[-160,160]];
 for(const [x,z] of markerPositions){const ring=new THREE.Mesh(new THREE.TorusGeometry(4,.35,8,24),markerMat);ring.position.set(x,3,z);scene.add(ring);markers.push({x,z,mesh:ring,hit:false})}
 const barnMarkers=[];let barnLoading=false,barnReady=false,barnRetryAt=0;
 async function loadBarnSpawns(){
  if(Date.now()<barnRetryAt)return;
  const cloud=window.MotorCityCloud,session=cloud?.getSession();if(!session||barnLoading)return;
  barnLoading=true;
  try{
   const uid=session.user.id;
   const [spawns,found]=await Promise.all([
    cloud.api("barn_find_spawns?active=eq.true&select=id,vehicle_id,district,rarity,x,z,vehicle:vehicle_catalog(model)"),
    cloud.api("barn_find_discoveries?player_id=eq."+uid+"&select=vehicle_id")
   ]);
   const owned=new Set(found.map(v=>Number(v.vehicle_id)));
   barnMarkers.forEach(m=>scene.remove(m.mesh));barnMarkers.length=0;
   spawns.filter(s=>!owned.has(Number(s.vehicle_id))).forEach(s=>{
    const color=s.rarity==="legendary"?0xb78aff:s.rarity==="epic"?0x65c8d5:0xe5b85c;
    const mat=new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:1.5});
    const ring=new THREE.Mesh(new THREE.TorusGeometry(4,.42,10,28),mat);ring.position.set(Number(s.x),3,Number(s.z));scene.add(ring);
    barnMarkers.push({id:s.id,model:s.vehicle?.model||"abandoned vehicle",district:s.district,mesh:ring,pending:false});
   });
   barnReady=true;
  }catch(e){barnRetryAt=Date.now()+10000;status.textContent="Sign in to locate and claim persistent barn finds."}
  finally{barnLoading=false}
 }
 window.addEventListener("mco:online-ready",loadBarnSpawns);

 
 const remoteCars=new Map();let realtimeClient=null,cityChannel=null,localUserId=null,connecting=false,wasActive=false,lastBroadcast=0,lastAuthRefresh=0,realtimeRetryAt=0;
 function remoteColor(id){let h=0;for(const ch of id)h=(h*31+ch.charCodeAt(0))|0;return [0x6c9fb0,0x9a7eaf,0xb46f55,0x8eaa75,0xc7a75c][Math.abs(h)%5]}
 function getRemote(id){if(remoteCars.has(id))return remoteCars.get(id);const group=buildStreetCar(remoteColor(id),0x6ecbd8);group.visible=false;scene.add(group);const r={group,target:new THREE.Vector3(),yaw:0,lastSeen:Date.now()};remoteCars.set(id,r);return r}
 function syncPresence(state){const present=new Set();for(const [id,entries] of Object.entries(state||{})){if(id===localUserId)continue;present.add(id);const p=entries?.[0]||{};const r=getRemote(id);if(Number.isFinite(p.x)&&Number.isFinite(p.z)){r.target.set(p.x,0,p.z);r.yaw=Number(p.yaw)||0;r.group.visible=true;r.lastSeen=Date.now()}}for(const [id,r] of remoteCars){if(!present.has(id)){scene.remove(r.group);remoteCars.delete(id)}}}
 function receivePosition(p){if(!p||p.user_id===localUserId||!Number.isFinite(p.x)||!Number.isFinite(p.z))return;const r=getRemote(p.user_id);r.target.set(p.x,0,p.z);r.yaw=Number(p.yaw)||0;r.group.visible=true;r.lastSeen=Date.now()}
 async function connectMultiplayer(){if(connecting||cityChannel||Date.now()<realtimeRetryAt)return;const cloud=window.MotorCityCloud,session=cloud?.getSession();if(!session)return;connecting=true;
  try{const mod=await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.1/+esm");const cfg=window.MOTOR_CITY_CONFIG||{};realtimeClient=mod.createClient(cfg.supabaseUrl,cfg.publicKey,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});await realtimeClient.realtime.setAuth(await cloud.getAccessToken());
   const cities=await cloud.api("city_instances?status=eq.online&select=id&order=created_at.asc&limit=1");if(!cities.length)throw Error("No active city instance");if(!realtimeClient||!document.getElementById("drive3d")?.classList.contains("active")||cloud.getSession()?.user.id!==session.user.id){realtimeClient=null;return}localUserId=session.user.id;
   const channel=realtimeClient.channel("city:"+cities[0].id+":live",{config:{private:true,presence:{key:localUserId},broadcast:{ack:false,self:false}}});cityChannel=channel;
   channel.on("presence",{event:"sync"},()=>syncPresence(channel.presenceState()));
   channel.on("presence",{event:"join"},()=>syncPresence(channel.presenceState()));
   channel.on("presence",{event:"leave"},()=>syncPresence(channel.presenceState()));
   channel.on("broadcast",{event:"position"},({payload})=>receivePosition(payload));
   channel.subscribe(async state=>{if(state==="SUBSCRIBED"&&cityChannel===channel){await channel.track({username:session.user.user_metadata?.display_name||"Driver"});status.textContent="Online city connected · other drivers appear in the streets."}else if(state==="CHANNEL_ERROR"||state==="TIMED_OUT"){status.textContent="Online city connection unavailable · local driving still works.";realtimeRetryAt=Date.now()+10000;if(cityChannel===channel)cityChannel=null;realtimeClient?.removeChannel(channel).catch(()=>{})}});
  }catch(e){realtimeRetryAt=Date.now()+10000;status.textContent="Online city unavailable · "+(e.message||"local driving remains available");if(cityChannel){try{await realtimeClient?.removeChannel(cityChannel)}catch{}}cityChannel=null;realtimeClient=null;localUserId=null}
  finally{connecting=false}
 }
 async function disconnectMultiplayer(){const ch=cityChannel,client=realtimeClient;cityChannel=null;realtimeClient=null;localUserId=null;if(ch&&client){try{await client.removeChannel(ch)}catch{}}for(const r of remoteCars.values())scene.remove(r.group);remoteCars.clear()}
 window.addEventListener("mco:online-ready",()=>{barnRetryAt=0;realtimeRetryAt=0;if(document.getElementById("drive3d")?.classList.contains("active")){loadBarnSpawns();connectMultiplayer()}});
 window.addEventListener("mco:offline",disconnectMultiplayer);
 window.addEventListener("pagehide",()=>{flushMiles();disconnectMultiplayer()});

 let x=0,z=12,yaw=0,speed=0,steering=0,sessionMiles=0,cameraMode=0,contactCooldown=0,checkpoint=0,score=0,finished=false,last=0,mileageBuffer=0,mileageClock=0,raceActive=false,raceStart=0,playerFinish=null,opponentFinish=null,opponentIndex=0,raceResult=false;
 function resize(){const w=Math.max(320,mount.clientWidth),h=Math.max(280,mount.clientHeight);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()}
 new ResizeObserver(resize).observe(mount);resize();
 function reset(){x=0;z=12;yaw=0;speed=0;steering=0;checkpoint=0;score=0;finished=false;raceActive=false;raceStart=0;playerFinish=null;opponentFinish=null;opponentIndex=0;raceResult=false;opponentCar.visible=false;opponentCar.position.set(4,0,12);markers.forEach(m=>{m.hit=false;m.mesh.visible=true});document.getElementById("drive3dTime").textContent="--";document.getElementById("drive3dOpponent").textContent="Ready";status.textContent="Cruise the grid or start a 3D city sprint."}
 function startSprint(){reset();raceActive=true;raceStart=performance.now();opponentCar.visible=true;markers.forEach((m,i)=>{m.mesh.visible=i===0});status.textContent="City sprint underway · hit the checkpoints in order and beat the rival."}
 document.getElementById("drive3dReset").addEventListener("click",reset);document.getElementById("drive3dCamera")?.addEventListener("click",()=>cameraMode=(cameraMode+1)%3);document.getElementById("drive3dRace").addEventListener("click",startSprint);reset();
 document.addEventListener("keydown",e=>{if(!document.getElementById("drive3d")?.classList.contains("active"))return;if(["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Space"].includes(e.code))e.preventDefault();if(e.code==="KeyC"&&!e.repeat)cameraMode=(cameraMode+1)%3;keys.add(e.code)});
 document.addEventListener("keyup",e=>keys.delete(e.code));
 window.addEventListener("blur",()=>{keys.clear();document.querySelectorAll("[data-drive-key]").forEach(b=>b.classList.remove("held"))});
 document.querySelectorAll("[data-drive-key]").forEach(b=>{const code=b.dataset.driveKey;const release=()=>{keys.delete(code);b.classList.remove("held")};b.addEventListener("pointerdown",e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys.add(code);b.classList.add("held")});for(const evt of ["pointerup","pointercancel","lostpointercapture"])b.addEventListener(evt,release)});
 function flushMiles(){if(mileageBuffer>0)window.dispatchEvent(new CustomEvent("mco:vehicle-mileage",{detail:{miles:mileageBuffer,vehicle_id:activeCarId,mode:"free-drive"}}));mileageBuffer=0;mileageClock=0}

 function frame(now){requestAnimationFrame(frame);const dt=Math.min(.04,(now-last)/1000||.016);last=now;const active=document.getElementById("drive3d")?.classList.contains("active");
  if(active){wasActive=true;if(window.MotorCityCloud?.getSession()&&!cityChannel&&!connecting&&Date.now()>realtimeRetryAt)connectMultiplayer();
   if(!barnReady&&window.MotorCityCloud?.getSession()&&Date.now()>barnRetryAt)loadBarnSpawns();
   const forward=keys.has("KeyW")||keys.has("ArrowUp"),reverse=keys.has("KeyS")||keys.has("ArrowDown"),left=keys.has("KeyA")||keys.has("ArrowLeft"),right=keys.has("KeyD")||keys.has("ArrowRight");
   const step=window.MCOEngine.streetDriveStep(speed,steering,{forward,reverse,left,right,handbrake:keys.has("Space")},dt,window.MCOLocalCar||{});speed=step.speed;steering=step.steering;yaw+=step.turn;
   const nx=x+Math.sin(yaw)*speed*dt*.78,nz=z+Math.cos(yaw)*speed*dt*.78;
   contactCooldown=Math.max(0,contactCooldown-dt);const liveTraffic=document.getElementById("cityTraffic")?.checked!==false;for(const t of traffic){t.g.visible=liveTraffic;if(!liveTraffic)continue;t.position+=t.speed*t.dir*dt;if(t.position>295)t.position=-295;if(t.position< -295)t.position=295;const vertical=t.axis==="z";t.g.position.set(vertical?t.lane:t.position,0,vertical?t.position:t.lane);t.g.rotation.y=(vertical?0:Math.PI/2)+(t.dir<0?Math.PI:0)}
   let blocked=false;for(const o of obstacles)if(Math.abs(nx-o.x)<o.rx&&Math.abs(nz-o.z)<o.rz){blocked=true;break}
   if(!blocked&&liveTraffic&&traffic.some(t=>Math.hypot(nx-t.g.position.x,nz-t.g.position.z)<3.1)){blocked=true;if(!contactCooldown){contactCooldown=1.5;status.textContent="Traffic contact · avoid moving cars.";window.dispatchEvent(new CustomEvent("mco:vehicle-impact",{detail:{vehicle_id:activeCarId,severity:Math.min(10,Math.abs(speed)*.12)}}))}}
   if(!blocked){x=nx;z=nz;const miles=Math.abs(speed)*dt/3600;mileageBuffer+=miles;sessionMiles+=miles}else{speed*=-.16;if(!contactCooldown){contactCooldown=1;status.textContent="Building contact · ease off and steer clear.";window.dispatchEvent(new CustomEvent("mco:vehicle-impact",{detail:{vehicle_id:activeCarId,severity:Math.min(8,Math.abs(speed)*.18)}}))}}mileageClock+=dt;if(mileageClock>=2)flushMiles();
   x=Math.max(-285,Math.min(285,x));z=Math.max(-285,Math.min(285,z));
   car.position.set(x,0,z);car.rotation.y=yaw;
   for(const m of markers)m.mesh.rotation.y+=dt*.9;
   if(raceActive){
    const next=markers[checkpoint];if(next&&!next.hit&&Math.hypot(x-next.x,z-next.z)<9){next.hit=true;next.mesh.visible=false;checkpoint++;if(checkpoint<markers.length)markers[checkpoint].mesh.visible=true;else{playerFinish=(now-raceStart)/1000;status.textContent="You finished in "+playerFinish.toFixed(2)+"s · waiting for rival."}}
    if(opponentFinish===null){const target=markerPositions[opponentIndex];if(target){const dx=target[0]-opponentCar.position.x,dz=target[1]-opponentCar.position.z,dist=Math.hypot(dx,dz),step=30.5*dt;if(dist<=step+2){opponentCar.position.set(target[0],0,target[1]);opponentIndex++;if(opponentIndex>=markerPositions.length)opponentFinish=(now-raceStart)/1000}else{opponentCar.position.x+=dx/dist*step;opponentCar.position.z+=dz/dist*step;opponentCar.rotation.y=Math.atan2(dx,dz)}}}
    document.getElementById("drive3dTime").textContent=(playerFinish??((now-raceStart)/1000)).toFixed(2)+"s";document.getElementById("drive3dOpponent").textContent=opponentFinish===null?"Rival racing":opponentFinish.toFixed(2)+"s";
    if(playerFinish!==null&&opponentFinish!==null&&!raceResult){raceResult=true;const won=playerFinish<opponentFinish;status.textContent=won?"CITY SPRINT WON · "+playerFinish.toFixed(2)+"s vs "+opponentFinish.toFixed(2)+"s.":"CITY SPRINT LOST · "+playerFinish.toFixed(2)+"s vs "+opponentFinish.toFixed(2)+"s.";window.dispatchEvent(new CustomEvent("mco:race-reward",{detail:{type:"city_sprint",cash:won?2000:250,rep:won?5:1,won,elapsed_seconds:playerFinish,vehicle_id:activeCarId}}))}
   }else{for(const m of markers){if(!m.hit&&Math.hypot(x-m.x,z-m.z)<8){m.hit=true;m.mesh.visible=false;checkpoint++;score+=100;if(checkpoint===markers.length&&!finished){finished=true;status.textContent="City route complete · $1,000 and 4 reputation earned.";window.dispatchEvent(new CustomEvent("mco:race-reward",{detail:{type:"city",cash:1000,rep:4}}))}else status.textContent="Checkpoint "+checkpoint+" / "+markers.length+" · keep cruising."}}}
   const cameraDistance=[10,17,3.1][cameraMode],cameraHeight=[6,10,2.3][cameraMode];const behind=new THREE.Vector3(Math.sin(yaw)*-cameraDistance,cameraHeight,Math.cos(yaw)*-cameraDistance);const desired=new THREE.Vector3(x,0,z).add(behind);camera.position.lerp(desired,1-Math.exp(-dt*6));camera.lookAt(x+Math.sin(yaw)*(cameraMode===2?8:3),1,z+Math.cos(yaw)*(cameraMode===2?8:3));
   document.getElementById("drive3dCheckpoint").textContent=checkpoint+" / "+markers.length;document.getElementById("drive3dGear").textContent=speed<-.5?"R":speed<.5?"N":String(Math.min(5,1+Math.floor(speed/19)));document.getElementById("drive3dMiles").textContent=sessionMiles.toFixed(2)+" mi";
   for(const b of barnMarkers){b.mesh.rotation.y+=dt*1.1;if(!b.pending&&(!b.retryAt||performance.now()>b.retryAt)&&Math.hypot(x-b.mesh.position.x,z-b.mesh.position.z)<9){const cloud=window.MotorCityCloud;if(!cloud?.getSession()){if(!b.spotted){status.textContent="Barn find spotted in "+b.district+" — sign in to claim it.";b.spotted=true}}else{b.pending=true;status.textContent="Found "+b.model+" in "+b.district+" · claiming vehicle...";cloud.api("rpc/discover_barn_find","POST",{p_spawn_id:b.id}).then(()=>{b.mesh.visible=false;status.textContent=b.model+" discovered! It is now in your online garage.";window.dispatchEvent(new CustomEvent("mco:online-refresh"))}).catch(e=>{b.pending=false;b.retryAt=performance.now()+5000;status.textContent=e.message||"Barn find claim failed."})}}}if(cityChannel&&now-lastBroadcast>1000){lastBroadcast=now;cityChannel.send({type:"broadcast",event:"position",payload:{user_id:localUserId,x,z,yaw,speed}}).catch(()=>{})}if(realtimeClient&&now-lastAuthRefresh>300000){lastAuthRefresh=now;window.MotorCityCloud?.getAccessToken().then(t=>realtimeClient?.realtime.setAuth(t)).catch(()=>{})}for(const r of remoteCars.values()){r.group.position.lerp(r.target,.22);r.group.rotation.y+=(r.yaw-r.group.rotation.y)*.22}speedLabel.textContent=Math.round(Math.abs(speed))+" MPH";
   drawCityMap(x,z,yaw,checkpoint);renderer.render(scene,camera);
  }else if(wasActive){wasActive=false;flushMiles();keys.clear();disconnectMultiplayer();if(raceActive)reset()}
 }
 camera.position.set(0,8,-12);camera.lookAt(0,0,0);requestAnimationFrame(frame);
}

