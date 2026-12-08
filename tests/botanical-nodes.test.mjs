import assert from "node:assert/strict";
import {migrateHarvesting,qualityEligible,recipeMinimum,materialLevel,rarityForMaterialLevel,parseMaterialLevel,rankForMaterialLevel,normalizeBotanicalRank} from "../scripts/harvesting-foundation.mjs";
import {makeNode,botanicalRoll,botanicalAttemptKey} from "../scripts/botanical-nodes.mjs";
const s={learned:{harvesting:{xp:120,talents:{"0-0":true,"1-0":true,"4-0":true,"3-0":true}}}};migrateHarvesting(s);assert.deepEqual(s.learned.harvesting.talents,{"0-0":true,"1-0":true,"2-0":true});migrateHarvesting(s);assert.equal(s.learned.harvesting.talents["2-0"],true);
const n=makeNode({name:"Xylo",type:"berry",rarity:"rare",affinity:"fire",minimum:2,maximum:4,chance:50});assert.equal(n.definition.materialLevel,6);assert.equal(n.definition.foodBonuses[1].kind,"resist:fire");assert.equal(botanicalRoll(n,{"2-0":true},4,null,()=>0).quantity,3);assert.equal(botanicalRoll(n,{},4,null,()=>.99).quantity,4);assert.equal(makeNode({name:"Xylo",type:"berry",rarity:"rare",affinity:"cold"}).material===n.material,false);assert.equal(botanicalAttemptKey("s",{id:"x",renew:"once"},2),botanicalAttemptKey("s",{id:"x",renew:"once"},5));
assert.equal(qualityEligible({rank:4},"meat",{cr:0,rarity:"common"}),false);assert.equal(qualityEligible({rank:4},"meat",{cr:3,rarity:"uncommon"}),true);assert.equal(qualityEligible({rank:1},"meat",{cr:.75,rarity:"common"}),true);assert.equal(qualityEligible({rank:4},"herb",n.definition),true);assert.equal(qualityEligible({rank:9},"vial",{tags:["container"]}),true);

for(const [level,rarity,rank] of [[0,"common",1],[.75,"common",1],[2,"common",1],[3,"uncommon",2],[4,"uncommon",2],[5,"uncommon",3],[6,"rare",4],[7,"rare",4],[8,"rare",5],[9,"rare",5],[10,"epic",6],[12,"epic",6],[13,"epic",7],[15,"epic",7],[16,"legendary",8],[19,"legendary",8],[20,"legendary",9],[23,"legendary",9],[24,"mythic",10],[100,"mythic",10]]){const node=makeNode({name:"Plant",type:"berry",rarity:"common",materialLevel:level,propertyMode:"auto"});assert.equal(node.definition.rarity,rarity);assert.equal(node.rank,rank);assert.equal(node.definition.materialLevel,level);assert.equal(node.settings.rarity,rarity);assert.equal(node.settings.propertyMode,"auto");assert.equal(rarityForMaterialLevel(level),rarity);if(level>=3)assert.ok(node.definition.foodBonuses.length);else assert.equal(node.definition.foodBonuses.length,0);}
assert.equal(makeNode({name:"Plant",type:"berry",materialLevel:"3/4"}).definition.materialLevel,.75);
assert.equal(makeNode({name:"Plant",type:"berry",materialLevel:16,rank:3}).rank,3);
assert.throws(()=>parseMaterialLevel("101"));assert.throws(()=>parseMaterialLevel("1.7"));

assert.deepEqual([...new Set(Array.from({length:101},(_,i)=>rankForMaterialLevel(i)))],[1,2,3,4,5,6,7,8,9,10]);
const legacy={version:1,rank:4,material:"plant~unchanged",definition:{rarity:"rare",materialLevel:9},settings:{type:"berry"}};
const migrated=normalizeBotanicalRank(legacy);assert.equal(migrated.rank,5);assert.equal(migrated.material,legacy.material);assert.equal(migrated.definition,legacy.definition);assert.equal(migrated.settings.rankOverride,null);assert.equal(legacy.rank,4);assert.equal(normalizeBotanicalRank(migrated),migrated);
assert.equal(normalizeBotanicalRank({...legacy,rank:2}).rank,2);
const override=makeNode({name:"Plant",type:"berry",materialLevel:9,rank:4});assert.equal(override.rank,4);assert.equal(override.settings.rankOverride,4);assert.equal(normalizeBotanicalRank(override).rank,4);
assert.equal(normalizeBotanicalRank(makeNode({name:"Plant",type:"berry",materialLevel:9})).rank,5);
assert.equal(normalizeBotanicalRank({version:1,rank:6,definition:{rarity:"epic",materialLevel:15}}).rank,7);
