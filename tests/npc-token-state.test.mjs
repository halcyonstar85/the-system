import test from "node:test";
import assert from "node:assert/strict";
import {npcDefeated,visibleNpcToken,corpseChestFloor,huntingViewer,corpseParticipantToken} from "../scripts/npc-token-state.mjs";
import {defeatedCreatures,mergeHuntLog,creatureKey,visibleKnowledge} from "../scripts/hunting-rules.mjs";
import {createCorpseLoot} from "../scripts/corpse-loot.mjs";

const actor=(hp,type="npc",name="Wolf")=>({type,name,uuid:"Actor."+name,system:{attributes:{hp:{value:hp,max:10}},details:{type:{value:"beast"},cr:1}},isOwner:true,testUserPermission:()=>true});
const token=(a,id="npc",overrides={})=>({id,uuid:"Scene.s.Token."+id,documentName:"Token",actor:a,x:100,y:100,width:1,height:1,hidden:false,getFlag:()=>undefined,...overrides});
test("0 HP, combatant defeat and persistent defeated status agree with the log and corpse interactions",()=>{
 const living=actor(10),dead=actor(0),pc=actor(0,"character","PC");
 for(const [d,c] of [
  [token(dead),{}],
  [token(living,"npc",{combatant:{isDefeated:true}}),{isDefeated:true}],
  [token(living,"npc",{hasStatusEffect:s=>s==="dead"}),{}]
 ]){
  assert.equal(npcDefeated(d),true);
  assert.equal(defeatedCreatures([{id:d.id,token:d,actor:d.actor,...c}]).length,1);
  d.parent={tiles:[]};
  const loot=createCorpseLoot({harvestAccess:()=>({allowed:true})});
  assert.equal(loot.markerAvailable(d,pc),true);
 }
 assert.equal(npcDefeated(token(living)),false);
 assert.equal(npcDefeated(token(pc)),false);
 assert.equal(npcDefeated(token(actor(null))),false);
 // Removing the combatant does not turn a dead-status token back into a living target.
 assert.equal(npcDefeated(token({...living,statuses:new Set(["dead"])})),true);
});
test("newly created living copies use existing Hunting Log knowledge without bypassing the boss restriction",()=>{
 const slain=actor(0),living=actor(10),c=defeatedCreatures([{id:"dead",actor:slain}]);
 const log=mergeHuntLog({},c,"encounter");
 assert.equal(visibleKnowledge(log.entries[creatureKey(living)].count,false,false).hp,true);
 assert.equal(visibleKnowledge(log.entries[creatureKey(living)].count,true,false).hp,false);
 assert.equal(npcDefeated(token(living)),false);
});
test("visible token on a non-default Foundry level is eligible; hidden, unseen and filtered tokens are not",()=>{
 const t={document:token(actor(10),"npc",{level:"upper",elevation:12}),isVisible:true,visible:true,mesh:{visible:true}};
 assert.equal(visibleNpcToken(t),true);
 assert.equal(visibleNpcToken({...t,document:{...t.document,hidden:true}}),false);
 assert.equal(visibleNpcToken({...t,isVisible:false}),false);
 assert.equal(visibleNpcToken({...t,isFilteredOut:true}),false);
 assert.deepEqual(corpseChestFloor(t.document),{elevation:12,levels:["upper"]});
 assert.deepEqual(corpseChestFloor({elevation:0,level:{id:"ground"}}),{elevation:0,levels:["ground"]});
 assert.deepEqual(corpseChestFloor({}),{elevation:0});
});
test("knowledge selection uses owned, controlled or assigned character and never arbitrarily chooses among multiple characters",()=>{
 const a=actor(10,"character","A"),b=actor(10,"character","B");
 const ta={actor:a,document:{hidden:false}},tb={actor:b,document:{hidden:false}};
 assert.equal(huntingViewer({},[ta],[]),a);
 assert.equal(huntingViewer({},[ta,tb],[]),null);
 assert.equal(huntingViewer({character:a},[ta,tb],[ta,tb]),a);
 assert.equal(huntingViewer({character:a},[ta,tb],[tb]),b);
 assert.equal(huntingViewer({isGM:true},[ta,tb],[]),null);
 assert.equal(huntingViewer({isGM:true},[ta,tb],[tb]),b);
});
test("defeated imported token can be hit after defeat on an accessible scene",()=>{
 const p=actor(10,"character","PC"),enemy=actor(10),pc=token(p,"pc",{x:0,y:100,disposition:1}),corpse=token(enemy,"npc",{combatant:{isDefeated:true},disposition:-1});
 const scene={id:"s",grid:{size:100},tokens:[pc,corpse],tiles:[]};
 pc.parent=corpse.parent=scene;
 globalThis.game={user:{id:"p",isGM:false},users:new Map([["p",{active:true}]])};
 globalThis.canvas={scene,tokens:{placeables:[{id:pc.id,document:pc,visible:true},{id:corpse.id,document:corpse,visible:true,isVisible:true}]}};
 const loot=createCorpseLoot({harvestAccess:()=>({allowed:true})});
 assert.deepEqual(loot.hit(p,{x:150,y:150}),{id:"corpse-npc",uuid:corpse.uuid,profession:"corpse"});
 corpse.combatant.isDefeated=false;
 assert.equal(loot.hit(p,{x:150,y:150}),null);
 enemy.system.attributes.hp.value=0;
 assert.deepEqual(loot.hit(p,{x:150,y:150}),{id:"corpse-npc",uuid:corpse.uuid,profession:"corpse"});
 // Imported prototype dispositions must not disable an expedition PC.
 pc.disposition=0;
 assert.equal(loot.hit(p,{x:150,y:150}),null);
 scene.getFlag=(_id,key)=>key==="expeditionJournal"?"journal":undefined;
 assert.equal(corpseParticipantToken(pc,p,scene),true);
 assert.deepEqual(loot.hit(p,{x:150,y:150}),{id:"corpse-npc",uuid:corpse.uuid,profession:"corpse"});
 pc.hidden=true;assert.equal(loot.hit(p,{x:150,y:150}),null);
 delete globalThis.game;delete globalThis.canvas;
});

test("Hunting Log overlay renders for a known visible living enemy even when a flat LOS test fails",async()=>{
 const hooks=new Map(),frames=[],elements=[];
 globalThis.Hooks={on(name,fn){const list=hooks.get(name)??[];list.push(fn);hooks.set(name,list);},once(){}};
 globalThis.window={addEventListener(){}};
 globalThis.document={getElementById:()=>null,createElement:()=>({style:{},remove(){this.removed=true;}}),body:{append(el){elements.push(el);}}};
 globalThis.requestAnimationFrame=fn=>frames.push(fn);
 const p=actor(10,"character","PC"),base=actor(10),enemy={...actor(7,"npc","Lean grey wolf"),uuid:"Scene.s.Token.wolf.Actor.Wolf"};
 p.getFlag=(_id,key)=>key==="huntingLog"?{entries:{[creatureKey(base)]:{count:5}}}:undefined;
 const doc=token(enemy,"wolf",{baseActor:base,actorId:"Wolf",level:"upper",elevation:12,disposition:-1});
 const placeable={document:doc,actor:enemy,center:{x:150,y:150},y:100,w:100,visible:true,isVisible:true,mesh:{visible:true},bars:{visible:true}};
 globalThis.game={user:{id:"player",isGM:false,character:p},users:[]};
 globalThis.canvas={ready:true,scene:{id:"s"},tokens:{placeables:[placeable],controlled:[]},
  visibility:{tokenVision:true,testVisibility(){return false;}},
  clientCoordinatesFromCanvas:point=>point};
 try{
  await import("../scripts/hunting-log.mjs");
  hooks.get("canvasReady").forEach(fn=>fn());frames.shift()();
  assert.equal(elements.length,1);
  assert.match(elements[0].innerHTML,/ts-hunt-hostile/);
  assert.match(elements[0].innerHTML,/width:70%/);
  assert.match(elements[0].innerHTML,/ts-hunt-ac/);
  assert.equal(placeable.bars.visible,false);
  // GM overview shows the party's unlocked knowledge without selecting a PC.
  globalThis.game.user={id:"gm",isGM:true};
  canvas.tokens.placeables.push({document:{hidden:false},actor:p});
  hooks.get("updateUser").forEach(fn=>fn());frames.shift()();
  assert.equal(elements[0].removed,undefined);
  assert.match(elements[0].innerHTML,/width:70%/);
  doc.getFlag=(_id,key)=>key==="encounterRole"?"boss":undefined;
  hooks.get("updateToken").forEach(fn=>fn());frames.shift()();
  assert.equal(elements[0].removed,true);
 }finally{
  for(const k of ["Hooks","window","document","requestAnimationFrame","game","canvas"])delete globalThis[k];
 }
});
