import test from "node:test";
import assert from "node:assert/strict";
import {bagData,bagSlotAccepts,packedBagCapacity,equippedBagSlots,bagCapacity,inventoryView,compatible,fishingInventory,stackNormalizationPlan} from "../scripts/inventory-storage.mjs";
import {basicFishingTackleItem,tackleBoxData,fishingLoadout,resolveFishingLoadout,fishingGearRecipes} from "../scripts/fishing-equipment.mjs";
const ID="the-system";
const equipped=(row,id,slot)=>({...row,_id:id,flags:{[ID]:{...row.flags[ID],inventoryBagEquipped:true,inventoryBagSlot:slot}}});
test("minimum extra slot is profession-only, additional strength slots accept general bags",()=>{
 const general=equipped(bagData(),"general",0),prof=equipped(bagData(0,"harvesting"),"harvest",1);
 assert.equal(bagSlotAccepts(general,0),false);assert.equal(bagSlotAccepts(prof,0),true);
 assert.equal(bagSlotAccepts(general,1),true);
 assert.deepEqual(equippedBagSlots([general],1).slots,[null]);
 assert.deepEqual(equippedBagSlots([general],1).inactive,[general]);
 assert.deepEqual(equippedBagSlots([general],2).slots,[null,general]);
});
test("legacy tackle and angler bags become capacity-scaled tackle boxes, preserving IDs",()=>{
 const box=basicFishingTackleItem();assert.equal(box.name,"Tackle Box");assert.equal(bagCapacity(box),12);
 for(const [n,rarity] of ["common","uncommon","rare","veryRare","legendary","artifact"].entries()){
  const old={_id:"old",name:"Angler's Tackle Bag",type:"loot",system:{quantity:1,rarity},flags:{[ID]:{inventoryBag:{profession:"fishing",tier:rarity}}}};
  const next=tackleBoxData(old);assert.equal(next._id,"old");assert.equal(bagCapacity(next),12+n*2);assert.equal(next.flags[ID].inventoryBag.profession,"fishing");
 }
 const ice=tackleBoxData({name:"Ice Fishing Tackle +2",type:"equipment",system:{quantity:1,rarity:"rare"},flags:{}});
 assert.equal(ice.name,"Ice Tackle Box +2");assert.equal(bagCapacity(ice),16);
});
test("only equipped inventory tackle grants capability, catches and bait are valid contents",()=>{
 const box=equipped(basicFishingTackleItem(),"box",0);
 const bait={_id:"bait",name:"Fishing Bait",type:"consumable",system:{quantity:2},flags:{[ID]:{inventoryLocation:"box"}}};
 const fish={_id:"fish",name:"River Trout",type:"loot",system:{quantity:1},flags:{[ID]:{inventoryCatchProfession:"fishing",inventoryLocation:"box"}}};
 const sword={name:"Sword",type:"weapon",system:{quantity:1}};
 assert.equal(compatible(box,bait),true);assert.equal(compatible(box,fish),true);assert.equal(compatible(box,sword),false);
 const actor={items:[box,bait,fish],system:{abilities:{str:{mod:0}}},getFlag:()=>null};
 assert.equal(inventoryView(actor).zones.get("box").used,2);
 assert.equal(fishingLoadout(fishingInventory(actor)).tackle,"box");
 assert.equal(resolveFishingLoadout(fishingInventory(actor),{},"wis").tackle.id,"box");
 assert.throws(()=>resolveFishingLoadout([basicFishingTackleItem()],{},"wis"));
 assert.equal(fishingLoadout([basicFishingTackleItem()],{tackle:"box"}).tackle,"");
});
test("recipe IDs remain stable while tackle boxes replace the old fishing gear outputs",()=>{
 const r=fishingGearRecipes()["fishing-gear-fishing-tackle"];
 assert.equal(r.name,"Tackle Box");assert.equal(r.inventoryBag,true);assert.equal(r.fishingLookup,"Fishing Tackle");
});

test("packed capacity scales from 20 by ten per positive Strength modifier",()=>{
 for(const [value,slots] of [[6,20],[8,20],[10,20],[12,30],[14,40],[16,50],[18,60],[20,70],[22,80],[30,120]]){
  const a={items:[],system:{abilities:{str:{value}}}};
  assert.equal(packedBagCapacity(a),slots);
  assert.equal(inventoryView(a).zones.get("packed").capacity,slots);
 }
 assert.equal(packedBagCapacity({system:{abilities:{str:{value:10,mod:3}}}}),50);
});
test("reduced packed capacity preserves all excess items in overflow",()=>{
 const items=Array.from({length:25},(_,n)=>({_id:"row"+n,name:"Item "+n,type:"loot",system:{quantity:1},flags:{[ID]:{inventoryLocation:"packed"}}}));
 const a={items,system:{abilities:{str:{mod:0}}}};
 const v=inventoryView(a);
 assert.equal(v.zones.get("packed").used,20);
 assert.equal(v.overflow.length,5);
 assert.equal(v.zones.get("packed").items.length+v.overflow.length,25);
 a.system.abilities.str.mod=1;
 assert.equal(inventoryView(a).zones.get("packed").used,25);
});
