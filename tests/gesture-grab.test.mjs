import test from "node:test";
import assert from "node:assert/strict";
globalThis.Hooks??={once(){},on(){}};
const {gestureHandPose,gestureButtons}=await import("../scripts/side-gestures.mjs");
test("right button takes priority over motion and left button",()=>{
 assert.equal(gestureHandPose(2,0,10000),"grab");
 assert.equal(gestureHandPose(3,0,10000),"grab");
 assert.equal(gestureHandPose(1,0,10000),"point");
 assert.equal(gestureHandPose(0,0,149),"point");
 assert.equal(gestureHandPose(0,0,150),"idle");
});
test("button bitmask survives socket updates and legacy held state",()=>{
 for(const buttons of [0,1,2,3])assert.equal(gestureButtons(buttons,true),buttons);
 assert.equal(gestureButtons(undefined,true),1);
 assert.equal(gestureButtons(undefined,false),0);
 assert.equal(gestureButtons(7,false),0);
 assert.equal(gestureButtons("2",false),0);
});
