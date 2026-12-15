import test from "node:test";
import assert from "node:assert/strict";
globalThis.Hooks??={once(){},on(){}};
const {renderedGesturePose,gmHandInput}=await import("../scripts/side-gestures.mjs");
test("GM movement stays idle; native token pickup and map pull use distinct poses",()=>{
 assert.equal(renderedGesturePose(true,0,0,1),"idle");
 assert.equal(renderedGesturePose(true,1,0,1),"point");
 assert.equal(renderedGesturePose(true,3,0,1),"pinch");
 assert.equal(renderedGesturePose(true,3,0,1,false,false,true),"grab");
 assert.equal(renderedGesturePose(true,3,0,1,true),"middle");
 assert.equal(renderedGesturePose(true,3,0,1,false,true),"drop");
 assert.equal(renderedGesturePose(false,0,0,1),"point");
 assert.equal(renderedGesturePose(false,2,0,1),"grab");
});
test("GM ping persists through movement until release, token press grips immediately",()=>{
 assert.equal(gmHandInput({leftDown:true,elapsed:10}),0);
 assert.equal(gmHandInput({leftDown:true,elapsed:500}),1);
 assert.equal(gmHandInput({leftDown:true,elapsed:700,moved:true}),1);
 assert.equal(gmHandInput({leftDown:true,elapsed:1400,moved:true}),1);
 assert.equal(gmHandInput({leftDown:false,elapsed:1400,moved:true}),0);
 assert.equal(gmHandInput({leftDown:true,elapsed:1400,moved:true,token:{}}),3);
 assert.equal(gmHandInput({leftDown:true,elapsed:1400,moved:true,shift:true}),2);
 assert.equal(gmHandInput({leftDown:true,token:{}}),3);
 assert.equal(gmHandInput({nativeDrag:true}),3);
 assert.equal(gmHandInput({leftDown:true,shift:true,token:{}}),2);
 assert.equal(gmHandInput({leftDown:false}),0);
});
