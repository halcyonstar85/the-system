import test from "node:test";
import assert from "node:assert/strict";
import {fishPreparation,fishMaterialReward,fishPreparationRewards} from "../scripts/fish-preparation.mjs";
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

import {GIZZARD_BAIT_ID,GIZZARD_BAIT_ICON,gizzardBaitMaterial} from "../scripts/gizzard-bait.mjs";
import {fishingBait,spendFishingBait,basicFishingTackleItem} from "../scripts/fishing-equipment.mjs";
import {bagData,inventoryView,acquisitionTargets,acquisitionPlan,stackSize,sameInventoryStack,compatible} from "../scripts/inventory-storage.mjs";
import {MATERIALS} from "../scripts/profession-data.mjs";
import {materialIcon} from "../scripts/item-icons.mjs";
import {materialInfo} from "../scripts/material-knowledge.mjs";
const ID="the-system";
const bait=(id,q=1)=>({_id:id,name:"Gizzard Bait",type:"loot",system:{quantity:q,rarity:"common"},flags:{[ID]:{material:GIZZARD_BAIT_ID,materialDefinition:gizzardBaitMaterial()}}});
test("one to six gizzards per fish by native rarity, irrespective of preparation success",()=>{
 for(const [n,tier] of ["common","uncommon","rare","veryRare","legendary","artifact"].entries()){
  const source={...fish,system:{...fish.system,rarities:[tier]}},details=fishPreparation(source);
  const good=fishPreparationRewards(source,details,true),bad=fishPreparationRewards(source,details,false);
  assert.equal(good[0].quantity,8);assert.equal(bad[0].quantity,4);
  assert.equal(good[1].id,GIZZARD_BAIT_ID);assert.equal(good[1].quantity,n+1);
  assert.deepEqual(good[1],bad[1]);assert.deepEqual(good[1].definition,gizzardBaitMaterial());
 }
});
test("gizzards have known +1 check bonus, no table bonus, and normal single-unit consumption",()=>{
 const g=bait("g",3);
 for(const area of ["freshwater","hells","arctic","desert"])assert.deepEqual(fishingBait(g,area,"wis"),{id:"g",name:"Gizzard Bait",table:0,check:1});
 assert.equal(fishingBait({...g,system:{quantity:0}},""),null);
 let taken=0;spendFishingBait({take(item,n){assert.equal(item,g);taken+=n;}},g);assert.equal(taken,1);
 const plain={...g,name:"Fishing Bait",flags:{[ID]:{material:"bait"}}};assert.equal(fishingBait(plain,"").check,0);assert.equal(sameInventoryStack(g,plain),false);
});
test("gizzards are cataloged, visibly described and stack to 100 in fishing storage",()=>{
 assert.deepEqual(MATERIALS[GIZZARD_BAIT_ID].tags,["bait","organic"]);
 assert.equal(materialIcon(GIZZARD_BAIT_ID,MATERIALS[GIZZARD_BAIT_ID]),GIZZARD_BAIT_ICON);
 assert.match(materialInfo(GIZZARD_BAIT_ID,gizzardBaitMaterial(),null,["Fishing"]).description,/\+1 to fishing checks/);
 const box={...basicFishingTackleItem(),_id:"box"};Object.assign(box.flags[ID],{inventoryBagEquipped:true,inventoryBagSlot:0});
 const old=bait("old",98);old.flags[ID].inventoryLocation="box";
 const incoming=bait("new",6);
 assert.equal(stackSize(incoming),100);assert.ok(sameInventoryStack(incoming,old));assert.ok(compatible(box,incoming));assert.ok(compatible(bagData(0,"fishing"),incoming));
 const a={items:[box,old],system:{abilities:{str:{mod:0}}}},v=inventoryView(a);
 assert.deepEqual(acquisitionTargets(v,incoming),["box","prepared"]);
 const plan=acquisitionPlan(v,incoming,6,[old],i=>sameInventoryStack(i,incoming));
 assert.equal(plan.merges[0].quantity,2);assert.deepEqual(plan.creates,[{location:"box",quantity:4}]);
});
