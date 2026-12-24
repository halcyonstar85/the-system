import test from "node:test";
import assert from "node:assert/strict";
import {RECIPES as R,PROFESSIONS as P,thresholdsFor,pointsOf,talentReady,advancedCraftQuality,specialtyRefunds,extraStock} from "../scripts/profession-data.mjs";
import {COOKING_BRANCHES,cookingMeal,cookingQuality,cookingRefunds,purchaseCookingRank} from "../scripts/cooking-talents.mjs";
import {MINING_NODES} from "../scripts/mining-talents.mjs";
import {applyWeaponRank} from "../scripts/crafted-weapon-rank.mjs";
import {professionTierRank} from "../scripts/profession-rank-band.mjs";

test("each trade supports two complete branches plus capstone or a mixed build",()=>{
 for(const [id,d] of Object.entries(P)){
  if(!d.branches[0].nodes[4]?.rankStep)continue;
  const p={xp:thresholdsFor(id).at(-1),talents:{}};
  assert.equal(pointsOf(p,d),49);
  for(const b of [0,2])for(const [j,n] of d.branches[b].nodes.entries()){
   const key=b+"-"+j;
   for(let i=0;i<n.max;i++){
    assert.ok(talentReady(p,d,key),id+key);
    p.talents[key]=i+1;
   }
  }
  assert.equal(pointsOf(p,d),1);
  assert.ok(talentReady(p,d,"capstone"));
  p.talents.capstone=1;
  assert.equal(talentReady(p,d,"1-0"),false);
  for(let i=0;i<3;i++)assert.ok(Object.values(R).some(r=>r.profession===id&&r.specialty===i));
 }
 assert.equal(Object.values(MINING_NODES).reduce((a,n)=>a+n.max,0),64);
 assert.equal(COOKING_BRANCHES.flatMap(b=>b.nodes).reduce((a,n)=>a+n.max,1),61);
});
test("each recipe trade has unlocks in all six grade bands",()=>{
 for(const k of new Set(Object.values(R).map(r=>r.profession))){
  const rows=Object.values(R).filter(r=>r.profession===k);
  assert.equal(new Set(rows.map(r=>professionTierRank(r.rank))).size,6,k);
 }
});
test("specialists improve their own outputs and single-input crafts consume stock",()=>{
 const p={talents:{"0-1":6,"0-4":5,"2-0":6}},s={learned:{blacksmithing:p}};
 assert.equal(advancedCraftQuality(s,R["forge-longsword-rare"]),22);
 assert.equal(advancedCraftQuality(s,R["upgrade-plate-armor-rare"]),0);
 const r=R["armor-rivets"],rows=[{key:"tag:forge-metal",id:"stack"}];
 assert.equal(extraStock(p,r,rows,()=>0),1);
 assert.equal(specialtyRefunds(p,r,rows,()=>0).size,0);
 assert.equal(specialtyRefunds({talents:{"2-0":6,"2-2":6}},r,[...rows,...rows],()=>0).get("stack"),1);
});
test("early weapons gain damage and armor construction stays bounded",()=>{
 const item={type:"weapon",system:{damage:{base:{number:1,denomination:8}}}};
 applyWeaponRank(item,R["forge-longsword-uncommon"]);
 assert.equal(item.system.damage.base.bonus,"1");
 assert.equal(R["upgrade-plate-armor-rare"].constructionAC,1);
 assert.equal(R["upgrade-plate-armor-mythic"].constructionAC,2);
 assert.equal(R["upgrade-shield-mythic"].constructionAC,1);
 assert.equal(R["distill-mythic"].output.doses,3);
});
test("cooking specialties persist through purchase and affect separate outcomes",()=>{
 const p={talents:{"0-0":2,"1-0":2,"2-0":2,"1-3":5,"2-3":5}};
 p.talents=purchaseCookingRank(p,"0-3",32);
 const s={learned:{cooking:p}},r={profession:"cooking",ingredients:{meat:1,salt:1},meal:{minutes:100}};
 assert.equal(Math.round(cookingMeal(s,r,[],false).minutes),113);
 assert.equal(cookingQuality(s,r,null,[],1),5);
 assert.equal(cookingQuality(s,r,null,[],1,{},true),0);
 assert.equal(cookingRefunds(s,r,[{run:0,key:"meat",id:"x",material:{origin:"wolf"}}],1,()=>.09).get("x"),1);
});
