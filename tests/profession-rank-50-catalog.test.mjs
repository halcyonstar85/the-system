import test from "node:test";
import assert from "node:assert/strict";
import {RECIPES,PROFESSIONS,MATERIALS,thresholdsFor,advancedCraftQuality} from "../scripts/profession-data.mjs";
import {paceRecipe,professionLegacyRank,professionRecipeRank} from "../scripts/profession-rank-band.mjs";
import {advancementMilestones} from "../scripts/profession-advancement.mjs";
test("legacy recipe ranks are spread over fifty ranks without changing construction strength",()=>{
 const r=paceRecipe({rank:6,profession:"blacksmithing"});
 assert.equal(r.rank,25);assert.equal(r.constructionRank,6);
 assert.equal(paceRecipe(r),r);
 assert.equal(professionLegacyRank(25),6);assert.equal(professionRecipeRank(10),45);
 assert.equal(paceRecipe({rank:10,talent:"capstone"}).rank,50);
});
test("catalog recipe ranks, ingredients and profession keys are valid",()=>{
 for(const [id,r] of Object.entries(RECIPES)){
  assert.ok(PROFESSIONS[r.profession],id);
  assert.ok(Number.isInteger(r.rank)&&r.rank>=1&&r.rank<=50,id);
  for(const key of Object.keys(r.ingredients))if(!key.startsWith("tag:"))assert.ok(MATERIALS[key],id+" requires "+key);
 }
 for(const p of Object.keys(PROFESSIONS)){
  assert.equal(thresholdsFor(p).length,50,p);
  assert.deepEqual(advancementMilestones(p).map(x=>x.rank),[20,50]);
 }
});
test("gear families have early and late recipes and armor stays with its trade",()=>{
 assert.equal(RECIPES["forge-longsword-common"].rank,3);
 assert.ok(RECIPES["forge-longsword-mythic"].rank>=45);
 assert.equal(RECIPES["forge-longsword-mythic"].constructionRank,10);
 assert.equal(RECIPES["plate-armor"].rank,18);
 assert.equal(RECIPES["upgrade-plate-armor-mythic"].profession,"blacksmithing");
 assert.equal(RECIPES["upgrade-studded-leather-mythic"].profession,"leatherworking");
});
test("advanced mastery improves quality within its stated cap",()=>{
 const s={learned:{blacksmithing:{talents:{"0-4":5,"1-4":5,capstone:1}}}};
 assert.equal(advancedCraftQuality(s,{profession:"blacksmithing"}),15);
 assert.equal(advancedCraftQuality(s,{profession:"cooking"}),0);
});
