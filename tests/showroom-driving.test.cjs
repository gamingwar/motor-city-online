const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const engine=require("../game-engine.js");
test("all ten showroom cars have three locally served WebP views, including online model names",()=>{
  let click;global.window={};global.document={addEventListener:(_,f)=>click=f};
  delete require.cache[require.resolve("../art.js")];require("../art.js");const art=window.MCOArt;
  const names={coupe:"Supra Turbo Mk IV",muscle:"Challenger R/T 440",sport:"Civic Type R FK8",classic:"Mustang Fastback",rx7:"RX-7 FD",skyline:"Skyline GT-R R34",wrx:"Impreza WRX STI",s2000:"S2000 AP2",nsx:"NSX NA1",chevelle:"Chevelle SS 454"};
  for(const [id,name] of Object.entries(names)){const html=art.gallery({id,name});assert(html.includes("FRONT ¾ VIEW"));const alt="catalog-"+id;art.gallery({id:alt,name});for(let v=0;v<3;v++){const local=art.vehicle(id,v),online=art.vehicle(alt,v);const file=local.match(/assets\/[^)]+\.webp/)[0];assert(online.includes(file));assert(fs.existsSync(path.join(__dirname,"..",file)));assert(local.includes(["FRONT ¾ VIEW","SIDE PROFILE","REAR ¾ VIEW"][v]))}}
  const total=fs.readdirSync(path.join(__dirname,"../assets")).filter(f=>/^(showroom-\d+|chevelle-showroom)\.webp$/.test(f)).reduce((n,f)=>n+fs.statSync(path.join(__dirname,"../assets",f)).size,0);assert(total<450000,"roster artwork should stay within 450 KB");
});
test("street driving has controlled acceleration, reverse, coast, handbrake and no stationary turning",()=>{
  const v={hp:450,weight:3850};let d={speed:0,steering:0};
  for(let i=0;i<200;i++)d=engine.streetDriveStep(d.speed,d.steering,{forward:true},.025,v);
  assert(d.speed>55);let b=engine.streetDriveStep(d.speed,0,{handbrake:true},.04,v),c=engine.streetDriveStep(d.speed,0,{},.04,v);assert(b.speed<c.speed);
  for(let i=0;i<1000;i++)d=engine.streetDriveStep(d.speed,d.steering,{},.025,v);assert.equal(d.speed,0);assert(engine.streetDriveStep(0,0,{reverse:true},.04,v).speed<0);assert.equal(engine.streetDriveStep(0,0,{right:true},.04,v).turn,0);
});
