import test from "node:test";
import assert from "node:assert/strict";
import {ordinaryFishingTackle,withoutOrdinaryTackle,fishingGear} from "../scripts/fishing-equipment.mjs";
import {generateStock,refreshedShop} from "../scripts/shop-economy.mjs";
const make=(type,uuid,name="Fishing Tackle")=>({name,type,uuid,system:{quantity:1,rarity:"common",price:{value:1,denomination:"gp"}}});
test("ordinary fishing tackle cannot enter new fishing vendor stock",()=>{
 const loot=make("loot","Compendium.dnd5e.items.Item.ordinary"),gear=make("container","Compendium.io-wsd-fishing.io-wsd-fishing-equipment.Item.real"),copy=make("container","Item.copy");
 assert.equal(ordinaryFishingTackle(loot),true);assert.equal(fishingGear(loot),null);assert.ok(fishingGear(gear));
 const rows=generateStock([loot,gear,copy],{vendor:"fishing",settlement:"village",grade:0},()=>.5);
 assert.equal(rows.filter(r=>r.name==="Fishing Tackle").length,1);assert.equal(rows.find(r=>r.name==="Fishing Tackle").uuid,gear.uuid);
});
test("existing stock drops only ordinary tackle, preserving working gear, other merchandise, and prices",()=>{
 const rows=[{id:"bad",name:"Fishing Tackle",type:"loot",base:100,quantity:1},{id:"real",name:"Fishing Tackle",type:"container",base:350,quantity:0},{id:"plus",name:"Fishing Tackle +1",type:"equipment",base:18000,quantity:1},{id:"bobber",name:"Forest Fishing Bobber",type:"loot",base:90,quantity:4}];
 assert.deepEqual(withoutOrdinaryTackle(rows),rows.slice(1));
 const shop={stock:rows,gold:900,reserve:100,lastRefill:0};assert.deepEqual(refreshedShop(shop,1),{...shop,stock:rows.slice(1)});assert.equal(refreshedShop({...shop,pending:{id:"x"}},1).stock,rows);
 assert.equal(ordinaryFishingTackle({...rows[1],data:make("loot","Item.bad")}),true);
});
