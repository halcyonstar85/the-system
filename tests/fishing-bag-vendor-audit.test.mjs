import test from "node:test";
import assert from "node:assert/strict";
import {bagData,bagCapacity,compatible,inventoryView,equippedBagSlots,canEquipAdditionalBag,availableStorageBags,acquisitionTargets,stackNormalizationPlan} from "../scripts/inventory-storage.mjs";
import {basicFishingTackleItem,fishingTackle,tackleBoxData,fishingLoadout,resolveFishingLoadout,isFishingStorageBag} from "../scripts/fishing-equipment.mjs";
import {RECIPES} from "../scripts/profession-data.mjs";
import {VENDORS,SETTLEMENTS,generateStock,usableFishingStock,itemCategory,refreshedShop,eligibleStock,marketPrice} from "../scripts/shop-economy.mjs";
import {prepareRestockStock,restockShop} from "../scripts/shop-restock.mjs";
import {validateSaleBasket,validatePurchaseBasket} from "../scripts/shop-basket.mjs";
const ID="the-system",equipped=(i,id,slot)=>({...i,_id:id,flags:{[ID]:{...i.flags[ID],inventoryBagEquipped:true,inventoryBagSlot:slot}}});
const box=basicFishingTackleItem(),bag=bagData(0,"fishing"),ice={name:"Ice Fishing Tackle +1",type:"equipment",img:"original-ice.webp",system:{quantity:1,rarity:"uncommon",price:{value:30,denomination:"gp"}}};
test("restored fishing bag stores fishing items but is not tackle; recipes restored for every tier",()=>{
 assert.equal(fishingTackle(bag),null);assert.ok(isFishingStorageBag(bag));assert.equal(bagCapacity(bag),12);
 const bait={name:"Fishing Bait",type:"consumable",system:{quantity:1}};
 const fish={name:"River Trout",type:"loot",system:{quantity:1},flags:{[ID]:{inventoryCatchProfession:"fishing"}}};
 assert.ok(compatible(bag,bait));assert.ok(compatible(bag,fish));assert.equal(compatible(bag,{name:"Sword",type:"weapon",system:{quantity:1}}),false);
 assert.equal(fishingLoadout([equipped(bag,"bag",0)]).tackle,"");
 for(const tier of ["common","uncommon","rare","veryRare","legendary","artifact"])assert.ok(RECIPES["inventory-bag-"+tier+"-fishing"]);
 const old={...bag,_id:"old",name:"Tackle Box",img:box.img,flags:{[ID]:{inventoryBag:{profession:"fishing",tier:"common"},fishingGear:{name:"Fishing Tackle"}}}};
 const restored=tackleBoxData(old);assert.equal(restored._id,"old");assert.equal(restored.flags[ID].fishingGear,undefined);assert.match(restored.name,/Angler's Tackle Bag/);
});
test("one tackle box across all slots, storage bags remain equipable, old excess boxes are inactive",()=>{
 const a=equipped(box,"a",0),b=equipped(tackleBoxData(ice),"b",1),c=equipped(bag,"c",2);
 const slots=equippedBagSlots([b,c,a],4);assert.deepEqual(slots.slots,[a,null,c,null]);assert.deepEqual(slots.inactive,[b]);
 const v={extras:[a,c],inactive:[b]};
 assert.equal(canEquipAdditionalBag(ice,v),false);assert.equal(canEquipAdditionalBag(bag,v),true);
 const actor={items:[a,c],system:{abilities:{str:{mod:3}}}};
 const view=inventoryView(actor);assert.equal(view.extras.length,2);assert.equal(view.zones.get("a").capacity,12);assert.equal(view.zones.get("c").capacity,12);
 assert.equal(resolveFishingLoadout([a,c],{},"wis").tackle.id,"a");
});
test("all vendor archetypes, settlements and grades retain eligibility, correctly categorize and deduplicate tackle",()=>{
 const src=(i,id)=>({...i,uuid:"Compendium.test.Item."+id});
 const sources=[src(box,"box"),src({...box,name:"Fishing Tackle"},"old"),src(bag,"bag"),src(ice,"ice"),src({name:"Fishing Tackle",type:"loot",system:{quantity:1,rarity:"common"}},"ordinary"),src({name:"Fishing Bait",type:"consumable",system:{quantity:1,rarity:"common"}},"bait"),src({name:"Dagger",type:"weapon",system:{quantity:1,rarity:"common",price:{value:2,denomination:"gp"}}},"dagger")];
 for(const vendor of Object.keys(VENDORS))for(const settlement of Object.keys(SETTLEMENTS))for(let grade=0;grade<=4;grade++){
  const config={vendor,settlement,grade,stockCount:30};
  const rows=generateStock(sources,config,()=>.5);
  assert.ok(!rows.some(r=>r.uuid?.endsWith(".ordinary")));
  assert.ok(rows.filter(r=>r.name==="Tackle Box").length<=1);
  for(const row of rows.filter(r=>r.name==="Tackle Box"||/Angler's Tackle Bag/.test(r.name))){assert.equal(row.category,"fishing");assert.ok(row.base>0);}
  if(vendor==="fishing"){assert.ok(rows.some(r=>r.name==="Tackle Box"));assert.ok(rows.some(r=>/Angler's Tackle Bag/.test(r.name)));}
  if(vendor==="sideAuthorized"){assert.ok(rows.some(r=>r.name==="Tackle Box"));assert.ok(!rows.some(r=>/Ice Tackle Box|Angler's Tackle Bag/.test(r.name)));}
 }
 assert.ok(usableFishingStock(bag));assert.equal(itemCategory(bag),"fishing");assert.equal(marketPrice(bag),500);
});
test("legacy stock migration retains prices and restock quantities; purchased bags remain separate",()=>{
 const rows=prepareRestockStock([{id:"a",name:"Fishing Tackle",type:"equipment",data:box,key:"fishing-gear:Fishing Tackle:0",base:100,quantity:2},{id:"b",name:bag.name,type:bag.type,data:bag,key:"fishing-storage:0",base:500,quantity:3}]);
 const shop={stock:rows,gold:1000,reserve:100,lastRefill:0};
 const refreshed=refreshedShop(shop,1);
 assert.deepEqual(refreshed.stock.map(r=>[r.name,r.base,r.restockQuantity]),[["Tackle Box",100,2],[bag.name,500,3]]);
 const result=validatePurchaseBasket([{id:"a",quantity:1,unit:100},{id:"b",quantity:1,unit:500}],refreshed.stock,n=>n,1000);assert.equal(result.total,600);
 const after=restockShop({...refreshed,stock:refreshed.stock.map(r=>({...r,quantity:0}))});assert.deepEqual(after.stock.map(r=>r.quantity),[2,3]);
 const worn=equipped(box,"worn",0);assert.throws(()=>validateSaleBasket([{id:"worn",quantity:1,unit:100}],[worn],()=>100,n=>n,["equipment","loot"],1000),/Unequip/);
 const empty={...box,_id:"empty"},child={name:"Bait",type:"loot",system:{quantity:1},flags:{[ID]:{inventoryLocation:"empty"}}};
 assert.throws(()=>validateSaleBasket([{id:"empty",quantity:1,unit:100}],[empty,child],()=>100,n=>n,["equipment","loot"],1000),/Empty/);
});
