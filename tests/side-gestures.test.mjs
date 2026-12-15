import test from "node:test";
import assert from "node:assert/strict";
globalThis.Hooks??={once(){},on(){}};
const {sameGestureScene,validGesturePoint}=await import("../scripts/side-gestures.mjs");
test("gestures do not leak into other scenes or levels",()=>{
 assert.ok(sameGestureScene({scene:"a",level:"1"},{scene:"a",level:"1"}));
 assert.ok(!sameGestureScene({scene:"a",level:"1"},{scene:"a",level:"2"}));
 assert.ok(!sameGestureScene({scene:"a"},{scene:"b"}));
 assert.ok(sameGestureScene({scene:"a"},{scene:"a",level:null}));
});
test("only finite numeric map coordinates are accepted",()=>{
 assert.ok(validGesturePoint({x:12,y:30}));
 for(const p of [null,{x:Infinity,y:2},{x:"12",y:2},{x:1e9,y:2}])assert.ok(!validGesturePoint(p));
});
