import test from "node:test";
import assert from "node:assert/strict";
import {tokenPositionOnly,questActorChange} from "../scripts/refresh-scope.mjs";
globalThis.Hooks??={once(){},on(){}};
const {trailSample,resolveGestureStyle}=await import("../scripts/side-gestures.mjs");
test("GM particle samples are time and distance bounded",()=>{
 const p={x:0,y:0,time:100};
 assert.equal(trailSample(null,{x:10,y:0},150),"reset");
 assert.equal(trailSample(p,{x:8,y:0},150),"emit");
 assert.equal(trailSample(p,{x:8,y:0},149),"wait");
 assert.equal(trailSample(p,{x:7,y:0},200),"wait");
 assert.equal(trailSample(p,{x:181,y:0},200),"reset");
 assert.equal(resolveGestureStyle(false,"avatar"),"player");
});
test("only position changes are ignored by position-independent UI",()=>{
 assert.equal(tokenPositionOnly({_id:"abc",x:100,y:200}),true);
 assert.equal(tokenPositionOnly({rotation:90}),true);
 for(const changes of [{},{x:1,hidden:true},{x:1,actorLink:true},{delta:{flags:{}}},{elevation:5},null])assert.equal(tokenPositionOnly(changes),false);
});
test("quests retain identity, ownership and profession advancement updates",()=>{
 assert.equal(questActorChange({"system.attributes.hp.value":1}),false);
 assert.equal(questActorChange({system:{attributes:{hp:{value:1}}}}),false);
 for(const changes of [{"flags.the-system.professions":{}},{"flags.the-system.quests":{}},{ownership:{default:0}},{name:"Renamed"},{system:{},flags:{}},null])assert.equal(questActorChange(changes),true);
});
