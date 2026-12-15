import test from "node:test";
import assert from "node:assert/strict";
globalThis.Hooks??={once(){},on(){}};
const {allowedDropGesture,gestureHandPose,nextSpecialGesture}=await import("../scripts/side-gestures.mjs");
test("drop is GM-only and persists across movement and clicks",()=>{
 assert.equal(allowedDropGesture({isGM:false},true),false);
 assert.equal(allowedDropGesture({isGM:true},true),true);
 for(const b of [0,1,2,3])assert.equal(gestureHandPose(b,0,1000,false,true),"drop");
});
test("switching special gestures preserves the original X activation",()=>{
 const a=nextSpecialGesture(false,null,false,"drop");
 const b=nextSpecialGesture(true,a.mode,a.started,"middle");
 assert.equal(nextSpecialGesture(true,b.mode,b.started,"middle").stop,true);
 const c=nextSpecialGesture(true,null,false,"drop");
 assert.deepEqual(nextSpecialGesture(true,c.mode,c.started,"drop"),{mode:null,started:false,stop:false});
});
