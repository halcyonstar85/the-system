import test from "node:test";
import assert from "node:assert/strict";
import {combatCatchUuid,combatCatchPosition} from "../scripts/fishing-combat.mjs";
const uuid="Compendium.io-wsd-fishing.io-wsd-fishing-bestiary.Actor.ExampleActor";
test("explicit combat catch link only, including a later effect and trailing period",()=>{
 assert.equal(combatCatchUuid("Thrash. @UUID["+uuid+"]{Combat Catch.}"),uuid);
 assert.equal(combatCatchUuid("@UUID["+uuid+"]{Companion}"),null);
 assert.equal(combatCatchUuid("Combat Catch"),null);
});
test("combat catch placement respects token footprints and scene boundaries",()=>{
 const scene={grid:{size:100,type:1},width:800,height:800,tokens:[{x:300,y:200,width:1,height:1},{x:400,y:300,width:1,height:1}],tiles:new Map()};
 const pos=combatCatchPosition({x:350,y:350},scene,1,1);
 assert.ok(pos.x>=0&&pos.y>=0&&pos.x+100<=800&&pos.y+100<=800);
 assert.notDeepEqual(pos,{x:300,y:300});assert.notDeepEqual(pos,{x:300,y:200});assert.notDeepEqual(pos,{x:400,y:300});
});
