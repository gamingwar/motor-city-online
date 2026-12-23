(function(root,factory){
 const model=factory(); if(typeof module==='object'&&module.exports) module.exports=model; else root.ShiftCity=model;
})(typeof globalThis!=='undefined'?globalThis:this,()=>{
 const groups=[
 {id:'garage',name:'Garage',district:'INDUSTRIAL WEST',island:'harbor',x:275,y:515,color:0xe5b65a,description:'Your cars, their condition and history.',options:[
 ['My cars','garage','overview'],['Dyno & tuning','garage','tune'],['Service & repairs','garage','service'],['Vehicle history','garage','history']]},
 {id:'shops',name:'Shops',district:'COMMERCE DISTRICT',island:'harbor',x:520,y:260,color:0x68c9ae,description:'Everything you can buy for your ride.',options:[
 ['Parts shop','garage','parts'],['Tire shop','tireshop'],['Car dealership','dealership'],['Local marketplace','market'],['Player marketplace','home',null,'market']]},
 {id:'racing',name:'Racing',district:'EASTSIDE MOTORPLEX',island:'speedway',x:595,y:465,color:0xf48c58,description:'Choose your next event.',options:[
 ['Drag strip','drag'],['Circuit racing','circuit'],['Demolition derby','derby'],['Online racing','home',null,'race'],['Weekly league','home',null,'league'],['Pink slips','home',null,'pink']]},
 {id:'city',name:'City',district:'DOWNTOWN',island:'bay',x:390,y:405,color:0x80bde7,description:'Explore the streets and discover opportunities.',options:[
 ['Free street drive','drive3d'],['City & barn finds','city']]},
 {id:'online',name:'Online',district:'MOTOR CLUB HQ',island:'bay',x:570,y:253,color:0xc7a5ed,description:'Your online career and community.',options:[
 ['Driver account','home',null,'overview'],['Career statistics','home',null,'record'],['Online garage','home',null,'garage'],['Crews','crew'],['Online crews','home',null,'crew'],['Businesses','home',null,'business'],['Shared world','home',null,'world']]}
 ];
 const islands=[
 {id:'harbor',name:'Iron Harbor',subtitle:'GARAGES · INDUSTRIAL WATERFRONT',hub:'garage',land:[[118,320],[140,237],[260,200],[300,125],[450,147],[480,193],[612,145],[748,172],[822,240],[790,333],[867,390],[825,475],[740,505],[660,580],[590,655],[451,682],[325,665],[212,595],[120,500],[86,420]],
 nodes:{hw:[135,420],hn:[335,205],hm:[450,420],hs:[430,622],hp:[690,232],he:[773,404],hl:[985,390],garage:[275,515],shops:[520,260]},
 roads:[['hw','hn',[[168,340],[240,249]]],['hn','shops',[[415,235]]],['shops','hp',[[622,215]]],['hp','he',[[752,292],[744,340]]],['he','hl',[[850,390]]],['he','hm',[[645,450],[560,435]]],['hm','shops',[[480,340]]],['hm','garage',[[358,460]]],['garage','hw',[[190,493]]],['garage','hs',[[342,590]]],['hs','he',[[557,598],[665,515]]],['hn','hm',[[330,325]]],['hm','hs',[[470,537]]]],
 parks:[[365,300,52,29],[595,545,46,33]],labels:[[184,360,'OLD DOCKS'],[595,316,'IRONWORKS'],[442,580,'FOUNDRY POINT']],style:'industrial'},
 {id:'bay',name:'Cobalt Bay',subtitle:'DOWNTOWN · MOTOR CLUB',hub:'city',land:[[108,315],[168,240],[253,191],[335,131],[465,151],[575,122],[701,167],[760,250],[725,320],[845,369],[875,459],[760,590],[650,667],[540,642],[445,679],[295,637],[235,568],[207,485],[103,438]],
 nodes:{bl:[30,390],bw:[174,379],bn:[337,225],be:[710,350],bs:[490,604],bt:[752,497],br:[985,485],city:[390,405],online:[570,253]},
 roads:[['bl','bw',[[115,390]]],['bw','bn',[[211,290],[266,252]]],['bn','online',[[435,210]]],['online','be',[[676,270]]],['be','bt',[[779,392]]],['bt','br',[[855,485]]],['bt','bs',[[650,584],[560,610]]],['bs','city',[[427,510]]],['city','bw',[[286,420]]],['city','bn',[[360,315]]],['city','online',[[450,330]]],['city','be',[[550,419],[636,390]]],['bs','bw',[[323,580],[245,480]]],['online','bt',[[600,337],[680,460]]]],
 parks:[[510,510,63,44],[285,315,31,42],[650,548,38,27]],labels:[[272,490,'WEST QUAY'],[455,178,'NORTH POINT'],[640,440,'CLUB DISTRICT']],style:'urban'},
 {id:'speedway',name:'Redline Isle',subtitle:'MOTORPLEX · COASTAL ROADS',hub:'racing',land:[[117,355],[150,230],[265,165],[385,180],[475,117],[600,175],[700,165],[820,230],[896,340],[870,440],[785,480],[825,570],[720,666],[565,665],[450,616],[310,680],[200,603],[136,534]],
 nodes:{sl:[30,485],sw:[166,475],sn:[235,263],st:[454,202],se:[760,302],ss:[755,555],sb:[310,591],racing:[595,465]},
 roads:[['sl','sw',[[108,485]]],['sw','sn',[[174,385],[190,329]]],['sn','st',[[344,226]]],['st','se',[[644,209],[720,241]]],['se','ss',[[812,390],[780,454]]],['ss','racing',[[696,525]]],['racing','sb',[[470,530],[380,564]]],['sb','sw',[[242,557],[190,521]]],['sn','racing',[[310,350],[430,405]]],['st','racing',[[515,312],[570,370]]],['sb','ss',[[470,605],[622,614]]]],
 parks:[[276,428,72,56],[635,275,50,45],[365,255,46,27]],labels:[[174,540,'SOUTH BLUFF'],[742,370,'COAST ROAD'],[375,650,'REDLINE BEACH']],style:'rural'}
 ];
 const byId=Object.fromEntries(islands.map(i=>[i.id,i]));
 const coord=(island,id)=>{const [x,y]=byId[island].nodes[id];return {x,y}};
 function rounded(points){const out=[points[0]];for(let i=1;i<points.length-1;i++){const a=points[i-1],b=points[i],c=points[i+1],k=.24,u={x:b.x+(a.x-b.x)*k,y:b.y+(a.y-b.y)*k},v={x:b.x+(c.x-b.x)*k,y:b.y+(c.y-b.y)*k};out.push(u);for(let t=.2;t<1;t+=.2){const q=1-t;out.push({x:q*q*u.x+2*q*t*b.x+t*t*v.x,y:q*q*u.y+2*q*t*b.y+t*t*v.y})}out.push(v)}out.push(points.at(-1));return out}
 const distance=p=>p.slice(1).reduce((n,q,i)=>n+Math.hypot(q.x-p[i].x,q.y-p[i].y),0);
 const edges=[];for(const island of islands){island.paths=island.roads.map(([a,b,via])=>{const points=rounded([coord(island.id,a),...(via||[]).map(([x,y])=>({x,y})),coord(island.id,b)]);edges.push({a,b,island:island.id,points,cost:distance(points)});return {a,b,points,bridge:a.endsWith('l')||b.endsWith('l')||a==='br'||b==='br'}})}
 edges.push({a:'hl',b:'bl',cross:true,cost:100},{a:'br',b:'sl',cross:true,cost:100});
 function route(from,to){
  const costs={[from.id]:0},prev={},seen=new Set();while(true){const cur=Object.keys(costs).filter(k=>!seen.has(k)).sort((a,b)=>costs[a]-costs[b])[0];if(!cur)throw Error('Unreachable city destination');if(cur===to.id)break;seen.add(cur);for(const e of edges){const next=e.a===cur?e.b:e.b===cur?e.a:null;if(!next)continue;const cost=costs[cur]+e.cost;if(cost<(costs[next]??Infinity)){costs[next]=cost;prev[next]={edge:e,from:cur}}}}const steps=[];for(let n=to.id;n!==from.id;){const {edge,from:p}=prev[n];steps.unshift({edge,reverse:edge.b===p});n=p}const result=[];let current=null;for(const {edge:e,reverse} of steps){if(e.cross){current=null;continue}const points=reverse?[...e.points].reverse():e.points;if(!current||current.island!==e.island){current={island:e.island,points:[...points]};result.push(current)}else current.points.push(...points.slice(1))}return result;
 }
 return {islands,groups,route,distance};
});
