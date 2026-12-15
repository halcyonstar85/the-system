import test from "node:test";
import assert from "node:assert/strict";
globalThis.Hooks??={once(){},on(){}};
const {springGesture,gestureDirection,gesturePose}=await import("../scripts/side-gestures.mjs");
test("pointer orientation follows all four cardinal directions",()=>{
 assert.equal(gestureDirection(1,0),90);
 assert.equal(gestureDirection(-1,0),-90);
 assert.equal(gestureDirection(0,-1),0);
 assert.equal(gestureDirection(0,1),180);
});
test("stationary hand relaxes unless a ping button remains held",()=>{
 assert.equal(gesturePose(false,-Infinity,0),false);
 assert.equal(gesturePose(false,0,149),true);
 assert.equal(gesturePose(false,0,150),false);
 assert.equal(gesturePose(true,0,10000),true);
});
test("damped spring converges and settles without persistent animation",()=>{
 for(const dt of [1/30,1/60,1/144]){
  let state={value:0,velocity:0};
  for(let elapsed=0;elapsed<2;elapsed+=dt)state=springGesture(state.value,state.velocity,90,dt);
  assert.deepEqual(state,{value:90,velocity:0});
 }
});
