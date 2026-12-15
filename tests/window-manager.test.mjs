import test from "node:test";
import assert from "node:assert/strict";
globalThis.Hooks={on(){},once(){}};
// The manager installs a browser unload listener at module load.
globalThis.window={addEventListener(){}};
const {raiseOrder,clampWindowPosition}=await import("../scripts/window-manager.mjs");
test("new windows become topmost and selection reorders without duplicates",()=>{let stack=raiseOrder(["sheet","chat"],"inventory");assert.deepEqual(stack,["sheet","chat","inventory"]);stack=raiseOrder(stack,"sheet");assert.deepEqual(stack,["chat","inventory","sheet"]);assert.deepEqual(raiseOrder(stack,"sheet"),stack);});
test("saved coordinates are retained or clamped to the current viewport",()=>{assert.deepEqual(clampWindowPosition({left:220,top:130},400,300,1200,800),{left:220,top:130});assert.deepEqual(clampWindowPosition({left:900,top:700},400,300,800,600),{left:400,top:300});assert.deepEqual(clampWindowPosition({left:-10,top:20},1000,900,800,600),{left:0,top:0});assert.equal(clampWindowPosition(null,400,300,800,600),null);});
