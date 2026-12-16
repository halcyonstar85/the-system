import test from "node:test";
import assert from "node:assert/strict";
import {installResourceMarkers} from "../scripts/resource-markers.mjs";
test("pan-only work skips resource enumeration and actor state; full refresh wins when coalesced",()=>{
 const hooks=new Map(),frames=new Map();let seq=0,scans=0,states=0,used=0,visibility=0;
 globalThis.Hooks={on:(name,fn)=>hooks.set(name,fn)};
 globalThis.requestAnimationFrame=fn=>{frames.set(++seq,fn);return seq;};globalThis.cancelAnimationFrame=id=>frames.delete(id);
 const flush=()=>{const pending=[...frames.values()];frames.clear();for(const fn of pending)fn();};
 const actor={uuid:"actor",type:"character",isOwner:true};
 const token={actor,document:{hidden:false},center:{x:10,y:10},visible:true};
 globalThis.game={user:{isGM:false,character:actor}};
 globalThis.canvas={ready:true,scene:{id:"scene",grid:{size:100},getFlag:()=>[]},tokens:{controlled:[token],placeables:[token]},visibility:{tokenVision:true,testVisibility(){visibility++;return true;}}};
 installResourceMarkers({nodes(){scans++;return [];},state(){states++;return {};},used(){used++;return 0;},corpseAvailable:()=>false});
 flush();assert.equal(scans,1);assert.equal(states,0);assert.equal(visibility,0);
 for(let n=0;n<100;n++){hooks.get("canvasPan")();flush();}
 assert.equal(scans,1);assert.equal(states,0);assert.equal(used,0);
 hooks.get("canvasPan")();hooks.get("updateTile")();flush();assert.equal(scans,2);
 hooks.get("canvasTearDown")();assert.equal(frames.size,0);
});
