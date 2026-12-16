import test from "node:test";
import assert from "node:assert/strict";
import {inventoryAvailabilityCheck,inventoryAvailable,inventoryView} from "../scripts/inventory-storage.mjs";
const ID="the-system";
test("list availability computes one snapshot per scan, preserves packed/potion restrictions, and never reuses it across scans",()=>{
 const a={type:"character",flags:{[ID]:{inventoryInitialized:true}},items:[],system:{abilities:{str:{mod:0}}}};
 const make=(id,type,loc)=>({_id:id,type,name:id,actor:a,system:{quantity:1},flags:{[ID]:{inventoryLocation:loc}}});
 const prepared=make("sword","weapon","prepared"),packed=make("spare","weapon","packed"),spell=make("spell","spell","packed"),potion=make("potion","consumable","packed");potion.system.type={value:"potion"};a.items=[prepared,packed,spell,potion];
 let builds=0;const check=inventoryAvailabilityCheck(a,actor=>{builds++;return inventoryView(actor);});
 assert.equal(check(spell),true);assert.equal(builds,0);
 for(let n=0;n<20;n++)for(const i of a.items)assert.equal(check(i),inventoryAvailable(i));
 assert.equal(builds,1);assert.equal(check(packed),false);assert.equal(check(potion),false);
 packed.flags[ID].inventoryLocation="prepared";const next=inventoryAvailabilityCheck(a);
 assert.equal(next(packed),true);assert.equal(inventoryAvailable(packed),true);
});
