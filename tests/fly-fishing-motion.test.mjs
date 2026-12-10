import test from "node:test";
import assert from "node:assert/strict";
import {flyFlight,flyLanding,flySearching,validFlyLanding,flyLineGeometry,flyLinePath,FLY_CYCLE} from "../scripts/fly-fishing-motion.mjs";
test("phase-driven casts remain continuous, bounded and couple ripples to height",()=>{
 const grid=100,frames=Array.from({length:1000},(_,i)=>flyFlight(i*16,grid));
 for(let i=1;i<frames.length;i++){const a=frames[i-1],b=frames[i];assert.ok(Math.hypot(b.x,b.y)<=115+1e-8);assert.ok(Math.hypot(b.x-a.x,b.y-a.y)<5);assert.ok(Math.abs(b.sweep-a.sweep)<.12);assert.ok(Math.abs(b.lift-a.lift)<3);if(b.lift>=grid*.075)assert.equal(b.ripple,0);}
 const turnover=flyFlight(FLY_CYCLE*.32,grid),touch=flyFlight(FLY_CYCLE*.72,grid);
 assert.ok(turnover.loop>.99);assert.equal(turnover.ripple,0);assert.equal(touch.loop,0);assert.ok(touch.ripple>.9);
 assert.equal(flyFlight(FLY_CYCLE,grid).phase,0);
});
test("loop nose overshoots the fly and joins with a continuous tangent",()=>{
 const tip={x:0,y:0},fly={x:100,y:0},g=flyLineGeometry(tip,fly,0,1,100);
 assert.ok(g.nose.x>fly.x);assert.ok(g.cp4.x>fly.x);assert.ok(Math.abs(g.cp2.x+g.cp3.x-2*g.nose.x)<1e-8);assert.ok(Math.abs(g.cp2.y+g.cp3.y-2*g.nose.y)<1e-8);
 assert.match(flyLinePath(tip,fly,0,1,100),/^M 0\.00 0\.00 C .* C .*100\.00 0\.00$/);
 const flat=flyLineGeometry(tip,fly,0,0,100);assert.equal(flat.nose.x,50);assert.equal(flat.nose.y,0);
 assert.ok(!/NaN|Infinity/.test(flyLinePath(tip,tip,0,1,100)));
});
test("motion follows the caster's heading",()=>{for(let i=0;i<100;i++){const a=flyFlight(i*40,100,{x:1,y:0}),b=flyFlight(i*40,100,{x:0,y:1});assert.ok(Math.abs(a.x-b.y)<1e-8);assert.ok(Math.abs(a.y+b.x)<1e-8);assert.equal(a.sweep,b.sweep);}});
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
