(function(root,factory){
 const model=factory(); if(typeof module==='object'&&module.exports) module.exports=model; else root.ShiftCity=model;
})(typeof globalThis!=='undefined'?globalThis:this,()=>{
 const roads={x:[90,270,450,630,810,950],y:[165,305,455,605,715]};
 const groups=[
 {id:'garage',name:'Garage',district:'INDUSTRIAL WEST',x:270,y:605,color:0xe5b65a,description:'Your cars, their condition and history.',options:[
 ['My cars','garage','overview'],['Dyno & tuning','garage','tune'],['Service & repairs','garage','service'],['Vehicle history','garage','history']]},
 {id:'shops',name:'Shops',district:'COMMERCE DISTRICT',x:270,y:305,color:0x68c9ae,description:'Everything you can buy for your ride.',options:[
 ['Parts shop','garage','parts'],['Tire shop','tireshop'],['Car dealership','dealership'],['Local marketplace','market'],['Player marketplace','home',null,'market']]},
 {id:'racing',name:'Racing',district:'EASTSIDE MOTORPLEX',x:810,y:165,color:0xf48c58,description:'Choose your next event.',options:[
 ['Drag strip','drag'],['Circuit racing','circuit'],['Demolition derby','derby'],['Online racing','home',null,'race'],['Weekly league','home',null,'league'],['Pink slips','home',null,'pink']]},
 {id:'city',name:'City',district:'DOWNTOWN',x:630,y:455,color:0x80bde7,description:'Explore the streets and discover opportunities.',options:[
 ['Free street drive','drive3d'],['City & barn finds','city']]},
 {id:'online',name:'Online',district:'MOTOR CLUB HQ',x:630,y:305,color:0xc7a5ed,description:'Your online career and community.',options:[
 ['Driver account','home',null,'overview'],['Career statistics','home',null,'record'],['Online garage','home',null,'garage'],['Crews','crew'],['Online crews','home',null,'crew'],['Businesses','home',null,'business'],['Shared world','home',null,'world']]}
 ];
 function route(from,to){let path=[{x:from.x,y:from.y}];if(from.x!==to.x)path.push({x:to.x,y:from.y});if(from.y!==to.y)path.push({x:to.x,y:to.y});return path}
 return {roads,groups,route};
});
