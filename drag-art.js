(function(root){
"use strict";
const profiles={
 coupe:[16,37,45,34,68,16,109,17,132,30,158,33,173,44],
 muscle:[13,38,54,32,73,12,113,14,130,32,165,34,175,43],
 chevelle:[10,35,58,30,81,12,119,13,139,29,169,31,177,42],
 sport:[15,35,50,30,68,9,112,10,137,28,158,32,173,43],
 classic:[12,39,52,31,73,11,113,16,137,30,166,35,175,43],
 rx7:[16,38,47,32,72,14,113,16,132,30,163,36,174,45],
 skyline:[14,35,52,29,70,11,115,12,136,29,161,32,175,43],
 wrx:[14,35,56,28,69,8,112,9,138,29,163,30,175,43],
 s2000:[13,35,53,30,75,25,108,25,135,31,161,34,175,43],
 nsx:[14,34,53,27,77,13,116,15,142,32,164,34,175,44]
};
const validColor=c=>/^#[\da-f]{6}$/i.test(c||"")?c:"#5a9daf";
function shape(ctx,points,fill,stroke){ctx.beginPath();ctx.moveTo(points[0],points[1]);for(let i=2;i<points.length;i+=2)ctx.lineTo(points[i],points[i+1]);ctx.closePath();ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1.4;ctx.stroke()}}
function draw(canvas,id,color,rotation=0){if(!canvas)return;const ctx=canvas.getContext("2d");if(!ctx)return;ctx.clearRect(0,0,180,72);const p=profiles[id]||profiles.coupe;const paint=validColor(color),shade=ctx.createLinearGradient(0,14,0,57);shade.addColorStop(0,"#b4c4cd");shade.addColorStop(.14,paint);shade.addColorStop(.62,paint);shade.addColorStop(1,"#172025");
 ctx.fillStyle="#0006";ctx.beginPath();ctx.ellipse(90,61,81,7,0,0,Math.PI*2);ctx.fill();
 shape(ctx,[...p,176,52,166,57,14,57,7,48],shade,"#091418");
 const roof=[p[4],p[5]+3,p[6]-5,p[7]+3,p[8]-2,p[9]-1,p[2]+9,p[3]-1];if(id!=="s2000"){shape(ctx,roof,"#507280","#bad1d8");shape(ctx,[p[4]+3,p[5]+5,p[4]+9,p[5]+5,p[4]+15,p[3]-2,p[4]+11,p[3]-1],"#223741");}
 else{shape(ctx,[73,25,78,15,84,15,89,26],"#7495a4","#c2d2db");ctx.fillStyle="#151c20";ctx.fillRect(88,22,17,6)}
 ctx.strokeStyle="#ffffff68";ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(16,38);ctx.lineTo(163,38);ctx.stroke();ctx.strokeStyle="#0d1b22";ctx.beginPath();ctx.moveTo(112,34);ctx.lineTo(112,52);ctx.stroke();
 ctx.fillStyle="#e7e5d6";ctx.fillRect(163,39,10,4);ctx.fillStyle="#e25845";ctx.fillRect(10,39,9,5);ctx.fillStyle="#a0adb0";ctx.fillRect(13,52,153,3);ctx.fillStyle="#ced7d9";ctx.fillRect(104,39,7,2);
 if(["chevelle","muscle","classic"].includes(id)){ctx.fillStyle=id==="chevelle"?"#d1d6d5":"#edbf75";ctx.fillRect(13,47,153,2);ctx.fillRect(165,48,9,4)}else if(["skyline","wrx","sport","nsx"].includes(id)){ctx.fillStyle="#152329";ctx.fillRect(17,27,28,3);ctx.fillRect(24,30,4,7)}
 for(const x of [43,143]){ctx.fillStyle="#090f13";ctx.beginPath();ctx.arc(x,53,13,0,Math.PI*2);ctx.fill();ctx.strokeStyle="#71858c";ctx.lineWidth=1;ctx.stroke();ctx.fillStyle="#8f9da1";ctx.beginPath();ctx.arc(x,53,8,0,Math.PI*2);ctx.fill();ctx.strokeStyle="#29363f";ctx.lineWidth=2;for(let k=0;k<5;k++){const a=k*Math.PI*2/5+rotation;ctx.beginPath();ctx.moveTo(x+Math.cos(a)*2,53+Math.sin(a)*2);ctx.lineTo(x+Math.cos(a)*7,53+Math.sin(a)*7);ctx.stroke()}ctx.fillStyle="#d1d9d9";ctx.beginPath();ctx.arc(x,53,2,0,Math.PI*2);ctx.fill()}
}
const api={draw,profiles,validColor};if(typeof module!=="undefined"&&module.exports)module.exports=api;root.SHIFTDragArt=api;
})(typeof window!=="undefined"?window:globalThis);
