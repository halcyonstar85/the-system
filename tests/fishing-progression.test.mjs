import test from "node:test";
import assert from "node:assert/strict";
import {FISHING_TRAINING,migrateFishing,trainingOffer,learnedBasicStyles,fishingXP,fishingTalentBonus,spendTechnique} from "../scripts/fishing-progression.mjs";
test("all thirteen styles and 23 techniques have entries",()=>{assert.equal(FISHING_TRAINING.filter(x=>x.kind==="style").length,13);assert.equal(FISHING_TRAINING.filter(x=>x.kind==="technique").length,23);});
test("migration refunds talent points without changing XP or training",()=>{const s={learned:{fishing:{xp:120,talents:{"0-0":true}}},fishingTraining:{fly:1}};migrateFishing(s);assert.equal(s.learned.fishing.xp,120);assert.deepEqual(s.learned.fishing.talents,{});assert.equal(s.fishingTraining.fly,1);});
test("training rank and style prerequisite",()=>{const s={learned:{fishing:{xp:120}},fishingTraining:{}};const e=FISHING_TRAINING.find(x=>x.id==="illusion");assert.equal(trainingOffer(s,e).reason,"Requires Fishing rank 15");
 s.learned.fishing.xp=720;
 assert.equal(trainingOffer(s,e).reason,"Learn Enchanted Fishing first.");s.fishingTraining.enchanted=1;assert.equal(trainingOffer(s,e).reason,"");assert.ok(learnedBasicStyles(s).some(x=>x[0]==="cha"));});
test("progression never stalls on ordinary fish and talent bonuses stay bounded",()=>{assert.ok(fishingXP(1,9)>0);assert.equal(fishingTalentBonus({steady:true,familiar:true,strongline:true},{attempt:0,lunker:true,known:true}),2);const s={};assert.ok(spendTechnique(s,"test",1,1));assert.ok(!spendTechnique(s,"test",1,1));assert.ok(spendTechnique(s,"test",2,1));});
