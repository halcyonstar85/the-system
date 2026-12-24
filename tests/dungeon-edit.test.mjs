import test from "node:test";
import assert from "node:assert/strict";
import {adventureFolder,withRoster,updateZone} from "../scripts/dungeon-edit.mjs";
import {dungeonRoster} from "../scripts/dungeon-tracker-ui.mjs";
import {removeManualRoom} from "../scripts/manual-expedition-model.mjs";
import {findImportedExpeditionRoute} from "../scripts/expedition-movement.mjs";
const rooms=[{id:1,x:0,y:0,w:4,h:4},{id:2,x:5,y:0,w:4,h:4}];
const plan={rooms,layout:{width:12,height:12,rooms,paths:[{a:1,b:2,points:[[1,1],[4,2],[6,2]]}]},enemies:[]};
test("import uses only matching Actor folders and reuses adventure directory",async()=>{
 const folders=[{name:"Adventures",type:"Scene"}];
 folders.get=id=>folders.find(f=>f.id===id);
 globalThis.game={folders,actors:new Map()};
 globalThis.Folder={create:async data=>{const f={...data,id:String(folders.length)};folders.push(f);return f}};
 const made=[],f=await adventureFolder("Scree Gate",made);
 assert.equal(made.length,2);assert.equal(f.folder,made[0].id);
 assert.equal(await adventureFolder("Scree Gate",made),f);
});
test("folder roster follows each placed copy, movement, off-roster, defeat and deletion",()=>{
 const actor={type:"npc",folder:{id:"sub"},system:{attributes:{hp:{value:8}}}};
 globalThis.game={actors:new Map([["a",actor]]),folders:new Map([["sub",{folder:"root"}]])};
 const scene={tokens:[]},p={...plan,enemyFolderId:"root"};
 const snapshot=()=>withRoster(p,dungeonRoster(scene,p)).enemies;
 assert.equal(snapshot().length,0);
 for(const id of ["a","b"])scene.tokens.push({id,actorId:"a",actor,getFlag:()=>null,width:1,height:1,x:0,y:0});
 scene.tokens[1].x=600;
 assert.deepEqual(snapshot().map(e=>e.room),[1,2]);
 scene.tokens[0].x=500;
 assert.equal(snapshot()[0].room,2);
 p.excludedPatrols=["b"];assert.equal(snapshot().length,1);
 actor.system.attributes.hp.value=0;assert.equal(dungeonRoster(scene,p)[0].alive,false);
 scene.tokens.shift();assert.equal(snapshot().length,0);
});
test("editing preserves existing route guides, moving updates endpoints and removal clears pending",()=>{
 const layout=updateZone(plan,1,{connections:[2]},rooms[0]);
 assert.deepEqual(layout.paths,plan.layout.paths);
 const moved=updateZone(plan,1,{connections:[2]},{...rooms[0],y:6});
 assert.deepEqual(moved.paths[0].points,[[2,8],[7,2]]);
 const removed=removeManualRoom({...plan,layout:moved,pending:{from:1,to:2}},2);
 assert.equal(removed.pending,null);assert.equal(removed.layout.paths.length,0);
 assert.throws(()=>updateZone(plan,1,{connections:[]},{...rooms[0],x:-2}));
});
test("region movement only accepts native routes ending inside the region",async()=>{
 const dest={...rooms[1],accepts:pos=>pos.x===700};
 const route=await findImportedExpeditionRoute({...plan.layout,paths:[{...plan.layout.paths[0],direct:true}]},{size:100,x:0,y:0},{x:0,y:0,width:1,height:1,elevation:0},1,dest,[],async pts=>pts);
 assert.equal(route.at(-1).x,700);
});
import {readFileSync} from "node:fs";
import {editManualRoom} from "../scripts/manual-expedition.mjs";
test("imported blueprint renders only the live tokens at the selected elevation",()=>{
 const source=readFileSync(new URL("../scripts/expeditions.mjs",import.meta.url),"utf8");
 const render=Function("game","geometry","liveToken","alive",source.slice(source.indexOf("function blueprint("),source.indexOf("function detail("))+";return blueprint")({scenes:new Map()},p=>p.grid,(_,e)=>e.token,()=>true);
 const p={...plan,imported:true,grid:{size:100,x:0,y:0},layout:{...plan.layout,rooms:rooms.map((r,i)=>({...r,elevation:i*10}))},nodes:[],enemies:[0,10].map(elevation=>({token:{x:elevation*50,y:0,width:1,height:1,elevation}}))};
 assert.match(render(p,true,1),/cx="0.5"/);
 assert.doesNotMatch(render(p,true,1),/cx="5.5"/);
 assert.match(render(p,true,2),/cx="5.5"/);
});
test("imported room editor saves narrative and keeps metadata and route guides",async()=>{
 const p={...plan,rooms:[{...rooms[0],stage:2,name:"Before"},rooms[1]]};
 let changes;
 const journal={getFlag:()=>p,update:v=>changes=v};
 await editManualRoom(journal,p,{regions:[]},async(_,html)=>{
  assert.match(html,/NPC dialogue/);
  return {name:"After",dialogue:"Welcome",zone:{...rooms[0],elevation:null},connections:[2]};
 },1);
 const updated=changes["flags.the-system.expedition.rooms"][0];
 assert.equal(updated.stage,2);assert.equal(updated.dialogue,"Welcome");
 assert.deepEqual(changes["flags.the-system.expedition.layout"].paths,plan.layout.paths);
});

import {storedPlan} from "../scripts/dungeon-edit.mjs";
import {openingHTML} from "../scripts/dungeon-tracker-ui.mjs";
import {journalRoomFields} from "../scripts/manual-expedition.mjs";
test("individual roster without folder drives patrol movement and live map, preserving source",()=>{
 const source=readFileSync(new URL("../scripts/expeditions.mjs",import.meta.url),"utf8");
 const token={id:"t",name:"Guard",getFlag:()=>null,actor:{type:"npc",system:{attributes:{hp:{value:3}}}},width:1,height:1,x:0,y:0};
 const scene={tokens:[token]},base={...plan,imported:true,nodes:[],apexRoster:[{tokenId:"t",role:"patrol"}]};
 const p=withRoster(base,dungeonRoster(scene,base));
 const check={kind:"patrol"};
 const moves=Function("activityRoll","dungeonRoster","liveToken","positionRoom","alive","pick",
 source.slice(source.indexOf("function adjacent("),source.indexOf("function nextRoom("))+
 source.slice(source.indexOf("function rosterMoves("),source.indexOf("// Exploration movement"))+";return rosterMoves")(
 ()=>check,dungeonRoster,()=>token,()=>1,()=>true,a=>a[0]);
 assert.deepEqual(moves(scene,p,"Normal",2),[{entity:"placed-t",from:1,to:2}]);
 check.kind="quiet";assert.deepEqual(moves(scene,p,"Normal",2),[]);
 const render=Function("game","geometry","liveToken","alive","esc",source.slice(source.indexOf("function blueprint("),source.indexOf("function detail("))+";return blueprint")({scenes:new Map()},()=>({x:0,y:0,size:100}),()=>token,()=>true,x=>x);
 assert.match(render(p,true),/<title>Guard<\/title><circle cx="0.5"/);
 token.x=500;
 assert.match(render(p,true),/<title>Guard<\/title><circle cx="5.5"/);
 assert.deepEqual(storedPlan(p).enemies,[]);
 const authored={...base,enemies:[{id:"guard",role:"boss",tokenId:"t"}]};
 const override=withRoster(authored,dungeonRoster(scene,authored));
 assert.equal(override.enemies[0].role,"normal");
 assert.deepEqual(storedPlan(override).enemies,authored.enemies);
 assert.deepEqual(withRoster({...authored,apexRoster:[]},[]).enemies,[]);
});
test("encounter separates staging distance from movement",()=>{
 const html=openingHTML({encounter:true,roll:1,distance:90,reaction:6},[]);
 assert.match(html,/Suggested starting separation: 90 ft/);
 assert.match(html,/Patrols move separately/);
});
test("journal review reads narrative without importing computed room occupants",()=>{
 const section=textContent=>({textContent,nextElementSibling:{tagName:"P",textContent:"Edited",querySelectorAll:()=>[]}});
 assert.deepEqual(journalRoomFields({querySelectorAll:()=>[section("Read aloud"),section("Initial creatures")]}),{text:"Edited"});
});
