import test from "node:test";
import assert from "node:assert/strict";
import {tinkerBaitItems,fishingBait,spendFishingBait} from "../scripts/fishing-equipment.mjs";
import {tinkerVisual,tinkerMotion,TINKER_REEL} from "../scripts/tinker-fishing-motion.mjs";
test("Tinker bait is style exclusive, neutral and follows normal consumption",()=>{for(const bait of tinkerBaitItems()){assert.equal(fishingBait(bait,"forest","int").table,0);assert.equal(fishingBait(bait,"forest","int").check,0);for(const ability of ["wis","dex","str","cha"])assert.equal(fishingBait(bait,"forest",ability),null);let spent=0;spendFishingBait({take(i,n){spent+=n;}},bait);assert.equal(spent,1);}});
test("explosive stays at target on retrieval while drone returns",()=>{assert.equal(tinkerMotion("blast","retrieve",TINKER_REEL).travel,1);assert.equal(tinkerMotion("drone","retrieve",TINKER_REEL).travel,0);assert.equal(tinkerMotion("drone","cast",480).travel,1);assert.equal(tinkerVisual("dex","blast"),"");assert.equal(tinkerVisual("int","unknown"),"");});
