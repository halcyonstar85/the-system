import test from "node:test";
import assert from "node:assert/strict";
globalThis.Hooks??={once(){},on(){}};
const {releasePlantedCursor,gestureHandPose}=await import("../scripts/side-gestures.mjs");
test("a camera pull keeps the virtual cursor planted through pan and button hold",()=>{
 assert.equal(releasePlantedCursor(null,0,true),false);
 assert.equal(releasePlantedCursor({busy:true},0,true),false);
 assert.equal(releasePlantedCursor({busy:false},2,true),false);
 assert.equal(releasePlantedCursor({busy:false},0,false),false);
 assert.equal(releasePlantedCursor({busy:false},0,true),true);
});
test("right click retains the grabbing pose",()=>{
 assert.equal(gestureHandPose(2,-Infinity,10000),"grab");
 assert.equal(gestureHandPose(3,-Infinity,10000),"grab");
});
