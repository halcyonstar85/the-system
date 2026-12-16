import test from "node:test";
import assert from "node:assert/strict";
import {bagData,universalBagData,utilityBackpackData,backpackCapacity,bagCapacity,bagSlots,bagSlotAccepts,inventoryView,backpackSwapPlan,BAG_TIERS} from "../scripts/inventory-storage.mjs";
import {RECIPES} from "../scripts/profession-data.mjs";
const ID="the-system";
const equip=(data,id,base=false,slot=null)=>({...data,_id:id,flags:{...data.flags,[ID]:{...data.flags[ID],inventoryBagEquipped:true,inventoryBaseBackpack:base,inventoryStarterBackpack:false,inventoryBagSlot:slot}}});
const actor=(items,mod=0)=>({items,system:{abilities:{str:{mod}}}});
const stored=(data,id,loc="prepared")=>({...data,_id:id,flags:{...data.flags,[ID]:{...data.flags[ID],inventoryLocation:loc}}});
const apply=(a,plan)=>{for(const patch of plan.patches){const row=a.items.find(i=>i._id===patch._id);for(const [key,value] of Object.entries(patch))if(key!=="_id")row.flags[ID][key.split(".").at(-1)]=value;}};
test("starter and every rarity preserve matching primary storage capacity",()=>{
 const basic=utilityBackpackData(0,{basic:true});assert.equal(backpackCapacity(basic),12);assert.equal(bagCapacity(basic),12);
 for(let i=0;i<BAG_TIERS.length;i++){const u=utilityBackpackData(i);assert.equal(backpackCapacity(u),backpackCapacity(bagData(i)));assert.equal(bagCapacity(u),backpackCapacity(u));assert.equal(bagSlots(actor([equip(u,"base",true)])),2);assert.equal(bagSlotAccepts(u,1),false);}
});
test("extra slot is universal, independent of strength, and cannot stack",()=>{
 const base=equip(utilityBackpackData(0,{basic:true}),"base",true),other=stored(utilityBackpackData(2),"spare");
 const a=actor([base,other]);assert.equal(bagSlots(a),2);assert.equal(bagSlots(actor([base,other],3)),4);
 assert.equal(bagSlotAccepts(bagData(0),0),false);assert.equal(bagSlotAccepts(bagData(0),1),false);assert.equal(bagSlotAccepts(universalBagData(0),1),true);assert.equal(bagSlotAccepts(bagData(0,"fishing"),1),true);
 assert.equal(bagSlots(actor([other])),1);
});
test("upgrade starter without increasing primary capacity; downgrade protects equipped bags",()=>{
 const starter=equip(bagData(0),"starter",true);starter.flags[ID].inventoryStarterBackpack=true;
 const a=actor([starter,stored(utilityBackpackData(0,{basic:true}),"utility")]);
 apply(a,backpackSwapPlan(a,"utility"));let v=inventoryView(a);assert.equal(v.zones.get("prepared").capacity,12);assert.equal(v.maxBags,2);
 a.items.push(equip(universalBagData(0),"extra",false,1));const before=JSON.stringify(a);
 assert.throws(()=>backpackSwapPlan(a,"starter"),/fewer bag slots/);assert.equal(JSON.stringify(a),before);
 a.items.pop();apply(a,backpackSwapPlan(a,"starter"));v=inventoryView(a);assert.equal(v.maxBags,1);assert.equal(v.zones.get("prepared").capacity,12);
});
test("all seven variants have tailoring recipes and no existing recipe changes",()=>{
 const basic=RECIPES["inventory-bag-basic-utility"];assert.equal(basic.profession,"tailoring");assert.equal(backpackCapacity(basic.output),12);
 for(const tier of BAG_TIERS){const u=RECIPES["inventory-bag-"+tier+"-utility"],normal=RECIPES["inventory-bag-"+tier+"-general"];assert.equal(u.profession,"tailoring");assert.equal(u.inventoryBag,true);assert.equal(backpackCapacity(u.output),backpackCapacity(normal.output));assert.equal(u.rank,normal.rank);}
});
