import test from "node:test";
import assert from "node:assert/strict";
import {fallDice,strike,release,readSettings,cutRope} from "../scripts/trap-effects.mjs";
globalThis.foundry={utils:{randomID:()=>"capture"}};
globalThis.ChatMessage={getSpeaker:()=>({})};
const formulas=[];
globalThis.Roll=class{
 static validate=()=>true;
 constructor(f){formulas.push(f);}
 async evaluate(){this.total=7;return this;}
 async toMessage(){}
};
function fixture(...results){
 const saves=[],damage=[],statuses=[],effects=[];
 const actor={effects,rollSavingThrow:async({ability})=>{saves.push(ability);return [{total:results.shift()}];},
 getRollData:()=>({}),applyDamage:async ([d])=>damage.push(d.type),toggleStatusEffect:async k=>statuses.push(k),
 createEmbeddedDocuments:async(_,data)=>effects.push(...data)};
 const t={actor,id:"target",elevation:35,async update(delta){Object.assign(this,delta);return this;}};
 const w={payload:"snare",save:"str",saveDC:15,height:28,condition:"none"};
 return {w,t,s:{tokens:{get:()=>t}},saves,damage,statuses,effects};
}
test("old wire alerts without a save or damage",async()=>{
 const {t,saves,damage}=fixture();
 await strike({},t);
 assert.deepEqual(saves,[]);assert.deepEqual(damage,[]);
});
test("successful alternate save avoids capture and damage",async()=>{
 const {w,t,saves,damage}=fixture(15);
 await strike({...w,damage:"2d6"},t);
 assert.deepEqual(saves,["str"]);assert.equal(t.elevation,35);assert.deepEqual(damage,[]);
});
test("real elevation lifts from raised terrain and safe rescue restores it",async()=>{
 const {w,t,s,damage}=fixture(14);
 await strike(w,t);assert.equal(w.state,"hanging");assert.equal(t.elevation,63);
 await release(w,s,true);assert.equal(t.elevation,35);assert.deepEqual(damage,[]);
});
test("failed rescue uses actual drop and does not reroll save",async()=>{
 const {w,t,s,damage,saves,statuses}=fixture(10);
 await strike(w,t);await release(w,s,false);
 assert.equal(t.elevation,35);assert.equal(formulas.at(-1),"2d6");
 assert.deepEqual(damage,["bludgeoning"]);assert.deepEqual(statuses,["prone"]);assert.deepEqual(saves,["str"]);
 assert.equal(fallDice(9),0);assert.equal(fallDice(10),1);assert.equal(fallDice(340),20);
});
test("secondary Constitution save and typed damage are independent",async()=>{
 for(const total of [11,12]){
  const {w,t,saves,damage,statuses}=fixture(4,total);
  await strike({...w,payload:"spikes",damage:"2d6",damageType:"piercing",condition:"poisoned",resist:"con",effectDC:12,extra:"1d6"},t);
  assert.deepEqual(saves,["str","con"]);
  assert.deepEqual(damage,total<12?["piercing","poison"]:["piercing"]);
  assert.deepEqual(statuses,total<12?["poisoned"]:[]);
 }
});
test("bleeding marker does not stack and separate trigger sound round trips",async()=>{
 const {t,w,effects}=fixture(1,1);
 const settings=readSettings(new Map(Object.entries({...w,payload:"logs",condition:"bleeding",resist:"none",triggerSound:"logs.ogg"})));
 await strike(settings,t);await strike(settings,t);
 assert.equal(effects.length,1);assert.equal(settings.triggerSound,"logs.ogg");
});

test("self-cut checks Dexterity at range and halves one odd roll only on success",async()=>{
 for(const total of [13,14]){
  const {t,w,s,statuses}=fixture(1);
  await strike(w,t);w.cutDC=14;
  t.actor.rollAbilityCheck=async config=>{assert.deepEqual(config,{ability:"dex",advantage:false});return [{total}];};
  const values=[];t.actor.applyDamage=async ([d])=>values.push(d.value);
  await cutRope(w,s,t,true);
  assert.deepEqual(values,[total===14?3:7]);
  assert.deepEqual(statuses,total===14?[]:["prone"]);
  assert.equal(t.elevation,35);
 }
});
test("custom lowering ability and DC resolve full fall on failure",async()=>{
 const {t,w,s,damage}=fixture(1);
 await strike(w,t);w.lowerAbility="wis";w.lowerDC=18;
 await cutRope(w,s,{id:"other",actor:{rollAbilityCheck:async config=>{
  assert.deepEqual(config,{ability:"wis",advantage:false});return [{total:17}];
 }}},false);
 assert.deepEqual(damage,["bludgeoning"]);assert.equal(w.state,"disarmed");
});
test("the wire flashes intact before the halves recoil and leave a gap",async()=>{
 const {snappedLine}=await import("../scripts/trap-visuals.mjs");
 const frame=ms=>snappedLine({x:0,y:0},{x:100,y:0},ms);
 assert.match(frame(0),/ 50 0"/);
 assert.match(frame(490),/ffc062/);
 assert.match(frame(900),/ 31 /);
 assert.match(frame(379),/M0 -14L14/);
 assert.doesNotMatch(frame(380),/M0 -14L14/);
 assert.match(frame(1160),/^<g opacity="0.5"/);
 assert.equal(frame(1460),"");
 assert.equal(frame(Infinity),"");
});
test("animation frames converge, launch and lift, restoring the token at cleanup",async()=>{
 const {animateTrap,clearTrapAnimations,warning}=await import("../scripts/trap-visuals.mjs");
 const frames=[],mounted=[];
 function node(){
  return {children:[],style:{},setAttribute(k,v){this[k]=v;},append(child){this.children.push(child);},
   set innerHTML(html){this.children=Array.from({length:html.includes("M0 -80")?2:1},node);},remove(){this.removed=true;}};
 }
 globalThis.document={createElementNS:node,body:{append:el=>mounted.push(el)}};
 globalThis.requestAnimationFrame=fn=>frames.push(fn);
 globalThis.game={user:{isGM:true}};
 const t={object:{center:{x:100,y:100},mesh:{position:{y:100}}}};
 const s={grid:{size:100},tokens:{get:()=>t}};
 globalThis.canvas={scene:s,app:{canvas:{getBoundingClientRect:()=>({})}},canvasCoordinatesFromClient:p=>p,clientCoordinatesFromCanvas:p=>p};
 let keys;
 warning({animate:k=>keys=k});
 assert.equal(keys.at(-1).transform,"scale(1)");
 for(const payload of ["logs","spikes","snare"]){
  const start=performance.now();
  animateTrap({payload,state:"hanging",id:"test"},s);
  const svg=mounted.at(-1);
  frames.shift()(start+100);
  const before=svg.children[0].transform;
  frames.shift()(start+1100);
  assert.notEqual(before,svg.children[0].transform);
  if(payload==="snare")assert.ok(t.object.mesh.position.y<100);
  clearTrapAnimations();
  assert.equal(t.object.mesh.position.y,100);assert.ok(svg.removed);
  frames.shift()(start+1700);
 }
});
