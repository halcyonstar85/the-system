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
