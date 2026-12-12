import test from "node:test";
import assert from "node:assert/strict";
import {ancestrySizeChoices,validAncestrySizes,carryAncestrySizes,randomAncestrySizes,selectedAdvancementSize} from "../scripts/creator-size.mjs";
import {extraGalleryChoice,confirmExtraChoice,stageValid} from "../scripts/creator-registry.mjs";
import {missingGalleryRequirements} from "../scripts/creator-requirements.mjs";
const race={uuid:"cavis",sizeChoices:[{id:"size",sizes:["sm","med"]}]};
test("extract only starting multi-option size advancements",()=>{
 const row={_id:"size",type:"Size",configuration:{sizes:["sm","med"]}};
 assert.deepEqual(ancestrySizeChoices({system:{advancement:[row,{...row,_id:"fixed",configuration:{sizes:["med"]}},{...row,_id:"later",level:3}]}}),race.sizeChoices);
 assert.deepEqual(ancestrySizeChoices({system:{advancement:{size:{type:"Size",configuration:{sizes:["sm","med"]}}}}}),race.sizeChoices);
});
test("size is required only for ancestries with a choice",()=>{
 assert.equal(validAncestrySizes(race,{}),false);
 assert.equal(validAncestrySizes(race,{size:"lg"}),false);
 assert.equal(validAncestrySizes(race,{size:"sm"}),true);
 assert.equal(validAncestrySizes({uuid:"fixed"},{}),true);
 assert.equal(stageValid({step:"ancestry",name:"Ada",race}),false);
 assert.equal(stageValid({step:"ancestry",name:"Ada",race,raceSizes:{size:"med"}}),true);
});
test("gallery confirms legal size and remembers it when reopened",()=>{
 const family={name:"Cavis",variants:[race]},state={};
 const choice=extraGalleryChoice(family,race);
 assert.deepEqual(missingGalleryRequirements(choice),["Select your ancestry size."]);
 assert.equal(confirmExtraChoice(state,choice),false);
 choice.raceSizes={size:"sm"};
 assert.equal(confirmExtraChoice(state,choice),true);
 assert.deepEqual(state.raceSizes,{size:"sm"});
 assert.deepEqual(extraGalleryChoice(family,race,state.raceSizes).raceSizes,{size:"sm"});
});
test("changing ancestry clears choice; fate selects a legal size",()=>{
 assert.deepEqual(carryAncestrySizes(race,{...race,uuid:"other"},{size:"sm"}),{});
 assert.deepEqual(carryAncestrySizes(race,race,{size:"med"}),{size:"med"});
 assert.deepEqual(randomAncestrySizes(race,()=>0.99),{size:"med"});
});
test("native advancement uses the exact legal size only for the race",()=>{
 assert.equal(selectedAdvancementSize("race","size",["sm","med"],{size:"sm"}),"sm");
 assert.equal(selectedAdvancementSize("species","size",["sm","med"],{size:"med"}),"med");
 assert.equal(selectedAdvancementSize("feat","size",["sm","med"],{size:"sm"}),null);
 assert.equal(selectedAdvancementSize("race","size",["sm","med"],{size:"lg"}),null);
});
