import test from "node:test";
import assert from "node:assert/strict";
import {existsSync} from "node:fs";
import {ROD_KEYS,fishingRodKey,validRodKey,rodSpritePath,rodPose} from "../scripts/fishing-rod-art.mjs";
test("all 18 gear variants have unique bundled art",()=>{
 assert.equal(new Set(ROD_KEYS).size,18);
 for(const key of ROD_KEYS)assert.ok(existsSync(new URL("../"+rodSpritePath(key).replace("modules/the-system/",""),import.meta.url)));
 const keys=[];
 for(const family of ["Fishing Tackle","Ice Fishing Tackle","Gravity Fishing Tackle","Obsidian Fishing Tackle"])for(let bonus=0;bonus<=3;bonus++)keys.push(fishingRodKey({family,bonus}));
 for(const family of ["Frost Rod","Desert Fishing Tackle"])keys.push(fishingRodKey({family,bonus:0}));
 assert.deepEqual(new Set(keys),new Set(ROD_KEYS));
});
test("bare-handed noodling has no pole; unknown socket keys fall back safely",()=>{
 assert.equal(rodSpritePath(fishingRodKey({family:"Fishing Tackle",bonus:3},"str")),null);
 assert.equal(validRodKey("../../other"),"standard-0");
 assert.equal(fishingRodKey({family:"Frost Rod",bonus:3}),"frost-0");
});
test("pose aligns sprite shaft with the cast line, including a vertical cast",()=>{
 assert.equal(rodPose({x:10,y:20},{x:200,y:20}),"translate(10 20) rotate(0) scale(1 1.65) translate(-30 -8)");
 assert.equal(rodPose({x:10,y:20},{x:10,y:210}),"translate(10 20) rotate(90) scale(1 1.65) translate(-30 -8)");
});
