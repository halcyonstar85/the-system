import test from "node:test";
import assert from "node:assert/strict";
globalThis.Hooks??={once(){},on(){}};
const {weightedHandSway,springGesture,renderedGesturePose,gmHandFloats}=await import("../scripts/side-gestures.mjs");
test("weighted GM poses have modest, velocity-based sway in either direction",()=>{
 for(const [pose,limit] of [["idle",11],["pinch",5]]){
  const a=weightedHandSway(pose,18,-8,1/60);
  assert.ok(a>0&&a<=limit);
  assert.equal(weightedHandSway(pose,-18,8,1/60),-a);
  assert.ok(Math.abs(weightedHandSway(pose,10000,0,0))<=limit);
  assert.equal(weightedHandSway(pose,0,0,1/60),0);
  assert.ok(Math.abs(weightedHandSway(pose,6,-4,1/30)-weightedHandSway(pose,3,-2,1/60))<1e-9);
 }
 for(const pose of ["point","grab","middle","drop"])assert.equal(weightedHandSway(pose,30,40,1/60),0);
});
test("weighted poses settle at the anchored neutral angle",()=>{
 for(const pose of ["idle","pinch"]){
  let state={value:0,velocity:0};
  let target=weightedHandSway(pose,15,0,1/60);
  for(let n=0;n<120;n++){
   state=springGesture(state.value,state.velocity,target,1/60);
   target*=Math.exp(-12/60);
   if(Math.abs(target)<.08)target=0;
  }
  assert.equal(state.value,0);
  assert.equal(state.velocity,0);
 }
 assert.equal(renderedGesturePose(true,0,0,1),"idle");
 assert.equal(renderedGesturePose(true,3,0,1),"pinch");
});
test("only idle GM hand drifts, respecting motion preference and contact poses",()=>{
 assert.equal(gmHandFloats(true,"gauntlet","idle",false,true),true);
 for(const pose of ["point","grab","pinch","middle","drop"])assert.equal(gmHandFloats(true,"gauntlet",pose,false,true),false);
 assert.equal(gmHandFloats(false,"player","idle",false,true),false);
 assert.equal(gmHandFloats(true,"avatar","idle",false,true),false);
 assert.equal(gmHandFloats(true,"gauntlet","idle",true,true),false);
 assert.equal(gmHandFloats(true,"gauntlet","idle",false,false),false);
 assert.equal(weightedHandSway("idle",1000,0,1/60),11);
 assert.equal(weightedHandSway("pinch",1000,0,1/60),5);
});
