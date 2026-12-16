import test from "node:test";
import assert from "node:assert/strict";
import {bagData,backpackCapacity,backpackSwapPlan,inventoryView,DEFAULT_PACKING_SECONDS} from "../scripts/inventory-storage.mjs";
import {guaranteedCorpseItems} from "../scripts/corpse-loot.mjs";
const ID="the-system";
const bag=(id,rank=0,flags={},profession=null)=>{const row=bagData(rank,profession);return {...row,_id:id,flags:{[ID]:{...row.flags[ID],...flags}}};};
const starter=()=>({...bag("base",0,{inventoryBaseBackpack:true,inventoryBagEquipped:true}),name:"Base Backpack"});
const item=(id,loc="prepared")=>({_id:id,name:id,type:"weapon",system:{quantity:1},flags:{[ID]:{inventoryLocation:loc}}});
const actor=items=>({items,system:{abilities:{str:{mod:1}}}});
const apply=(a,p)=>{for(const patch of p.patches){const i=a.items.find(i=>i._id===patch._id);for(const [key,value] of Object.entries(patch))if(key!=="_id")i.flags[ID][key.split(".").at(-1)]=value;}};
test("legacy starter capacity, tier upgrades and packing default",()=>{
 assert.equal(inventoryView(actor([starter()])).zones.get("prepared").capacity,12);
 assert.equal(backpackCapacity(bag("common")),16);assert.equal(backpackCapacity(bag("uncommon",1)),18);assert.equal(DEFAULT_PACKING_SECONDS,15);
});
test("full primary and full packed bag can swap without item loss",()=>{
 const a=actor([starter(),...Array.from({length:12},(_,n)=>item("i"+n)),...Array.from({length:29},(_,n)=>item("p"+n,"packed")),bag("upgrade",1,{inventoryLocation:"packed",inventorySlotPosition:29})]);
 const count=a.items.length;apply(a,backpackSwapPlan(a,"upgrade"));const v=inventoryView(a);
 assert.equal(v.base._id,"upgrade");assert.equal(v.zones.get("prepared").used,12);assert.equal(v.zones.get("prepared").capacity,18);assert.equal(v.where.get("base"),"packed");assert.equal(v.zones.get("packed").used,30);assert.deepEqual(v.overflow,[]);assert.equal(a.items.length,count);
});
test("primary swap retains contents and old bag's source position",()=>{
 const a=actor([starter(),item("sword"),bag("upgrade",0,{inventoryLocation:"prepared",inventorySlotPosition:3})]);apply(a,backpackSwapPlan(a,"upgrade"));const v=inventoryView(a);
 assert.equal(v.where.get("sword"),"prepared");assert.equal(v.where.get("base"),"prepared");assert.equal(a.items[0].flags[ID].inventorySlotPosition,3);assert.equal(backpackCapacity(a.items[0]),12);
});
test("insufficient capacity and profession bags are rejected before changes",()=>{
 const a=actor([bag("big",1,{inventoryBaseBackpack:true,inventoryBagEquipped:true,inventoryStarterBackpack:false}),...Array.from({length:17},(_,n)=>item("i"+n)),bag("small",0,{inventoryLocation:"packed"}),bag("fish",0,{inventoryLocation:"packed"},"fishing")]);
 const before=JSON.stringify(a);assert.throws(()=>backpackSwapPlan(a,"small"),/too small/);assert.throws(()=>backpackSwapPlan(a,"fish"),/general-purpose/);assert.equal(JSON.stringify(a),before);
});
test("carried NPC gear drops with exact quantity and metadata; features and natural attacks do not",()=>{
 const sword={...item("sword"),system:{quantity:1,type:{value:"martialM",baseItem:"longsword"},equipped:true,attuned:true,damage:{base:{number:2,denomination:8}}}};
 const potions={...item("potions"),type:"consumable",system:{quantity:3}};
 const claw={...item("claw"),system:{quantity:1,type:{value:"natural"}}};
 const feature={...item("feature"),type:"feat"};
 let n=0;const rows=guaranteedCorpseItems(actor([sword,potions,claw,feature]),()=>String(++n));
 assert.equal(rows.length,2);assert.equal(rows[0].item.system.equipped,false);assert.equal(rows[0].item.system.attuned,false);assert.equal(rows[0].item.system.damage.base.number,2);assert.equal(rows[1].quantity,3);assert.ok(rows.every(r=>r.guaranteed));assert.equal(sword.system.equipped,true);
});
