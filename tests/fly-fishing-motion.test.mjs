import test from "node:test";
import assert from "node:assert/strict";
import {flyFlight,flyLanding,flySearching,validFlyLanding,FLY_SWEEP} from "../scripts/fly-fishing-motion.mjs";
test("wide coupled sweeps, varying forward travel and brief deliberate pauses",()=>{
 const grid=100,frames=Array.from({length:500},(_,i)=>flyFlight(i*10,grid));
 assert.ok(Math.max(...frames.map(f=>f.y))>=grid);assert.ok(Math.min(...frames.map(f=>f.y))<=-grid);
 assert.ok(Math.max(...frames.map(f=>f.x))>=grid*.7);assert.ok(Math.min(...frames.map(f=>f.x))<=-grid*.7);
 assert.ok(Math.max(...frames.map(f=>f.sweep))>1.3);assert.equal(FLY_SWEEP,1.4);
 for(let i=1;i<frames.length;i++){const a=frames[i-1],b=frames[i];assert.ok((b.y-a.y)*(b.sweep-a.sweep)>=-1e-9);assert.ok(Math.hypot(b.x,b.y)<=115+1e-8);}
 assert.ok(frames.some((f,i)=>i>0&&!f.moving&&f.y===frames[i-1].y&&f.x===frames[i-1].x));
});
test("whip axis rotates with caster-to-water heading",()=>{for(let i=0;i<200;i++){const a=flyFlight(i*20,100,{x:1,y:0}),b=flyFlight(i*20,100,{x:0,y:1});assert.ok(Math.abs(a.x-b.y)<1e-9);assert.ok(Math.abs(a.y+b.x)<1e-9);assert.equal(a.sweep,b.sweep);}});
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
