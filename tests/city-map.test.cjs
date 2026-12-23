const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {islands,groups,route,distance}=require('../city-model.js');
test('all destinations are connected by actual island road paths',()=>{
 assert.equal(islands.length,3);
 for(const from of groups)for(const to of groups){
  const island=islands.find(i=>i.id===from.island);assert.deepEqual(island.nodes[from.id],[from.x,from.y]);
  const journey=route(from,to);if(from===to){assert.deepEqual(journey,[]);continue}
  assert.equal(journey[0].island,from.island);assert.equal(journey.at(-1).island,to.island);
  assert.deepEqual(journey[0].points[0],{x:from.x,y:from.y});assert.deepEqual(journey.at(-1).points.at(-1),{x:to.x,y:to.y});
  for(const leg of journey){assert(distance(leg.points)>0);const valid=new Set(islands.find(i=>i.id===leg.island).paths.flatMap(p=>p.points.map(q=>q.x+','+q.y)));assert(leg.points.every(p=>valid.has(p.x+','+p.y)))}
 }
});
test('travel crosses the harbor, bay, and speedway in both directions',()=>{
 const [a,b]=[groups[0],groups[2]];assert.deepEqual(route(a,b).map(l=>l.island),['harbor','bay','speedway']);assert.deepEqual(route(b,a).map(l=>l.island),['speedway','bay','harbor']);
});
test('shops and racing consolidate their existing modes, with five city destinations',()=>{
 assert.deepEqual(groups.map(g=>g.id),['garage','shops','racing','city','online']);
 assert(groups.find(g=>g.id==='shops').options.some(o=>o[1]==='tireshop'));
 assert(groups.find(g=>g.id==='shops').options.some(o=>o[2]==='parts'));
 const races=groups.find(g=>g.id==='racing').options;for(const mode of ['drag','circuit','derby'])assert(races.some(o=>o[1]===mode));
 for(const mode of ['race','league','pink'])assert(races.some(o=>o[3]===mode));
});
test('embedded city keeps a same-origin navigation bridge with existing save code',()=>{
 const html=fs.readFileSync('index.html','utf8'),bridge=fs.readFileSync('arcade-bridge.js','utf8'),arcade=fs.readFileSync('arcade.html','utf8');
 assert.match(arcade,/src="index.html\?arcade=1"/);assert.match(html,/arcade-bridge\.js/);assert.match(bridge,/e.origin!==origin/);assert.match(bridge,/e.source!==parent/);assert.match(html,/mco-save/);
});
