const test=require("node:test");
const assert=require("node:assert/strict");
const vm=require("node:vm");
const {readFile}=require("node:fs/promises");

test("all browser scripts parse without syntax errors",async()=>{
 const files=["../cloud.js","../cloud-config.js","../game-engine.js","../modes.js"];
 for(const file of files){const source=await readFile(new URL(file,import.meta.url),"utf8");assert.doesNotThrow(()=>new vm.Script(source,{filename:file}),file)}
 const html=await readFile(new URL("../index.html",import.meta.url),"utf8");
 const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
 assert.ok(scripts.length>0,"main game script exists");
 for(const [i,match] of scripts.entries())assert.doesNotThrow(()=>new vm.Script(match[1],{filename:"index-inline-"+i}),"inline game script");
});
