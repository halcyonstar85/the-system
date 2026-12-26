import test from "node:test";
import assert from "node:assert/strict";
import {tileData} from "../scripts/tripwire-rules.mjs";

test("steady pans reuse overlays, distant movement skips trap copies, tile changes invalidate",async()=>{
 const hooks={},frames=[];
 globalThis.Hooks={on:(name,fn)=>hooks[name]=fn,once(){}};
 globalThis.requestAnimationFrame=f=>frames.push(f);
 globalThis.cancelAnimationFrame=()=>{};
 const flush=()=>{while(frames.length)frames.shift()();};
 let nodes=0,reads=0,walks=0,copies=0,offset=0,zoom=1,layer;
 const element=()=>({style:{},append(){},remove(){},addEventListener(){},setAttribute(){}});
 globalThis.document={body:{append:e=>layer=e},createElementNS:()=>{nodes++;return {...element(),lastElementChild:element()};}};
 const tiles=Array.from({length:40},(_,i)=>({...tileData({a:{x:0,y:200+i*100},b:{x:500,y:200+i*100},state:"armed",seen:[],passiveRange:15,passiveDC:12}),id:String(i)}));
 const scene={id:"s",grid:{size:100,distance:5},tokens:[],tiles:{get:id=>tiles.find(t=>t.id===id),[Symbol.iterator](){walks++;return tiles.values();}},getFlag:()=>[]};
 for(const t of tiles)t.parent=scene;
 const gm={id:"gm",isGM:true};
 globalThis.game={user:gm,users:Object.assign([gm],{activeGM:gm})};
 globalThis.canvas={ready:true,scene,tokens:{controlled:[]},stage:{worldTransform:{apply:p=>({x:p.x*zoom+offset,y:p.y*zoom})}},
  app:{canvas:{getBoundingClientRect(){reads++;return {width:800,height:600,left:0,top:0};}}}};
 const clone=globalThis.structuredClone;
 globalThis.structuredClone=value=>{if(Array.isArray(value))copies+=value.length;return clone(value);};
 await import("../scripts/tripwires.mjs?performance");
 hooks.canvasReady();await new Promise(r=>setImmediate(r));flush();
 assert.ok(layer);assert.equal(frames.length,0);
 nodes=reads=walks=copies=0;
 const token={id:"npc",parent:scene,width:1,height:1,x:4000,y:0,actor:{type:"npc",system:{}}};
 for(let i=1;i<=20;i++){
  offset=i;hooks.canvasPan();flush();
  await hooks.moveToken(token,{origin:{x:3900,y:0},destination:token});
 }
 console.log({nodes,reads,walks,copies});
 assert.deepEqual({nodes,reads,walks,copies},{nodes:0,reads:20,walks:0,copies:0});
 assert.match(layer.style.transform,/20px/);
 zoom=2;hooks.canvasPan();flush();assert.ok(nodes>0);
 const previous=nodes;
 hooks.deleteTile(tiles.pop());flush();
 assert.ok(nodes-previous<previous);
 // Moving a trap updates the index. Only its new location can trigger.
 const tile=tiles[0];
 tile.y=5500;hooks.updateTile(tile);
 globalThis.ui={notifications:{warn(){},error:assert.fail}};
 globalThis.ChatMessage={create:async()=>{},getWhisperRecipients:()=>[]};
 const writes=[];
 scene.updateEmbeddedDocuments=async(_,patches)=>patches.map(p=>{
  const current=scene.tiles.get(p._id);
  Object.assign(current.flags["the-system"].tripwire,p["flags.the-system.tripwire"]);
  writes.push(p._id);hooks.updateTile(current);return current;
 });
 const cross=y=>hooks.moveToken(token,{origin:{x:0,y:y-75},destination:{x:0,y:y-25}});
 await cross(200);
 assert.deepEqual(writes,[]);
 await cross(5500);
 assert.deepEqual(writes,["0","0"]);
 await cross(5500);
 assert.equal(writes.length,2);
 hooks.canvasTearDown();
 frames.length=0;canvas.scene={...scene,tiles:[]};
 hooks.canvasReady();await new Promise(r=>setImmediate(r));nodes=0;flush();
 assert.equal(nodes,0);
 hooks.canvasTearDown();
 globalThis.structuredClone=clone;
});
