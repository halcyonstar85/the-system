import test from "node:test";
import assert from "node:assert/strict";
import {findExpeditionRoute,findImportedExpeditionRoute,expeditionDestinationFree} from "../scripts/expedition-movement.mjs";
const grid={size:100,x:800,y:600};
const west={id:1,x:1,y:8,w:13,h:8,elevation:0},east={id:2,x:14,y:4,w:15,h:17,elevation:0};
const layout={width:30,height:23,rooms:[west,east],paths:[{a:1,b:2,points:[[11,11],[13,11],[15,11],[19,10]]}]};
const wolf={x:2900,y:1400,width:2,height:2,elevation:0,level:"ground",id:"apex"};
test("imported reverse patrol follows authored trail on the padded map and keeps a large footprint free",async()=>{
 let requested;const occupant={...wolf,x:1900,y:1700,id:"party"};
 const route=await findImportedExpeditionRoute(layout,grid,wolf,2,west,[occupant],async waypoints=>{requested=waypoints;return waypoints;});
 assert.ok(route?.length);
 assert.deepEqual(requested[0],{x:2900,y:1400,elevation:0,level:"ground"});
 assert.deepEqual(requested.slice(1,4).map(({x,y})=>[x,y]),[[2700,1600],[2300,1700],[2100,1700]]);
 assert.ok(expeditionDestinationFree(grid,wolf,route.at(-1),west,[occupant]));
 assert.notDeepEqual([route.at(-1).x,route.at(-1).y],[occupant.x,occupant.y]);
});
test("partial native paths are not used; retry an alternate destination and allow compressed collinear guides",async()=>{
 let count=0;
 const route=await findImportedExpeditionRoute(layout,grid,wolf,2,west,[],async wp=>{
  count++;
  if(count===1)return wp.slice(0,-1);
  return wp.filter((_,i)=>i!==3); // 15,11 → 13,11 → 11,11 can be collinear depending on goal
 });
 assert.ok(route);assert.ok(count>=2);
 assert.ok(expeditionDestinationFree(grid,wolf,route.at(-1),west,[]));
});
test("blocked paths, invalid guide traversal, unsupported or unconnected floors fail without a teleport",async()=>{
 assert.equal(await findImportedExpeditionRoute(layout,grid,wolf,2,west,[],async w=>w.slice(0,1)),null);
 assert.equal(await findImportedExpeditionRoute(layout,grid,wolf,2,west,[],async w=>[w[0],w.at(-1)]),null);
 assert.equal(await findImportedExpeditionRoute(layout,grid,{...wolf,elevation:10},2,west,[],async w=>w),null);
 assert.equal(await findImportedExpeditionRoute({...layout,paths:[{...layout.paths[0],patrol:false}]},grid,wolf,2,west,[],async w=>w),null);
});
test("occupied room prevents pathfinding; occupants on a different elevation do not block arrival",async()=>{
 const covering={x:900,y:1400,width:13,height:8,elevation:0};
 assert.equal(await findImportedExpeditionRoute(layout,grid,wolf,2,west,[covering],async()=>{throw Error("must not search");}),null);
 const route=await findImportedExpeditionRoute(layout,grid,wolf,2,west,[{...covering,elevation:10}],async w=>w);
 assert.ok(route);
});
test("generated layout retains a corridor route for the existing token",()=>{
 const cells=[];for(let x=0;x<8;x++)for(let y=0;y<3;y++)cells.push(x+","+y);
 const r=findExpeditionRoute({cells},{size:100,x:0,y:0},{x:0,y:0,width:2,height:2},{x:5,y:0,w:3,h:3},[]);
 assert.ok(r);assert.equal(r.at(-1).x,500);
});
