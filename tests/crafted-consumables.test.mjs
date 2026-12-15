import test from "node:test";
import assert from "node:assert/strict";
import {prepareCraftedConsumable,isGeneratedConsumption} from "../scripts/crafted-consumables.mjs";
import {cookedStackKey} from "../scripts/profession-stacking.mjs";
test("crafted food has native one-use consumption",()=>{const x=prepareCraftedConsumable({type:"consumable",system:{}},true);assert.equal(x.system.type.value,"food");assert.equal(x.system.uses.max,"1");assert.equal(x.system.uses.autoDestroy,true);assert.equal(Object.values(x.system.activities)[0].consumption.targets[0].type,"itemUses");assert.ok(isGeneratedConsumption(x.system.activities));});
test("native activities and custom progression items are retained",()=>{const x={type:"consumable",system:{activities:{existing:{type:"heal"}}}};prepareCraftedConsumable(x);assert.deepEqual(x.system.activities,{existing:{type:"heal"}});const y={type:"consumable",flags:{"the-system":{consumable:{kind:"book"}}},system:{}};prepareCraftedConsumable(y);assert.equal(y.system.activities,undefined);});
test("identical crafted meals with generated use activities remain stackable",()=>{const x=prepareCraftedConsumable({name:"Stew",type:"consumable",flags:{"the-system":{craftedRecipe:"stew"}},system:{}},true);const recipes={stew:{profession:"cooking"}};assert.ok(cookedStackKey(x,recipes));assert.equal(cookedStackKey(x,recipes),cookedStackKey(structuredClone(x),recipes));x.system.activities.custom={type:"heal"};assert.equal(cookedStackKey(x,recipes),null);});

import {sameInventoryStack,stackNormalizationPlan} from "../scripts/inventory-storage.mjs";
test("matching meals use their consumption behavior rather than generated activity IDs",()=>{
 const x=prepareCraftedConsumable({name:"Stew",type:"consumable",flags:{"the-system":{craftedRecipe:"stew",meal:{tempHP:2}}},system:{quantity:3,rarity:"common"}},true);
 const y=structuredClone(x);y.system.quantity=2;y.flags["the-system"].professionPackKey="crafted:stew";y.flags["the-system"].craftWriteId="another-source";
 assert.ok(sameInventoryStack(x,y));
 const [key]=Object.keys(y.system.activities);const activity=y.system.activities[key];delete y.system.activities[key];y.system.activities["different-id"]=activity;
 assert.ok(sameInventoryStack(x,y));
 y.flags["the-system"].meal.tempHP=3;assert.equal(sameInventoryStack(x,y),false);
});
