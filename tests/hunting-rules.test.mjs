import test from "node:test";import assert from "node:assert/strict";import {creatureKey,defeatedCreatures,mergeHuntLog,knowledgeLevel,visibleKnowledge,bossVisionBook} from "../scripts/hunting-rules.mjs";
const actor={name:"Goblin",type:"npc",system:{details:{cr:.25,type:{value:"humanoid"}},attributes:{hp:{value:0},ac:{value:15}},traits:{dr:{value:new Set(["fire"])},dv:{value:["cold"]}}}};
test("one credit per defeated token, repeated creatures count, encounter retries are idempotent",()=>{const profiles=defeatedCreatures([{id:"a",actor},{id:"b",actor},{id:"a",actor},{id:"c",actor:{...actor,type:"character"}}]);assert.equal(profiles.length,2);const result=mergeHuntLog({},profiles,"combat");assert.equal(result.entries[creatureKey(actor)].count,2);assert.equal(mergeHuntLog(result,profiles,"combat"),null);assert.equal(mergeHuntLog(result,profiles,"other").entries[creatureKey(actor)].count,4);});
test("unlock thresholds and boss concealment",()=>{assert.deepEqual([0,1,4,5,9,10].map(knowledgeLevel),[0,1,1,2,2,3]);assert.equal(visibleKnowledge(10,true,false).hp,false);assert.equal(visibleKnowledge(0,true,true).hp,true);assert.equal(visibleKnowledge(0,true,true).ac,false);assert.equal(visibleKnowledge(5,false,false).ac,true);});
test("Boss Vision is a rare general skill book",()=>{const b=bossVisionBook();assert.equal(b.system.rarity,"rare");assert.equal(b.flags["the-system"].consumable.key,"book:bossvision");assert.equal(b.flags["the-system"].consumable.feature.type,"feat");});

import {huntHarvestReceipt,harvestedFrom} from "../scripts/hunting-rules.mjs";
test("harvest records only actual recovered material, accumulates quantities, ignores duplicate requests and other creatures",()=>{
 const mats={hide:{name:"Goblin Hide",rarity:"common"},bone:{name:"Bone",rarity:"common"}},r=huntHarvestReceipt(actor,{hide:2,bone:0},mats,()=> "hide.svg"),r2=huntHarvestReceipt(actor,{hide:3},mats);
 const claims={a:{requestId:"1",huntingHarvest:r},duplicate:{requestId:"1",huntingHarvest:r},b:{requestId:"2",huntingHarvest:r2},other:{requestId:"3",huntingHarvest:{...r,creature:"other"}},old:{counts:{hide:9}}};
 const out=harvestedFrom(claims,creatureKey(actor));assert.equal(out.length,1);assert.equal(out[0].quantity,5);assert.equal(out[0].name,"Goblin Hide");
});

import {observedAttack,addObservedAttack,mergeObservedAttacks} from "../scripts/hunting-rules.mjs";
test("only actual targeted party attacks, including saves, are recorded and credited on defeat",()=>{
 const npc={...actor,id:"g",uuid:"Actor.g"},pc={id:"p",uuid:"Actor.p",type:"character"},ally={id:"a",uuid:"Actor.a",type:"npc"},enemy={...actor,id:"e",uuid:"Actor.e"};
 const row=(a,id,disposition)=>({id,actor:a,tokenId:id,token:{id,uuid:"Scene.s.Token."+id,disposition,actor:a}});
 const rows=[row(npc,"g1",-1),row(npc,"g2",-1),row(pc,"p1",1),row(ally,"a1",1),row(enemy,"e1",-1)];
 const msg={type:"attack",speaker:{actor:"g",scene:"s",token:"g1"},system:{item:{name:"Scimitar"},activity:{name:"Attack",type:"attack"},targets:[{token:"Scene.s.Token.p1"}]}};
 const hit=observedAttack(msg,rows,"s");assert.equal(hit.attack.name,"Scimitar");
 assert.equal(observedAttack({...msg,type:"usage"},rows,"s"),null);
 assert.equal(observedAttack({...msg,system:{...msg.system,targets:[]}},rows,"s"),null);
 assert.equal(observedAttack({...msg,system:{...msg.system,targets:[{token:"Scene.s.Token.e1"}]}},rows,"s"),null);
 assert.equal(observedAttack({...msg,speaker:{actor:"g",scene:"s"}},rows,"s"),null);
 const save=observedAttack({...msg,type:"usage",system:{item:{name:"Breath Weapon"},activity:{name:"Save",type:"save"},targets:[{token:"Scene.s.Token.a1"}]}},rows,"s");assert.equal(save.attack.kind,"save");
 const observed=addObservedAttack(addObservedAttack(addObservedAttack({},hit),hit),save);
 const defeated=defeatedCreatures(rows.slice(0,2),()=>false,observed);
 assert.equal(defeated[0].attacks.length,2);assert.equal(defeated[1].attacks.length,0);
 const result=mergeHuntLog({},defeated,"battle");assert.equal(result.entries[creatureKey(npc)].attacks.length,2);
 assert.equal(mergeHuntLog(result,[{...defeated[0],attacks:[]}],"battle2").entries[creatureKey(npc)].attacks.length,2);
});
