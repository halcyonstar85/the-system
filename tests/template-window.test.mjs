import test from "node:test";
import assert from "node:assert/strict";
import {wrapTemplatePlacement} from "../scripts/template-window.mjs";
const cls="ts-placement-minimized";
function root(...classes){const set=new Set(classes);return {isConnected:true,classList:{contains:c=>set.has(c),add:c=>set.add(c),remove:c=>set.delete(c)}};}
test("shared base handles templates and tokens, preserving user collapse and lock",async()=>{
 const a=root("ccs-locked"),b=root("collapsed");let complete;
 class Base{place(){return new Promise(resolve=>complete=resolve);}}
 class Template extends Base{} class Token extends Base{}
 assert.equal(wrapTemplatePlacement(Base.prototype,()=>[a,b,a]),true);
 assert.equal(wrapTemplatePlacement(Template.prototype,()=>[]),false);
 for(const Type of [Template,Token]){
  const pending=new Type().place();assert.equal(a.classList.contains(cls),true);assert.equal(b.classList.contains(cls),false);
  complete("placed");assert.equal(await pending,"placed");assert.equal(a.classList.contains(cls),false);
  assert.equal(a.classList.contains("ccs-locked"),true);assert.equal(b.classList.contains("collapsed"),true);
 }
});
test("overlapping placement and cancellation restore only when all placements finish",async()=>{
 const a=root();const jobs=[];class Base{place(){return new Promise((resolve,reject)=>jobs.push({resolve,reject}));}}
 wrapTemplatePlacement(Base.prototype,()=>[a]);
 const first=new Base().place(),second=new Base().place();jobs[0].resolve(null);await first;
 assert.equal(a.classList.contains(cls),true);jobs[1].reject(Error("cancelled"));await assert.rejects(second,/cancelled/);
 assert.equal(a.classList.contains(cls),false);
});
