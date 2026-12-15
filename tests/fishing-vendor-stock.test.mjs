import test from "node:test";
import assert from "node:assert/strict";
import {ordinaryFishingTackle,withoutOrdinaryTackle,fishingGear,fishingTackle,resolveFishingLoadout} from "../scripts/fishing-equipment.mjs";
import {generateStock,refreshedShop,ensureBasicTackleStock,SETTLEMENTS} from "../scripts/shop-economy.mjs";
const make=(type,uuid,name="Fishing Tackle")=>({name,type,uuid,system:{quantity:1,rarity:"common",price:{value:1,denomination:"gp"}}});
test("ordinary fishing tackle cannot enter new fishing vendor stock",()=>{
 const loot=make("loot","Compendium.dnd5e.items.Item.ordinary"),gear=make("container","Compendium.io-wsd-fishing.io-wsd-fishing-equipment.Item.real"),copy=make("container","Item.copy");
 assert.equal(ordinaryFishingTackle(loot),true);assert.equal(fishingGear(loot),null);assert.ok(fishingGear(gear));
 const rows=generateStock([loot,gear,copy],{vendor:"fishing",settlement:"village",grade:0},()=>.5);
 assert.equal(rows.filter(r=>r.name==="Tackle Box").length,1);assert.equal(rows.find(r=>r.name==="Tackle Box").uuid,gear.uuid);
});
test("existing stock drops only ordinary tackle, preserving working gear, other merchandise, and prices",()=>{
 const rows=[{id:"bad",name:"Fishing Tackle",type:"loot",base:100,quantity:1},{id:"real",name:"Fishing Tackle",type:"container",base:350,quantity:0},{id:"plus",name:"Fishing Tackle +1",type:"equipment",base:18000,quantity:1},{id:"bobber",name:"Forest Fishing Bobber",type:"loot",base:90,quantity:4}];
 assert.deepEqual(withoutOrdinaryTackle(rows),rows.slice(1));
 const shop={stock:rows,gold:900,reserve:100,lastRefill:0};assert.deepEqual(refreshedShop(shop,1).stock.map(r=>r.name),["Tackle Box","Tackle Box +1","Forest Fishing Bobber"]);assert.equal(refreshedShop({...shop,pending:{id:"x"}},1).stock,rows);
 assert.equal(ordinaryFishingTackle({...rows[1],data:make("loot","Item.bad")}),true);
});

test("all fishing vendors guarantee functional basic tackle without compendium gear",()=>{
 for(const settlement of Object.keys(SETTLEMENTS))for(let grade=0;grade<=4;grade++){
  const rows=generateStock([make("loot","Item.fake")],{vendor:"fishing",settlement,grade,stockCount:1},()=>.5);
  const row=rows.find(r=>r.name==="Tackle Box");assert.ok(row?.data);assert.ok(row.quantity>0);assert.equal(row.base,100);assert.equal(ordinaryFishingTackle(row),false);
  const item={...row.data,_id:"owned",flags:{"the-system":{...row.data.flags["the-system"],inventoryBagEquipped:true,inventoryBagSlot:0}}};assert.equal(fishingTackle(item).bonus,0);
  assert.equal(resolveFishingLoadout([item],{tackle:"owned"},"wis").tackle.family,"Fishing Tackle");
 }
});
test("missing tackle is backfilled once without resetting stock or counting resale",()=>{
 const shop={vendor:"fishing",settlement:"hamlet",grade:0};const original=[{id:"bait",name:"Bait",quantity:2,base:5},{id:"resale",name:"Fishing Tackle",type:"equipment",stockOrigin:"player",quantity:1}];
 const rows=ensureBasicTackleStock(original,shop,()=>"new");assert.deepEqual(rows.slice(0,2),original);assert.equal(rows[2].restockQuantity,3);assert.equal(rows[2].stockOrigin,"vendor");
 rows[2].quantity=0;assert.equal(ensureBasicTackleStock(rows,shop,()=>"duplicate"),rows);assert.equal(ensureBasicTackleStock(original,{...shop,vendor:"general"},()=>"new"),original);
});
