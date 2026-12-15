import test from "node:test";
import assert from "node:assert/strict";
import {fishingGear,resolveFishingGear,defaultTackle,fishingBait,fishingGearRecipes} from "../scripts/fishing-equipment.mjs";
const kit=(name,id="x",extra={})=>({name,_id:id,type:"equipment",system:{quantity:1,...extra},flags:{"the-system":{inventoryBagEquipped:true,inventoryBagSlot:0}}});
test("one compatible tackle set, never stacked; custom names retain crafted identity",()=>{
 const a=kit("Fishing Tackle +3","a"),b=kit("Ice Fishing Tackle +1","b");
 assert.equal(resolveFishingGear([a,b],"b","wis","Ice Fishing Tackle").bonus,1);
 assert.throws(()=>resolveFishingGear([a,b],"a","wis","Ice Fishing Tackle"));
 assert.equal(resolveFishingGear([a,b],"a","str",""),null);
 assert.equal(fishingGear({...b,name:"My Rod",flags:{"the-system":{fishingGear:{name:b.name}}}}).bonus,1);
});
test("environment defaults and Frost Rod charges",()=>{
 assert.equal(defaultTackle("deep-ocean"),"Gravity Fishing Tackle");
 assert.equal(defaultTackle("desert","Oasis"),"");
 assert.equal(defaultTackle("desert","Dunes"),"Desert Fishing Tackle");
 const rod=kit("Frost Rod","f",{attunement:"required",attuned:true,uses:{max:3,spent:1}});
 assert.equal(fishingGear(rod).charges,2);
 assert.throws(()=>resolveFishingGear([{...rod,system:{...rod.system,attuned:false}}],"f","wis"));
});
test("environmental bait only boosts its matching table",()=>{
 const bait={name:"Deep Ocean Fishing Bait",type:"consumable",system:{quantity:1}};
 assert.equal(fishingBait(bait,"deep-ocean").table,10);assert.equal(fishingBait(bait,"forest").table,0);
});
test("all standard and specialized upgrade recipes plus Frost and Desert",()=>{
 assert.equal(Object.keys(fishingGearRecipes()).length,18);
});


import {fishingLoadout,resolveFishingLoadout,fishingTackle,fishingSpecialRod} from "../scripts/fishing-equipment.mjs";
test("legacy selections migrate without conflating special rods and tackle",()=>{
 const gear=[kit("Ice Fishing Tackle +2","ice"),kit("Frost Rod","frost",{attunement:"required",attuned:true})];
 assert.deepEqual(fishingLoadout(gear,{gear:"ice"}),{tackle:"ice",rod:"",bait:""});
 assert.deepEqual(fishingLoadout(gear,{gear:"frost"}),{tackle:"ice",rod:"frost",bait:""});
 assert.deepEqual(fishingLoadout(gear,{tackle:"ice",rod:"missing"}),{tackle:"ice",rod:"",bait:""});
 assert.equal(fishingTackle(gear[1]),null);assert.equal(fishingSpecialRod(gear[0]),null);
});
test("tackle retains its environmental bonus while Frost Rod supplies its ability and art",()=>{
 const gear=[kit("Ice Fishing Tackle +2","ice"),kit("Frost Rod","frost",{attunement:"required",attuned:true,uses:{max:3,spent:1}})];
 const v=resolveFishingLoadout(gear,{tackle:"ice",rod:"frost"},"wis","Ice Fishing Tackle");
 assert.equal(v.tackle.bonus,2);assert.equal(v.rod.charges,2);assert.equal(v.visual.family,"Frost Rod");
 assert.equal(resolveFishingLoadout(gear,{tackle:"ice",rod:""},"wis").visual.family,"Ice Fishing Tackle");
 assert.throws(()=>resolveFishingLoadout(gear,{tackle:"ice",rod:"frost"},"wis","Gravity Fishing Tackle"));
 assert.throws(()=>resolveFishingLoadout(gear.map(i=>({...i,flags:{}})),{tackle:"",rod:"frost"},"wis"));
 assert.deepEqual(resolveFishingLoadout(gear,{tackle:"ice",rod:"frost"},"str"),{tackle:null,rod:null,visual:null});
});

import {artificialFlyItems,spendFishingBait,flyDurability} from "../scripts/fishing-equipment.mjs";
test("artificial patterns have identical stats and are fly-only",()=>{for(const item of artificialFlyItems()){assert.equal(fishingBait(item,"forest","dex").durability,10);assert.equal(fishingBait(item,"forest","dex").table,0);assert.equal(fishingBait(item,"forest","wis"),null);assert.equal(fishingBait(item,"forest","str"),null);assert.equal(item.system.price.value,5);}});
test("fly wears down and is destroyed at zero",()=>{const item=artificialFlyItems()[0];let taken=0;const tx={touch(){},take(i,n){taken+=n;i.system.quantity-=n;}};for(let i=0;i<9;i++)spendFishingBait(tx,item);assert.equal(flyDurability(item),1);assert.equal(taken,0);spendFishingBait(tx,item);assert.equal(taken,1);});
