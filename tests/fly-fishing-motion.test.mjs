import test from "node:test";
import assert from "node:assert/strict";
import {flyFlight,flyLanding,flySearching,validFlyLanding,FLY_SWEEP} from "../scripts/fly-fishing-motion.mjs";
test("wide sweep and lure travels at least a grid square in every direction",()=>{
 const grid=100,frames=Array.from({length:300},(_,i)=>flyFlight(i*20,grid));
 for(const axis of ["x","y"]){assert.ok(Math.max(...frames.map(f=>f[axis]))>=grid);assert.ok(Math.min(...frames.map(f=>f[axis]))<=-grid);}
 assert.ok(Math.max(...frames.map(f=>f.sweep))>1.3);assert.equal(FLY_SWEEP,1.4);
});
test("lure motion scales in map units and stays inside scene bounds",()=>{
 const center={x:500,y:500},a=flyLanding(center,900,100),b=flyLanding(center,900,200);
 assert.ok(Math.abs((a.x-center.x)*2-(b.x-center.x))<1e-8);
 assert.ok(validFlyLanding(center,a,100));assert.equal(validFlyLanding(center,{x:900,y:900},100),false);
 const c=flyLanding({x:10,y:10},1800,100,{left:0,top:0,right:50,bottom:50});assert.ok(c.x>=0&&c.x<=50&&c.y>=0&&c.y<=50);
});
test("hooked fly fishing never resumes false casts",()=>{
 assert.equal(flySearching({ability:"dex",mode:"cast"}),true);
 assert.equal(flySearching({ability:"dex",mode:"line"}),true);
 assert.equal(flySearching({ability:"dex",mode:"line",hookPoint:{x:1,y:2}}),false);
 assert.equal(flySearching({ability:"dex",mode:"retrieve"}),false);
 assert.equal(flySearching({ability:"wis",mode:"line"}),false);
});
