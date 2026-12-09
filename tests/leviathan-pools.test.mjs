import test from "node:test";
import assert from "node:assert/strict";
import {bossCRTarget,rankPoolBosses,poolCombatChance,pickCombatRow,bossSpawnKey} from "../scripts/leviathan-pools.mjs";
test("only Leviathan pools grant extra combat hooks",()=>{assert.equal(poolCombatChance({}),0);assert.equal(poolCombatChance({leviathan:true}),25);assert.equal(poolCombatChance({leviathan:true,combatChance:200}),100);assert.equal(poolCombatChance({leviathan:true,combatChance:0}),0);});
test("preserve relative table weights among combat catches",()=>{const rows=[{row:"a",weight:3},{row:"b",weight:5}];assert.equal(pickCombatRow(rows,3),"a");assert.equal(pickCombatRow(rows,4),"b");});
test("boss suggestions favor level and local creatures",()=>{const actors=[{name:"Snake",uuid:"local",cr:1},{name:"Predator",uuid:"match",cr:3},{name:"Leviathan",uuid:"high",cr:18}];assert.equal(bossCRTarget("17–20"),18);assert.equal(bossCRTarget("1–4"),3);assert.notEqual(rankPoolBosses(actors,new Set(["local"]),3)[0].uuid,"high");assert.equal(bossSpawnKey("s","n"),bossSpawnKey("s","n"));});
