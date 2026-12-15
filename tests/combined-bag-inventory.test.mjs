import test from "node:test";
import assert from "node:assert/strict";
import {inventoryView,bagData,displayedInventoryZones,inventoryDropDestination,storageSlotDropPlan,PACKED_KEY,POTION_BELT_KEY} from "../scripts/inventory-storage.mjs";
const ID="the-system",equip=(id,p,slot)=>({...bagData(0,p),_id:id,flags:{[ID]:{...bagData(0,p).flags[ID],inventoryBagEquipped:true,inventoryBagSlot:slot}}});
const row=(id,loc,quantity=1)=>({_id:id,name:"Fishing Bait",type:"consumable",system:{quantity,rarity:"common"},flags:{[ID]:{inventoryLocation:loc,inventorySlotPosition:0}}});
const a={items:[equip("fish","fishing",0),equip("general",null,1),row("back","prepared",30),row("extra","fish",20),row("packed",PACKED_KEY,10)],system:{abilities:{str:{mod:2}}}};
test("Show All lists only base backpack and active equipped bags in slot order",()=>{
 const v=inventoryView(a),w={storage:"prepared"};
 assert.deepEqual(displayedInventoryZones(w,v).map(z=>z.key),["prepared","fish","general"]);
 assert.deepEqual(displayedInventoryZones({...w,showAll:false},v).map(z=>z.key),["prepared"]);
 assert.deepEqual(displayedInventoryZones({storage:"packed",showAll:true},v).map(z=>z.key),[PACKED_KEY]);
 assert.deepEqual(displayedInventoryZones({storage:"bag",bagId:"fish",showAll:true},v).map(z=>z.key),["fish"]);
});
test("section drop resolves actual bag rather than main backpack and preserves stack identity",()=>{
 const v=inventoryView(a),w={storage:"prepared"};
 const target={closest:s=>s==="[data-inventory-zone]"?{dataset:{inventoryZone:"fish"}}:null};
 assert.equal(inventoryDropDestination(w,v,target),"fish");
 const p=storageSlotDropPlan(v,a.items[2],"fish",0,"extra");
 assert.equal(p.patches.find(x=>x._id==="extra")["system.quantity"],50);
 assert.deepEqual(p.deletes,["back"]);
 const bad={closest:s=>s==="[data-inventory-zone]"?{dataset:{inventoryZone:"missing"}}:null};
 assert.equal(inventoryDropDestination(w,v,bad),null);
});
test("packed window has independent drop destination",()=>{
 const v=inventoryView(a),target={closest:s=>s===".ccs-bag-grid"?{}:null};
 assert.equal(inventoryDropDestination({storage:"packed"},v,target),PACKED_KEY);
 assert.equal(inventoryDropDestination({storage:"prepared"},v,target),"prepared");
});
