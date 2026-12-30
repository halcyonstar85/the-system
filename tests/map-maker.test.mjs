import test from "node:test";
import assert from "node:assert/strict";
import {existsSync,readFileSync} from "node:fs";
import {checkMapPlan,bundledCreatures,mapStorage} from "../scripts/map-maker.mjs";
import {sceneData} from "../scripts/map-maker-builder.mjs";
import {furnish,FILL} from "../scripts/map-maker-furnish.mjs";
const art=new URL("../assets/dungeon-maker/pieces/",import.meta.url),library=JSON.parse(readFileSync(new URL("library.json",art)));
globalThis.CONST={EDGE_SENSE_TYPES:{NONE:0},WALL_DOOR_TYPES:{DOOR:1},WALL_DOOR_STATES:{LOCKED:2,CLOSED:0},GRID_TYPES:{SQUARE:1}};
const W=20,H=16,rows=Array.from({length:H},(_,y)=>Array.from({length:W},(_,x)=>x>1&&x<18&&y>1&&y<14?"a":".").join(""));
const plan={name:"Test",biome:"facility",size:72,width:W,height:H,rows,rooms:[{key:"a",name:"Room",use:"lab",x:2,y:2,w:16,h:12}],doors:[],clutter:true,set:[]};
test("a plan must fit the adventure's grid",()=>{
 assert.equal(checkMapPlan(plan,{width:W,height:H}),plan);
 assert.throws(()=>checkMapPlan(plan,{width:W+1,height:H}),/adventure needs/);
 assert.throws(()=>checkMapPlan({...plan,rows:rows.slice(1)},{width:W,height:H}),/rows/);
 assert.throws(()=>checkMapPlan({...plan,size:5000},{width:W,height:H}),/pixels/);
});
test("a plan becomes a furnished scene the importer accepts",()=>{
 const data=sceneData(plan,furnish(plan,library,7),library,"map.webp","art","Named");
 assert.equal(data.name,"Named");assert.equal(data.width/data.grid.size,W);assert.equal(data.grid.distance,5);assert.equal(data.levels.length,1);
 assert(data.walls.length>3&&data.tiles.length>5);
 for(const tile of data.tiles)assert(existsSync(new URL(tile.texture.src.slice(4),art)),tile.texture.src);
});
test("every picture in the library is there",()=>{
 for(const name of [...Object.keys(library.pieces),...Object.values(library.looks??{}).flat(),...["floor-concrete","wall-concrete","floor-tiles","floor-public"]])assert(existsSync(new URL(name+".webp",art)),name);
 for(const name of Object.values(FILL).flat(2))assert(library.pieces[name],name);
});
test("creatures inside a file become importer rows",()=>{
 const wolf={name:"Test Wolf",type:"npc",system:{details:{cr:.25,type:{value:"beast"}}}};
 assert.deepEqual(bundledCreatures(undefined),[]);
 const [row]=bundledCreatures([wolf]);assert.equal(row.cr,.25);assert.equal(row.type,"beast");assert.equal(row.data,wolf);
 assert.throws(()=>bundledCreatures([{...wolf,type:"character"}]),/npc/);
});
test("map pictures go to the world folder, or to the Forge library",()=>{
 globalThis.game={world:{id:"w"}};assert.deepEqual(mapStorage(),{source:"data",folder:"worlds/w/the-system-maps"});
 globalThis.ForgeVTT={usingTheForge:true};assert.equal(mapStorage().source,"forgevtt");delete globalThis.ForgeVTT;
});
