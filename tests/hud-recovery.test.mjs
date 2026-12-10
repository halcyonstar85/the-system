import test from "node:test";
import assert from "node:assert/strict";
globalThis.Hooks??={once(){},on(){}};
const {connectedHUDControl}=await import("../scripts/floating-hud.mjs");
test("HUD lookup prefers the connected native application and recovers from a stale reference",()=>{
 const selector="#scene-controls, #controls";
 const live={isConnected:true,matches:s=>s===selector},stale={isConnected:false,matches:()=>true},doc={querySelector:()=>live};
 assert.equal(connectedHUDControl(live,selector,doc),live);
 assert.equal(connectedHUDControl(stale,selector,doc),live);
 assert.equal(connectedHUDControl(null,selector,doc),live);
 assert.equal(connectedHUDControl({isConnected:true,matches:()=>false,querySelector:()=>live},selector,doc),live);
 assert.equal(connectedHUDControl(stale,selector,{querySelector:()=>stale}),null);
});
