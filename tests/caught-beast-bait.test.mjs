import test from "node:test";
import assert from "node:assert/strict";
import {caughtBeastBait,caughtBeastStackKey,isSmallFishingBeast} from "../scripts/caught-beast-bait.mjs";
import {fishingBait} from "../scripts/fishing-equipment.mjs";
const beast=(name="River Crab",rarity="common",value=0)=>({name,type:"loot",system:{quantity:1,rarity,price:{value,denomination:"gp"},description:{value:'<table class="fishy-fish-table"><caption><p>Small Beast</p></caption></table>'}}});
test("small beasts are reusable as single-use fishing bait, with rarity and value scaling",()=>{assert.equal(fishingBait(beast(),"forest","wis").check,1);assert.equal(caughtBeastBait(beast("Rare Crab","rare",0)).check,3);assert.equal(caughtBeastBait(beast("Valuable Crab","common",25)).rewardChance,.02);});
test("same species and tier stack but different rarity, price and species do not",()=>{assert.equal(caughtBeastStackKey(beast()),caughtBeastStackKey(beast()));assert.notEqual(caughtBeastStackKey(beast()),caughtBeastStackKey(beast("River Crab","rare")));assert.notEqual(caughtBeastStackKey(beast()),caughtBeastStackKey(beast("River Crab","common",5)));assert.notEqual(caughtBeastStackKey(beast()),caughtBeastStackKey(beast("Other Crab")));assert.equal(isSmallFishingBeast({type:"loot",system:{description:{value:"a small beast"}}}),false);});
