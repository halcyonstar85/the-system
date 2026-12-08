import test from "node:test";
import assert from "node:assert/strict";
import {tileBounds,tileCenter,tileContains,mapObjectBounds,mapToClient,clientToMap} from "../scripts/map-geometry.mjs";
import {corpseScreenRect} from "../scripts/party-search-position.mjs";
import {hitGatherNode} from "../scripts/gathering-ui.mjs";
import {stationFootprintHit} from "../scripts/station-interaction.mjs";
const tile={documentName:"Tile",x:500,y:400,width:100,height:80,anchorX:.5,anchorY:.5};
test("center-anchored tiles have the entire pixel footprint, not a shifted grid footprint",()=>{
 assert.deepEqual(tileBounds(tile),{x:450,y:360,width:100,height:80});
 assert.deepEqual(tileCenter(tile),{x:500,y:400});
 assert.deepEqual(mapObjectBounds({document:tile,x:500,y:400},100),{x:450,y:360,width:100,height:80});
 for(const point of [{x:451,y:361},{x:549,y:361},{x:451,y:439},{x:549,y:439},{x:500,y:400}]){
  assert.equal(tileContains(tile,point),true);
  assert.equal(stationFootprintHit(point,tile),true);
  assert.equal(hitGatherNode(point,[{id:"node",tileId:"t",x:550,y:440}],()=>tile).id,"node");
 }
 assert.equal(tileContains(tile,{x:551,y:441}),false);
});
test("custom rotation and anchor",()=>{
 const t={...tile,width:100,height:40,rotation:90};
 assert.equal(tileContains(t,{x:519,y:449}),true);
 assert.equal(tileContains(t,{x:549,y:419}),false);
});
test("native shape is authoritative",()=>{
 const t={...tile,shape:{bounds:{x:100,y:200,width:60,height:70},center:{x:130,y:235},testPoint:p=>p.x>=100&&p.x<=160&&p.y>=200&&p.y<=270}};
 assert.deepEqual(tileBounds(t),{x:100,y:200,width:60,height:70});
 assert.deepEqual(tileCenter(t),{x:130,y:235});
 assert.equal(tileContains(t,{x:101,y:201}),true);
 assert.equal(tileContains(t,{x:500,y:400}),false);
});
test("pixel projection and click conversion agree with scaled canvas DOM",()=>{
 const matrix={apply:p=>({x:p.x*2+30,y:p.y*2-40}),applyInverse:p=>({x:(p.x-30)/2,y:(p.y+40)/2})};
 const canvas={stage:{worldTransform:matrix},scene:{grid:{size:100}},app:{renderer:{screen:{width:1000,height:800}}},clientCoordinatesFromCanvas:()=>({x:99999,y:99999}),canvasCoordinatesFromClient:()=>({x:99999,y:99999})};
 const view={getBoundingClientRect:()=>({left:20,top:10,width:500,height:400})};
 const p={x:500,y:400},screen=mapToClient(canvas,p,view);
 assert.deepEqual(screen,{x:535,y:390});
 assert.deepEqual(clientToMap(canvas,screen,view),p);
 assert.deepEqual(corpseScreenRect(canvas,{document:tile},view),{left:485,top:350,right:585,bottom:430});
});
