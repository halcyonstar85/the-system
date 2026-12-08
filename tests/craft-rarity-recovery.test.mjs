import test from "node:test";
import assert from "node:assert/strict";
import {nativeItemRarity,setNativeRarity,itemRarity} from "../scripts/item-rarity-frame.mjs";
import {imbueCraftedOutput} from "../scripts/runes.mjs";
import {recoverCraftRarity} from "../scripts/craft-rarity-recovery.mjs";
test("6.0.6 native rarity survives serialization and drives the frame",()=>{
 const data={type:"weapon",system:{rarities:[],rarity:"common",activities:{a:{type:"attack",damage:{parts:[]}}}}};
 imbueCraftedOutput(data,{output:{type:"weapon"}},"strike-thunder");
 assert.deepEqual(data.system.rarities,["rare"]);assert.equal(data.system.rarity,undefined);assert.equal(itemRarity(data),"rare");
 setNativeRarity(data.system,"veryRare");assert.equal(nativeItemRarity(data.system),"veryRare");assert.equal(itemRarity(data),"epic");
});
test("old rune gear recovers minimum rarity without rerolling",()=>{
 const i={system:{rarities:[]},flags:{"the-system":{craftedRecipe:"dagger",appliedRunes:["strike-thunder"]}}};
 assert.equal(recoverCraftRarity(i),"rare");i.flags["the-system"].masterwork=true;assert.equal(recoverCraftRarity(i),"veryRare");
 i.system.rarities=["legendary"];assert.equal(recoverCraftRarity(i),"legendary");
});
test("native rarity wins over stale scalar and supports live Sets",()=>{assert.equal(nativeItemRarity({rarities:new Set(["rare"]),rarity:"common"}),"rare");});
