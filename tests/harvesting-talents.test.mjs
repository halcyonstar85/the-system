import assert from "node:assert/strict";
import {HARVEST_THRESHOLDS,HARVEST_NODES,harvestPoints,harvestTalentReady,purchaseHarvestRank,harvestXP} from "../scripts/harvesting-talents.mjs";
import {migrateHarvesting} from "../scripts/harvesting-foundation.mjs";
import {harvestStats,rollHarvest,resolveHarvestRolls} from "../scripts/harvesting-rules.mjs";
import {botanicalDC,preserveBotanicalAttempt} from "../scripts/botanical-gathering.mjs";
assert.equal(HARVEST_THRESHOLDS.length,50);assert.equal(HARVEST_THRESHOLDS[9],360);assert.equal(HARVEST_THRESHOLDS.at(-1),8200);
assert.equal(Object.values(HARVEST_NODES).reduce((n,t)=>n+t.max,0),45);
let p={talents:{}};assert.equal(harvestTalentReady(p,"appraisal",14),false);assert.equal(harvestTalentReady(p,"appraisal",15),true);
p.talents=purchaseHarvestRank(p,"1-0",2);
for(const rank of [5,10,15,20,25]){
 assert.equal(harvestTalentReady(p,"1-1",rank-1),false);
 p.talents=purchaseHarvestRank(p,"1-1",rank);
}
assert.equal(harvestTalentReady(p,"1-3",34),false);
assert.equal(harvestTalentReady(p,"1-3",35),true);
assert.equal(harvestTalentReady(p,"1-1",50),false);
assert.equal(harvestPoints(p,35),28);
const split={talents:{"1-0":1,"1-1":2,"1-2":3}};assert.equal(harvestTalentReady(split,"1-3",35),true);
assert.equal(harvestTalentReady({talents:{"1-0":1,"1-1":2,"1-2":2}},"1-3",50),false);
assert.equal(harvestTalentReady({talents:{"1-3":1}},"capstone",50),true);
const hide={rarity:"rare",tags:["hide"]},meat={rarity:"common",tags:["meat","food"]},organ={rarity:"rare",tags:["organ","reagent"]};
assert.equal(harvestStats(hide,1,{"0-2":5},{chance:20}).chance,40);
assert.equal(harvestStats(organ,1,{"1-2":5},{chance:20}).chance,45);
assert.equal(rollHarvest(meat,1,{"1-1":5},{quantity:2,minimum:2,chance:100},()=>0).quantity,4);
assert.equal(rollHarvest(meat,1,{"1-1":5},{quantity:2,minimum:2,chance:100,unique:true},()=>0).quantity,2);
const seq=[.99,0,0],reroll=resolveHarvestRolls([{material:meat,rule:{quantity:1,chance:50}}],1,{secondchance:1},()=>seq.shift()??0);assert.equal(reroll[0].result.quantity,1);assert.equal(reroll[0].result.rerolled,true);
assert.equal(botanicalDC({rank:6},5,{"2-1":5}),10);assert.equal(preserveBotanicalAttempt({"2-2":5},1,()=>.24),true);assert.equal(preserveBotanicalAttempt({"2-2":5},0,()=>0),false);
const old={learned:{harvesting:{xp:630,talents:{"1-0":true},harvestingRevision:1}}};migrateHarvesting(old);assert.equal(old.learned.harvesting.xp,630);assert.deepEqual(old.learned.harvesting.talents,{});assert.equal(old.learned.harvesting.harvestingRevision,2);old.learned.harvesting.talents.appraisal=1;migrateHarvesting(old);assert.equal(old.learned.harvesting.talents.appraisal,1);
assert.ok(harvestXP(40,20)>harvestXP(40,0));
