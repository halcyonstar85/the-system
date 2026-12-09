import test from "node:test";
import assert from "node:assert/strict";
import {reserveFishingRecord,settleFishingRecord,resourcePending,resourceRecord,createResourceQueue} from "../scripts/shared-resource-uses.mjs";
import {bobberLanding} from "../scripts/fishing-concurrency.mjs";
const empty={period:"once",used:0,pending:null,fishingPending:[]};
test("twelve anglers can reserve a dozen casts; thirteenth cannot",()=>{
 let r=empty;
 for(let i=0;i<12;i++)r=reserveFishingRecord(r,"r"+i,"Actor."+i,12);
 assert.equal(r.used,0);assert.equal(r.fishingPending.length,12);
 assert.throws(()=>reserveFishingRecord(r,"r12","Actor.12",12));
 assert.throws(()=>reserveFishingRecord(r,"other","Actor.0",13));
 for(const i of [4,0,11,2,1,8,3,7,5,6,9,10])r=settleFishingRecord(r,"r"+i,{id:"r"+i,spent:true});
 assert.equal(r.used,12);assert.equal(resourcePending(r),false);
});
test("aborted reservations free capacity, receipts cannot double spend",()=>{
 let r=reserveFishingRecord(empty,"a","Actor.a",2);r=reserveFishingRecord(r,"b","Actor.b",2);
 r=settleFishingRecord(r,"b");assert.equal(r.used,0);
 r=settleFishingRecord(r,"a",{id:"a",spent:true});assert.equal(r.used,1);
 assert.throws(()=>settleFishingRecord(r,"a",{id:"a",spent:true}));
});
test("legacy exclusive fishing reservation migrates without losing its receipt",()=>{
 const r=resourceRecord({getFlag:()=>({"n-x":{used:3,pending:{id:"r",actor:"Actor.a"}}})},{id:"x",profession:"fishing"});
 assert.equal(r.used,3);assert.equal(r.pending,null);assert.equal(r.fishingPending[0].id,"r");
});
test("short serialized writes preserve concurrent claims",async()=>{
 const queue=createResourceQueue();let r=empty;
 await Promise.all(Array.from({length:12},(_,i)=>queue("scene",async()=>{const snapshot=r;await Promise.resolve();r=reserveFishingRecord(snapshot,"r"+i,"Actor."+i,12);})));
 assert.equal(r.fishingPending.length,12);
});
test("bobber offset is within a grid radius and prefers unoccupied water",()=>{
 const c={x:200,y:200},other=[{x:250,y:200}];let i=0;const values=[0,.25,.5,.25];
 const p=bobberLanding(c,100,other,null,()=>values[i++%values.length]);assert.ok(Math.hypot(p.x-c.x,p.y-c.y)<=100);assert.ok(Math.hypot(p.x-other[0].x,p.y-other[0].y)>=22);
 for(let j=0;j<100;j++){const p=bobberLanding({x:1,y:1},100,[],{left:0,top:0,right:200,bottom:200});assert.ok(p.x>=0&&p.y>=0&&Math.hypot(p.x-1,p.y-1)<=100.000001);}
});
