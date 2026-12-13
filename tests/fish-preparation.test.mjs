import test from "node:test";
import assert from "node:assert/strict";
import {fishPreparation,fishMaterialReward} from "../scripts/fish-preparation.mjs";
const fish={name:"Example Fish",type:"loot",system:{weight:{value:40,units:"lb"},rarities:["rare"]},flags:{"the-system":{fishingCatch:{source:"Compendium.io-wsd-fishing.io-wsd-fishing-equipment.Item.abc",weight:40,level:7}}}};
test("whole fish uses its saved weight and source, not a fresh roll",()=>{
 const d=fishPreparation(fish);assert.equal(d.dc,15);assert.equal(d.id,"io-fish-abc");assert.equal(fishMaterialReward(fish,d,true).quantity,8);assert.equal(fishMaterialReward(fish,d,false).quantity,4);
});
test("ordinary junk and already processed materials are excluded",()=>{
 assert.equal(fishPreparation({name:"Fish-shaped toy",type:"loot",system:{weight:{value:2}}}),null);
 const i=structuredClone(fish);i.flags["the-system"].material="meat";assert.equal(fishPreparation(i),null);
});

test("fish preparation identifies the output as a processed cooking ingredient",()=>{
 const result=fishMaterialReward(fish,fishPreparation(fish),true);
 assert.equal(result.definition.preparedFish,true);
 assert.ok(result.definition.tags.includes("meat"));
 assert.ok(result.definition.tags.includes("fish"));
});
