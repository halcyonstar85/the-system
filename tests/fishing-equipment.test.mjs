import test from "node:test";
import assert from "node:assert/strict";
import {fishingGear,resolveFishingGear,defaultTackle,fishingBait,fishingGearRecipes} from "../scripts/fishing-equipment.mjs";
const kit=(name,id="x",extra={})=>({name,_id:id,type:"equipment",system:{quantity:1,...extra}});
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
