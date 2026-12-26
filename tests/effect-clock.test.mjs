import assert from "node:assert/strict";
import {anchor,step,seconds,displayTime,lightPatch} from "../scripts/effect-clock.mjs";
const hooks={};
globalThis.Hooks={on:(k,f)=>(hooks[k]??=[]).push(f)};
const {dungeonTick,effectRows,torchPatch,isTorch}=await import("../scripts/timed-effects.mjs");
const fire=(e,...args)=>Promise.all(hooks[e].map(f=>f(...args)));
const wait=()=>new Promise(r=>setTimeout(r,5));
for(const n of [1,4,10])for(let turn=0;turn<n;turn++){
 const p={id:"combat",round:1,turn,order:Array.from({length:n},(_,i)=>String(i))};
 let t=anchor(60,p);
 for(let i=turn;i<=turn+n*10;i++){
  const q={...p,turn:i%n,round:1+Math.floor(i/n)};
  t=step(t,q);assert.equal(t.left,60-6*Math.floor((i-turn)/n));assert.equal(step(t,q).left,t.left);
 }
}
assert.equal(seconds({units:"minute",value:"1"}),60);
assert.equal(seconds({units:"hours",value:1}),3600);
assert.equal(displayTime(3594),"59 min 54 sec");
assert.equal(seconds({units:"inst",value:1}),0);
const order=["a","b","c"];
let t=anchor(60,{id:"C",round:1,turn:1,order});
assert.equal(step(t,{id:"C",round:11,turn:1,order:["c","a","b"]}).left,6);
assert.equal(step(t,{id:"C",round:11,turn:2,order:["c","a","b"]}).left,0);
class List extends Map{
 [Symbol.iterator](){return this.values()}
 filter(f){return [...this].filter(f)}
 find(f){return [...this].find(f)}
}
const scene={id:"s",tokens:new List(),getFlag:()=>null};
const actor={uuid:"Actor.p",documentName:"Actor",name:"PC",items:new List(),effects:new List(),isOwner:true};
const token={actor,id:"t",name:"PC",uuid:"Scene.s.Token.t",parent:scene,light:{bright:5,dim:10},getFlag(){return this.saved},async update(p){this.light={bright:p["light.bright"],dim:p["light.dim"]};this.saved=p["flags.the-system.lightSources"]}};
scene.tokens.set("t",token);
globalThis.canvas={scene};
globalThis.game={users:{activeGM:{}},user:{isActiveGM:true,targets:[]},scenes:new Map([["s",scene]]),combats:[],journal:new List()};
globalThis.ui={notifications:{warn:console.warn}};
function document(type,id,timer){
 const list=type==="Item"?actor.items:actor.effects;
 const d={documentName:type,id,uuid:"Actor.p."+type+"."+id,actor,parent:actor,timer,getFlag:(_,key)=>key==="gearSlot"?"off":d.timer,
 async setFlag(_,k,v){d.timer=v},async delete(){list.delete(id);await fire("delete"+type,d,{})},
 async update(p){d.system.quantity=p["system.quantity"];d.system.equipped=false;d.timer=null}};
 list.set(id,d);return d;
}
actor.createEmbeddedDocuments=async(type,[data])=>{let d=document(type,"cast",data.flags["the-system"].effectClock);d.name=data.name;await fire("createActiveEffect",d,{})};
const torch=document("Item","torch");torch.type="consumable";torch.name="Torch";torch.system={quantity:2,equipped:true};
assert(isTorch(torch));torch.timer=torchPatch(torch)["flags.the-system.effectClock"];
await fire("updateItem",torch,{system:{equipped:true}});await wait();assert.deepEqual(token.light,{bright:20,dim:40});
await dungeonTick(scene);assert.equal(torch.timer.left,3000);
torch.system.equipped=false;await fire("updateItem",torch,{system:{equipped:false}});await wait();
assert.deepEqual(token.light,{bright:5,dim:10});
await dungeonTick(scene);assert.equal(torch.timer.left,3000);
torch.timer=torchPatch(torch)["flags.the-system.effectClock"];torch.system.equipped=true;
await fire("updateItem",torch,{system:{equipped:true}});await wait();
assert.equal(torch.timer.left,3000);assert.equal(token.light.dim,40);
await fire("dnd5e.postUseActivity",{item:{type:"spell",name:"Light",actor,system:{identifier:"light"}}},{},{message:{}});await wait();
assert.equal(effectRows([scene]).length,2);assert.equal(token.saved.ids.length,2);
for(let i=0;i<5;i++)await dungeonTick(scene);
assert.equal(torch.system.quantity,1);assert.equal(torch.system.equipped,false);assert.equal(token.light.dim,40);
await dungeonTick(scene);assert.equal(actor.effects.size,0);assert.deepEqual(token.light,{bright:5,dim:10});
const c={id:"C",started:true,round:1,turn:1,scene,turns:order.map(id=>({id})),combatants:[{actor}]};
game.combats=[c];
await fire("dnd5e.postUseActivity",{item:{name:"Buff",type:"spell",actor,system:{duration:{units:"minute",value:1}}}},{},{message:{}});
c.round=11;c.turn=0;await fire("updateCombat",c,{round:11,turn:0});await wait();
assert.equal(actor.effects.get("cast").timer.left,6);
c.turn=1;await fire("updateCombat",c,{turn:1});await wait();assert.equal(actor.effects.size,0);
let ae=document("ActiveEffect","buff");ae.duration={units:"hours",value:1};ae.updateSource=p=>ae.timer=p["flags.the-system.effectClock"];
await fire("preCreateActiveEffect",ae);c.round=12;await fire("updateCombat",c,{round:12});await wait();
assert.equal(ae.timer.left,3594);game.combats=[];await dungeonTick(scene);assert.equal(ae.timer.left,2994);
assert.equal(lightPatch({bright:30,dim:60},null,["a"])["light.bright"],30);
const single=document("Item","last");single.name="Torch";single.type="consumable";single.system={quantity:1,equipped:true};
single.timer=torchPatch(single)["flags.the-system.effectClock"];
await fire("updateItem",single,{system:{equipped:true}});await wait();
for(let i=0;i<6;i++)await dungeonTick(scene);
assert(!actor.items.has("last"));assert.deepEqual(token.light,{bright:5,dim:10});
console.log("Clock, initiative, equipment, light overlap, spell, native effect and transition assertions passed.");
