import test from "node:test";
import assert from "node:assert/strict";
import {manualExpedition, updateManualRoom, removeManualRoom, trackedTokenIds} from "../scripts/manual-expedition-model.mjs";
import {roomAtPoint, sameRoomResources, tokenOrigin} from "../scripts/dungeon-turn-rules.mjs";
import {rectangleFromCorners} from "../scripts/map-placement.mjs";

const scene={id:"map",name:"Training Portal",grid:{size:80},regions:new Map(),tokens:new Map()};
const room=(regionId,name,connections=[])=>({regionId,name,connections});
const withRoom=(p,id,data)=>({...p,...updateManualRoom(p,id,data)});

test("manual setup starts paused, gives rooms stable IDs, and only links their Regions",()=>{
 let plan=manualExpedition(scene,"dungeon");
 assert.equal(plan.status,"paused");
 assert.deepEqual(plan.tracker,{manualTurns:false,manualSearch:true,confirmUnready:false,worldClock:false});
 assert.equal(plan.sceneId,scene.id);
 plan=withRoom(plan,null,room("gate","Gate"));
 plan=withRoom(plan,null,room("camp","Camp",[1]));
 assert.deepEqual(plan.layout.paths,[{a:2,b:1}]);
 assert.throws(()=>updateManualRoom(plan,null,room("camp","Duplicate")),/already/);
 plan=withRoom(plan,2,room("camp-new","Camp Rebuilt",[1,1,9]));
 assert.deepEqual(plan.layout.rooms,[{id:1,regionId:"gate"},{id:2,regionId:"camp-new"}]);
 assert.deepEqual(plan.layout.paths,[{a:2,b:1}]);
 plan={...plan,cleared:[1],...removeManualRoom({...plan,cleared:[1]},1)};
 assert.equal(plan.partyRoom,null);
 assert.deepEqual(plan.cleared,[]);
 assert.deepEqual(plan.layout.paths,[]);
 plan=withRoom(plan,null,room("bridge","Bridge"));
 assert.deepEqual(plan.rooms.map(row=>row.id),[2,3]);
});

test("live Region shapes and floors determine token position and resource discoveries",()=>{
 const map={...scene,regions:new Map()};
 map.regions.set("outer",{area:10000,levels:new Set(["base"]),testPoint:p=>p.elevation===0&&p.x>=0&&p.x<100&&p.y>=0&&p.y<100});
 map.regions.set("inner",{area:400,levels:new Set(["base"]),testPoint:p=>p.elevation===0&&p.x<20&&p.y<20&&p.x+p.y>8});
 map.regions.set("upper",{area:10000,levels:new Set(["upper"]),testPoint:p=>p.elevation>=10&&p.elevation<20&&p.x<100&&p.y<100});
 let plan=manualExpedition(map,"dungeon");
 plan=withRoom(plan,null,room("outer","Entrance"));
 plan=withRoom(plan,null,room("inner","Alcove"));
 plan=withRoom(plan,null,room("upper","Gallery"));
 const base={x:10,y:10,elevation:0,level:"base"};
 assert.equal(roomAtPoint(plan,base,map),2);
 assert.equal(roomAtPoint(plan,{...base,x:3,y:3},map),1);
 assert.equal(roomAtPoint(plan,{...base,level:"upper"},map),null);
 assert.equal(roomAtPoint(plan,{...base,elevation:11,level:"upper"},map),3);
 assert.deepEqual(tokenOrigin({parent:map,x:0,y:0,width:1,height:2,level:"base"},plan),{x:40,y:80,elevation:0,level:"base"});
 const node=(id,x,y)=>({id,x,y,profession:"harvesting",elevation:0});
 const nodes=[node("inside",11,12),node("outside",35,35),node("other-level",12,13)];
 const found=sameRoomResources(nodes,{plan,scene:map,origin:base,nodeLevels:n=>[n.id==="other-level"?"upper":"base"]});
 assert.deepEqual(found.map(n=>n.id),["inside"]);
 map.regions.delete("inner");
 assert.equal(roomAtPoint(plan,base,map),1);
});

test("a selected roster excludes hidden, missing, and draft tokens",()=>{
 const actor={type:"character",getFlag:()=>false};
 const tokens=new Map([["pc",{actor}],["hidden",{actor,hidden:true}],["draft",{actor:{...actor,getFlag:()=>true}}]]);
 const plan=manualExpedition(scene,"dungeon");
 assert.equal(trackedTokenIds(plan,{tokens}),null);
 assert.deepEqual(trackedTokenIds({...plan,partyTokenIds:["pc","hidden","missing","draft"]},{tokens}),["pc"]);
 assert.deepEqual(trackedTokenIds({...plan,partyTokenIds:[]},{tokens}),[]);
});

test("opposite corners can be drawn in either order",()=>{
 assert.deepEqual(rectangleFromCorners({x:80,y:240},{x:20,y:40}),{x:20,y:40,width:60,height:200});
 assert.equal(rectangleFromCorners({x:20,y:40},{x:20,y:90}),null);
});

test("scene linking reuses a private tracker journal after an interrupted save",async()=>{
 const {attachManualExpedition}=await import("../scripts/manual-expedition.mjs");
 const previous={game:globalThis.game,foundry:globalThis.foundry,JournalEntry:globalThis.JournalEntry,CONST:globalThis.CONST};
 const journal=new Map();
 let link=null,fail=true,creates=0;
 const target={id:"scene",name:"Training",getFlag:()=>link,setFlag:async(_scope,_key,id)=>{
  if(fail){fail=false;throw Error("Link interrupted");}
  link=id;
 }};
 globalThis.game={journal:{get:id=>journal.get(id),[Symbol.iterator]:()=>journal.values()}};
 globalThis.foundry={utils:{randomID:()=>"dungeon"}};
 globalThis.CONST={DOCUMENT_OWNERSHIP_LEVELS:{NONE:0}};
 globalThis.JournalEntry={create:async data=>{
  creates++;
  assert.equal(data.ownership.default,0);
  const entry={id:"journal",getFlag:(scope,key)=>data.flags[scope][key]};
  journal.set(entry.id,entry);
  return entry;
 }};
 try{
  await assert.rejects(attachManualExpedition(target),/Link interrupted/);
  assert.equal(link,null);
  assert.equal((await attachManualExpedition(target)).id,"journal");
  assert.equal((await attachManualExpedition(target)).id,"journal");
  assert.equal(creates,1);
 }finally{
  Object.assign(globalThis,previous);
 }
});
