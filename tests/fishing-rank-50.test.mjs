import test from "node:test";
import assert from "node:assert/strict";
import {FISHING_NODES,fishingPoints,purchaseFishingRank,fishingTalentReady,fishingWeather,fishingSalvage} from "../scripts/fishing-talents.mjs";
import {FISHING_THRESHOLDS,fishingRank,fishingTalentBonus,fishingTableBonus,fishingXP} from "../scripts/fishing-progression.mjs";
test("fishing has fifty ranks on the calibrated XP curve",()=>{
 assert.equal(FISHING_THRESHOLDS.length,50);
 assert.deepEqual(FISHING_THRESHOLDS.slice(0,10),[0,30,60,90,120,168,216,264,312,360]);
 assert.equal(fishingRank(8199),49);
 assert.equal(fishingRank(8200),50);
 assert.ok(fishingXP(1,50)>0);
});
test("49 PTP can fully fund the tree and existing boolean talents cost one point",()=>{
 assert.equal(Object.values(FISHING_NODES).reduce((sum,n)=>sum+n.max,0),49);
 const p={talents:{steady:true}};
 assert.equal(fishingPoints(p,15),13);
 assert.equal(fishingTalentReady(p,"steady",14,12),false);
 p.talents=purchaseFishingRank(p,"steady",15);
 assert.equal(p.talents.steady,2);
 assert.equal(fishingPoints(p,15),12);
 assert.equal(fishingTalentReady(p,"steady",29,26),false);
 p.talents=purchaseFishingRank(p,"steady",30);
 assert.equal(p.talents.steady,3);
 assert.equal(fishingTalentReady(p,"steady",50,46),false);
});
test("ranked effects scale without exceeding their bonus caps",()=>{
 assert.equal(fishingTalentBonus({steady:3,strongline:3,familiar:3},{attempt:0,lunker:true,known:true}),4);
 assert.equal(fishingTableBonus({luckyhook:3,relichunter:3}),15);
 assert.equal(fishingSalvage({resourceful:3},2,"common"),5);
 assert.equal(fishingWeather({weatherwise:3},{check:-5,table:-20}).check,-2);
 assert.ok(fishingXP(3,20,{patient:3})>fishingXP(3,20,{patient:1}));
});
