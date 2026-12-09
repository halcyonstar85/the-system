import test from "node:test";
import assert from "node:assert/strict";
import {fishingJunkPlan,priceFishingJunk,salvageMaterialPrice} from "../scripts/fishing-salvage.mjs";
const junk=(name,value=0,description="")=>({name,type:"loot",system:{price:{value,denomination:"gp"},description:{value:description}}});
test("recover ordinary wood and cloth into canonical crafting materials",()=>{
 assert.deepEqual(fishingJunkPlan(junk("Snapped Fishing Pole")),{material:"wood",quantity:2});
 assert.deepEqual(fishingJunkPlan(junk("Torn Piece of Tent Tarp")),{material:"cloth",quantity:3});
 assert.deepEqual(salvageMaterialPrice("wood"),{value:5,denomination:"cp"});
});
test("small prices are native Foundry currency and preserve original valuable loot",()=>{
 assert.deepEqual(priceFishingJunk(junk("Travel Compass (Shattered)")).system.price,{value:5,denomination:"sp"});
 assert.deepEqual(priceFishingJunk(junk("Ceramic Tile")).system.price,{value:5,denomination:"cp"});
 assert.deepEqual(priceFishingJunk(junk("Broken Shield",500)).system.price,{value:500,denomination:"gp"});
});
test("special or variable-value encounters are not converted into junk income",()=>{
 for(const item of [junk("Treasure Chest (Mountain)"),junk("Broken Boomerang (Fredi)",0,"Quest Hook"),junk("Wine Cask"),junk("Broken Spear",0,"[[/award 1d10gp]]"),junk("Cat",0,"@UUID[Compendium.x.Actor.y]{Companion}")])assert.equal(fishingJunkPlan(item),null);
});
