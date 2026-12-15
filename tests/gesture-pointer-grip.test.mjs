import test from "node:test";
import assert from "node:assert/strict";
globalThis.Hooks??={once(){},on(){}};
const {tokenAtGesturePress,shouldLatchTokenGrip}=await import("../scripts/side-gestures.mjs");
const token={bounds:{x:100,y:100,width:50,height:50},isVisible:true};
test("token press hit-test works without hover or drag callbacks",()=>{
 assert.equal(tokenAtGesturePress({placeables:[token]},{x:120,y:120}),token);
 assert.equal(tokenAtGesturePress({placeables:[token]},{x:200,y:200}),null);
 assert.equal(tokenAtGesturePress({active:false,placeables:[token]},{x:120,y:120}),null);
 assert.equal(tokenAtGesturePress({placeables:[{...token,isPreview:true}]},{x:120,y:120}),null);
});
test("physical left drag latches only after genuine motion",()=>{
 const p={x:100,y:100};
 assert.equal(shouldLatchTokenGrip(token,p,{buttons:1,clientX:104,clientY:100}),true);
 assert.equal(shouldLatchTokenGrip(token,p,{buttons:1,clientX:102,clientY:100}),false);
 assert.equal(shouldLatchTokenGrip(token,p,{buttons:0,clientX:120,clientY:100}),false);
 assert.equal(shouldLatchTokenGrip(null,p,{buttons:1,clientX:120,clientY:100}),false);
});
