const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {roads,groups,route}=require('../city-model.js');
test('all city destinations sit at street intersections and every route is axis aligned',()=>{
 for(const from of groups)for(const to of groups){
  assert(roads.x.includes(from.x)&&roads.y.includes(from.y));
  const path=route(from,to);assert.deepEqual(path[0],{x:from.x,y:from.y});assert.deepEqual(path.at(-1),{x:to.x,y:to.y});
  for(let i=1;i<path.length;i++){assert(path[i].x===path[i-1].x||path[i].y===path[i-1].y);assert(roads.x.includes(path[i].x)&&roads.y.includes(path[i].y));}
 }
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
