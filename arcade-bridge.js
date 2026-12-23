(()=> {
 if(new URLSearchParams(location.search).get('arcade')!=='1'||parent===window)return;
 const origin=location.origin, screens=new Set(['home','garage','tireshop','dealership','market','drag','circuit','derby','drive3d','city','crew']), garageTabs=new Set(['overview','parts','tune','service','history']), onlineTabs=new Set(['overview','record','garage','race','league','pink','market','crew','business','world']);
 const send=data=>parent.postMessage({source:'shift-legacy',...data},origin);
 function state(){send({action:'state',cash:document.getElementById('cash')?.textContent,rep:document.getElementById('rep')?.textContent,wins:document.getElementById('wins')?.textContent,car:document.getElementById('homeActiveCar')?.textContent});}
 function showScreen(screen){document.querySelector('nav [data-tab="'+screen+'"]')?.click();}
 function hide(){window.MotorCityCloud?.close?.();showScreen('home');}
 function open(d){if(!screens.has(d.screen))return;hide();showScreen(d.screen);if(garageTabs.has(d.garageTab)&&d.screen==='garage')document.querySelector('[data-garage-tab="'+d.garageTab+'"]')?.click();if(onlineTabs.has(d.online))window.MotorCityCloud?.openSection?.(d.online);window.scrollTo(0,0);state();}
 window.addEventListener('message',e=>{if(e.source!==parent||e.origin!==origin||e.data?.source!=='shift-city')return;const d=e.data;if(d.action==='open')open(d);if(d.action==='hide')hide();if(d.action==='ping')state();});
 window.addEventListener('mco:car-changed',state);
 let pending=false;new MutationObserver(()=>{if(!pending){pending=true;requestAnimationFrame(()=>{pending=false;state();});}}).observe(document.querySelector('header .stats'),{subtree:true,characterData:true,childList:true});
 window.addEventListener('load',()=>{send({action:'ready'});state();});state();
})();
