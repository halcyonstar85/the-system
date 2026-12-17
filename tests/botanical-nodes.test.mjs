import assert from "node:assert/strict";
import {migrateHarvesting,qualityEligible,recipeMinimum,materialLevel,rarityForMaterialLevel,parseMaterialLevel,rankForMaterialLevel,normalizeBotanicalRank} from "../scripts/harvesting-foundation.mjs";
import {makeNode,botanicalRoll,botanicalAttemptKey} from "../scripts/botanical-nodes.mjs";
const legacyTalents={"0-0":true,"1-0":true,"4-0":true,"3-0":true};
const s={learned:{harvesting:{xp:120,talents:{...legacyTalents}}}};
migrateHarvesting(s);
assert.deepEqual(s.learned.harvesting.talents,{});
assert.deepEqual(s.learned.harvesting.legacyHarvestingTalents,legacyTalents);
s.learned.harvesting.talents["2-0"]=1;
migrateHarvesting(s);
assert.equal(s.learned.harvesting.talents["2-0"],1);
const n=makeNode({name:"Xylo",type:"berry",rarity:"rare",affinity:"fire",minimum:2,maximum:4,chance:50});assert.equal(n.definition.materialLevel,5);assert.equal(n.definition.foodBonuses[1].kind,"resist:fire");assert.equal(botanicalRoll(n,{"2-0":true},n.rank,null,()=>0).quantity,2);assert.equal(botanicalRoll(n,{},n.rank,null,()=>.99).quantity,4);assert.equal(makeNode({name:"Xylo",type:"berry",rarity:"rare",affinity:"cold"}).material===n.material,false);assert.equal(botanicalAttemptKey("s",{id:"x",renew:"once"},2),botanicalAttemptKey("s",{id:"x",renew:"once"},5));
assert.equal(qualityEligible({rank:4,minimumMaterialLevel:3},"meat",{cr:0,rarity:"common"}),false);assert.equal(qualityEligible({rank:4,minimumMaterialLevel:3},"meat",{cr:3,rarity:"uncommon"}),true);assert.equal(qualityEligible({rank:1},"meat",{cr:.75,rarity:"common"}),true);assert.equal(qualityEligible({rank:4},"herb",n.definition),true);assert.equal(qualityEligible({rank:9},"vial",{tags:["container"]}),true);

for(const [level,rarity,rank] of [
 [0,"common",1],[.75,"common",1],[1,"common",1],[2,"uncommon",5],[3,"uncommon",10],[4,"uncommon",10],
 [5,"rare",15],[6,"rare",15],[7,"rare",20],[8,"rare",20],[9,"epic",25],[10,"epic",25],[11,"epic",30],[12,"epic",30],
 [13,"legendary",35],[15,"legendary",35],[16,"legendary",40],[17,"legendary",40],[18,"mythic",45],[100,"mythic",45]
]){const node=makeNode({name:"Plant",type:"berry",rarity:"common",materialLevel:level,propertyMode:"auto"});assert.equal(node.definition.rarity,rarity);assert.equal(node.rank,rank);assert.equal(node.definition.materialLevel,level);assert.equal(node.settings.rarity,rarity);assert.equal(node.settings.propertyMode,"auto");assert.equal(rarityForMaterialLevel(level),rarity);if(level>=2)assert.ok(node.definition.foodBonuses.length);else assert.equal(node.definition.foodBonuses.length,0);}
assert.equal(makeNode({name:"Plant",type:"berry",materialLevel:"3/4"}).definition.materialLevel,.75);
assert.equal(makeNode({name:"Plant",type:"berry",materialLevel:16,rank:3}).rank,3);
assert.throws(()=>parseMaterialLevel("101"));assert.throws(()=>parseMaterialLevel("1.7"));

assert.deepEqual([...new Set(Array.from({length:101},(_,i)=>rankForMaterialLevel(i)))],[1,5,10,15,20,25,30,35,40,45]);
const legacy={version:1,rank:4,material:"plant~unchanged",definition:{rarity:"rare",materialLevel:9},settings:{type:"berry"}};
const migrated=normalizeBotanicalRank(legacy);assert.equal(migrated.rank,25);assert.equal(migrated.material,legacy.material);assert.equal(migrated.definition,legacy.definition);assert.equal(migrated.settings.rankOverride,null);assert.equal(legacy.rank,4);assert.equal(normalizeBotanicalRank(migrated),migrated);
assert.equal(normalizeBotanicalRank({...legacy,rank:2}).rank,5);
const override=makeNode({name:"Plant",type:"berry",materialLevel:9,rank:4});assert.equal(override.rank,4);assert.equal(override.settings.rankOverride,4);assert.equal(normalizeBotanicalRank(override).rank,4);
assert.equal(normalizeBotanicalRank(makeNode({name:"Plant",type:"berry",materialLevel:9})).rank,25);
assert.equal(normalizeBotanicalRank({version:1,rank:6,definition:{rarity:"epic",materialLevel:15}}).rank,35);
