import test from "node:test";
import assert from "node:assert/strict";
import {bagData,universalBagData,utilityBackpackData,isPrimaryBackpack,isBackpackReplacement,bagSlotAccepts,bagCapacity,backpackCapacity,primaryStorageDescription,legacyUniversalBag,inventoryView,backpackSwapPlan,stackNormalizationPlan,availableStorageBags,BAG_TIERS} from "../scripts/inventory-storage.mjs";
import {RECIPES} from "../scripts/profession-data.mjs";
const ID="the-system";
const row=(data,id,flags={})=>({...data,_id:id,flags:{...data.flags,[ID]:{...data.flags[ID],...flags}}});
const actor=items=>({items,system:{abilities:{str:{mod:1}}}});
const apply=(a,plan)=>{for(const patch of plan.patches){const i=a.items.find(i=>i._id===patch._id);for(const [k,v] of Object.entries(patch))if(k!=="_id")i.flags[ID][k.split(".").at(-1)]=v;}};
test("every rarity is split into primary backpack and universal bag",()=>{
 for(let i=0;i<6;i++){
  const b=bagData(i),u=universalBagData(i),utility=utilityBackpackData(i);
  assert.equal(bagCapacity(b),16+2*i);assert.equal(bagCapacity(u),4+2*i);
  for(const item of [b,utility]){assert.equal(isPrimaryBackpack(item),true);assert.equal(isBackpackReplacement(item),true);assert.equal(bagSlotAccepts(item,1),false);}
  assert.equal(isPrimaryBackpack(u),false);assert.equal(isBackpackReplacement(u),false);assert.equal(bagSlotAccepts(u,0),false);assert.equal(bagSlotAccepts(u,1),true);
  assert.equal(RECIPES["inventory-bag-"+BAG_TIERS[i]+"-universal"].output.name,u.name);
 }
});
test("starter remains twelve slots and never enters a universal slot after swap",()=>{
 const b=row(bagData(),"base",{inventoryBaseBackpack:true,inventoryBagEquipped:true,inventoryStarterBackpack:true});
 b.name="Base Backpack";b.system.description.value="<p>4 inventory slots. Immediately accessible base backpack storage.</p>";
 const upgrade=row(utilityBackpackData(0,{basic:true}),"upgrade",{inventoryLocation:"prepared"});
 const u=row(universalBagData(),"universal",{inventoryLocation:"prepared"});
 const a=actor([b,upgrade,u]);apply(a,backpackSwapPlan(a,"upgrade"));
 assert.equal(bagCapacity(b),12);assert.equal(backpackCapacity(b),12);assert.equal(isBackpackReplacement(b),true);assert.equal(bagSlotAccepts(b,1),false);
 assert.equal(primaryStorageDescription(b).includes("12 inventory slots"),true);assert.deepEqual(availableStorageBags(a,inventoryView(a),1).map(i=>i._id),["universal"]);
 assert.throws(()=>backpackSwapPlan(a,"universal"),/general-purpose/);
 const patch=stackNormalizationPlan(a).updates.find(x=>x._id==="base");assert.equal(patch["system.description.value"],primaryStorageDescription(b));
});
test("legacy equipped ordinary secondary bag preserves capacity and contents until renamed",()=>{
 const b=row(bagData(),"extra",{inventoryBagEquipped:true,inventoryBagSlot:1});delete b.flags[ID].inventoryBag.kind;
 const item={_id:"ore",name:"Ore",type:"loot",system:{quantity:1},flags:{[ID]:{inventoryLocation:"extra"}}};
 const a={...actor([b,item]),system:{abilities:{str:{mod:2}}}};
 assert.equal(legacyUniversalBag(b),true);assert.equal(isPrimaryBackpack(b),false);assert.equal(inventoryView(a).zones.get("extra").capacity,4);assert.equal(inventoryView(a).where.get("ore"),"extra");
 const p=stackNormalizationPlan(a).updates.find(x=>x._id==="extra");assert.equal(p.name,"Common Universal Bag");assert.equal(p["flags.the-system.inventoryBag"].kind,"universal");
 b.name=p.name;b.flags[ID].inventoryBag=p["flags.the-system.inventoryBag"];assert.equal(inventoryView(a).where.get("ore"),"extra");assert.equal(bagCapacity(b),4);
});
