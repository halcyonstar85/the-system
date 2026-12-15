import test from "node:test";
import assert from "node:assert/strict";
globalThis.Hooks??={once(){},on(){}};
const {gmGestureButtons,isShiftPullClick,gestureHandPose,releasePlantedCursor}=await import("../scripts/side-gestures.mjs");
test("GM left click points and actual token drag grips until release",()=>{
 assert.equal(gmGestureButtons(1,false,false),1);
 assert.equal(gmGestureButtons(1,false,true),3);
 assert.equal(gestureHandPose(gmGestureButtons(1,false,true),0,1000),"grab");
 assert.equal(gmGestureButtons(0,false,true),3);
 assert.equal(gmGestureButtons(2,false,false),0);
});
test("Shift click uses the player's right-click grab semantics",()=>{
 assert.equal(gmGestureButtons(1,true,false),2);
 assert.equal(gestureHandPose(gmGestureButtons(1,true,false),0,1000),"grab");
 assert.equal(releasePlantedCursor({busy:false},gmGestureButtons(1,true,false),true),false);
 assert.equal(releasePlantedCursor({busy:false},gmGestureButtons(0,true,false),true),true);
 assert.equal(isShiftPullClick({button:0,shiftKey:true}),true);
 for(const event of [{button:0,shiftKey:false},{button:2,shiftKey:true},{button:0,shiftKey:true,altKey:true},{button:0,shiftKey:true,ctrlKey:true},{button:0,shiftKey:true,metaKey:true}])assert.equal(isShiftPullClick(event),false);
});
