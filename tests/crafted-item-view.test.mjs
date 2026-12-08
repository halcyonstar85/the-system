import test from "node:test";
import assert from "node:assert/strict";
import {craftedItemView,craftSignature,damageFormula} from "../scripts/crafted-item-view.mjs";
import {professionStackKey} from "../scripts/profession-stacking.mjs";
test("crafted weapon shows final rarity, damage and applied runes",()=>{
 const data={type:"weapon",system:{rarity:"veryRare",magicalBonus:"1",damage:{base:{number:1,denomination:4,types:["piercing"]}},activities:{a:{type:"attack",damage:{parts:[{number:1,denomination:4,types:["fire"]}]}}}},flags:{"the-system":{craftedRecipe:"dagger",appliedRunes:["weapon-refinement","strike-fire"]}}};
 craftSignature(data,{id:"a",name:"Maker"});
 const v=craftedItemView(data);assert.equal(v.rarity,"epic");assert.equal(v.signature,"Maker");assert.equal(v.runes.length,2);assert.equal(v.stats[0].value,"1d4 Piercing");assert.equal(v.stats[1].value,"1d4 Fire");assert.equal(v.bonuses[0].value,"+1");
 data.system.identified=false;assert.equal(craftedItemView(data),null);assert.equal(craftedItemView(data,true).signature,"Maker");
});
test("signatures stay with the original maker and distinguish material stacks",()=>{
 const a={flags:{"the-system":{material:"iron"}}};const b=structuredClone(a);craftSignature(a,{id:"a",name:"First"});craftSignature(b,{id:"b",name:"Second"});craftSignature(a,{id:"b",name:"Second"});
 assert.equal(a.flags["the-system"].craftedBy.name,"First");assert.notEqual(professionStackKey(a,{}),professionStackKey(b,{}));
});
test("damage formatting handles custom formulas and negative bonuses",()=>{assert.equal(damageFormula({number:1,denomination:6,bonus:"- 1",types:["slashing"]}),"1d6 - 1 Slashing");assert.equal(damageFormula({custom:{enabled:true,formula:"2d8"},types:["force"]}),"2d8 Force");});
