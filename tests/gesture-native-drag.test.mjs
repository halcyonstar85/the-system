import test from "node:test";
import assert from "node:assert/strict";
globalThis.Hooks??={once(){},on(){}};
const {gmGestureButtons,nativeTokenGestureDrag,gestureHandPose}=await import("../scripts/side-gestures.mjs");
test("native token drag takes precedence over absent browser button state",()=>{
 for(const b of [0,1,2,3])assert.equal(gestureHandPose(gmGestureButtons(b,false,true),0,1000),"grab");
 assert.equal(gmGestureButtons(0,false,false),0);
 assert.equal(gmGestureButtons(1,false,false),1);
 assert.equal(gmGestureButtons(1,true,false),2);
});
test("v14 native drag and original-token preview are authoritative",()=>{
 assert.equal(nativeTokenGestureDrag({_draggedToken:{}},null,null),true);
 assert.equal(nativeTokenGestureDrag({preview:{children:[{_original:{document:{documentName:"Token"}}}]}},null,null),true);
 assert.equal(nativeTokenGestureDrag({preview:{children:[{document:{documentName:"Token"}}]}},null,null),false);
 assert.equal(nativeTokenGestureDrag({},null,null),false);
});
