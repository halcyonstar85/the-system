import test from "node:test";
import assert from "node:assert/strict";
import {placementPoint,scenePlacementBounds} from "../scripts/map-placement.mjs";
const bounds={left:100,top:200,right:900,bottom:1000,grid:100,gridType:1};
test("square placement snaps relative to padded scene origin",()=>{assert.deepEqual(placementPoint({x:269,y:368},{...bounds,width:100,height:100}),{x:200,y:300});});
test("large pool centers correctly and respects scene bounds",()=>{assert.deepEqual(placementPoint({x:400,y:500},{...bounds,width:200,height:200}),{x:300,y:400});assert.equal(placementPoint({x:850,y:950},{...bounds,width:200,height:200}),null);});
test("shift and gridless placement do not snap",()=>{for(const opts of [{free:true},{gridType:0}])assert.deepEqual(placementPoint({x:278,y:366},{...bounds,width:100,height:100,...opts}),{x:228,y:316});});
test("padded scene bounds",()=>{assert.deepEqual(scenePlacementBounds({dimensions:{sceneX:100,sceneY:200,sceneWidth:800,sceneHeight:800},grid:{size:100,type:1}}),bounds);});
