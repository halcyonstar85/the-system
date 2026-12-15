import test from "node:test";
import assert from "node:assert/strict";
globalThis.Hooks??={once(){},on(){}};
const {gestureHandPose}=await import("../scripts/side-gestures.mjs");
test("persistent middle-finger pose overrides all mouse and movement states",()=>{
 for(const buttons of [0,1,2,3])for(const last of [-Infinity,0])assert.equal(gestureHandPose(buttons,last,1000,true),"middle");
});
test("disabling the override restores the standard poses",()=>{
 assert.equal(gestureHandPose(0,-Infinity,0,false),"idle");
 assert.equal(gestureHandPose(0,0,10,false),"point");
 assert.equal(gestureHandPose(1,0,1000,false),"point");
 assert.equal(gestureHandPose(2,0,1000,false),"grab");
});
