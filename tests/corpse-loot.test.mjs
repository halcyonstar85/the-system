import assert from "node:assert/strict";
import {lootBand,lootOdds,lootProfile,rollLootPlan,withinLootRange,chestPlacement,lootTier} from "../scripts/corpse-loot-tables.mjs";
import {MATERIALS,RECIPES} from "../scripts/profession-data.mjs";
import {RUNES} from "../scripts/runes.mjs";
import {ingredientMatches} from "../scripts/material-origins.mjs";
assert.equal(lootBand(1),0);assert.equal(lootBand(2),1);assert.equal(lootBand(7),2);assert.equal(lootBand(15),3);assert.equal(lootBand(23),4);
assert.ok(lootOdds({type:"dragon",cr:17},25).odds.magic>lootOdds({type:"dragon",cr:1},25).odds.magic);
assert.ok(lootOdds({type:"humanoid",cr:1},5).odds.mundane<lootOdds({type:"humanoid",cr:1},20).odds.mundane);
assert.ok(lootProfile({name:"Iron Golem",type:"construct"}).mats.includes("construct-alloy-common"));
assert.ok(!lootProfile({name:"Flesh Golem",type:"construct"}).mats.includes("construct-alloy-common"));
for(const cr of [0,1,2,7,15,23,30])for(const type of ["humanoid","construct","dragon","beast"])for(let i=0;i<100;i++){
 const plan=rollLootPlan({type,cr,name:"Creature"},25,{materials:MATERIALS,recipes:RECIPES,runes:RUNES});
 for(const r of plan.rows){if(r.kind==="material")assert.ok(lootTier(MATERIALS[r.id].rarity)<=plan.band);if(r.kind==="rune")assert.ok(lootTier(RUNES[r.id].tier)<=plan.band);if(r.kind==="native"&&r.magic)assert.ok(r.candidates.every(c=>lootTier(c.tier)<=plan.band));if(r.kind==="crafted")assert.ok(r.candidates.every(id=>lootTier(RECIPES[id].output.system?.rarity)<=plan.band));}
}
assert.equal(ingredientMatches("tag:forge-metal","construct-alloy-common",MATERIALS["construct-alloy-common"]),true);
assert.equal(ingredientMatches("metal","construct-alloy-common",MATERIALS["construct-alloy-common"]),true);
assert.equal(ingredientMatches("ingot-rare","construct-alloy-common",MATERIALS["construct-alloy-common"]),false);
assert.equal(withinLootRange({x:0,y:0,width:1,height:1},{x:300,y:0,width:1,height:1},100),true);
assert.equal(withinLootRange({x:0,y:0,width:1,height:1},{x:400,y:0,width:1,height:1},100),false);
const pos=chestPlacement({x:100,y:100,width:1,height:1},{width:1000,height:1000,grid:{size:100}});assert.ok(pos.x>=200);
