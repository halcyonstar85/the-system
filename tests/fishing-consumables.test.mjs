import test from "node:test";
import assert from "node:assert/strict";
import {fishingBobber,applyFishingBobber} from "../scripts/fishing-consumables.mjs";
import {bagData,compatible,acquisitionTargets} from "../scripts/inventory-storage.mjs";
import {basicFishingTackleItem} from "../scripts/fishing-equipment.mjs";
import {professionItemUses} from "../scripts/profession-item-storage.mjs";
const bobber=(quantity=2)=>({_id:"bobber",name:"Plains Fishing Bobber",type:"consumable",system:{quantity,description:{value:"<p>Consumable (Fishing)</p>"}}});
test("recognizes fishing bobbers and profession tool/consumable associations",()=>{
 assert.equal(fishingBobber(bobber()).id,"bobber");assert.equal(fishingBobber(bobber(0)),null);
 assert.equal(fishingBobber({...bobber(),name:"Fishing Bait"}),null);
 assert.equal(professionItemUses(bobber()).has("fishing"),true);
 assert.equal(professionItemUses({type:"tool",name:"Smith's Tools"}).has("blacksmithing"),true);
 assert.equal(professionItemUses({type:"consumable",name:"Arcane Aid",system:{description:{value:"<p>Consumable (Enchanting)</p>"}}}).has("enchanting"),true);
 assert.equal(professionItemUses({type:"equipment",name:"Portable Kit",flags:{"the-system":{artisanKit:"cooking"}}}).has("cooking"),true);
 assert.equal(professionItemUses({type:"consumable",flags:{"the-system":{craftedRecipe:"aid"}}},{recipeProfession:()=>"mining"}).has("mining"),true);
 assert.equal(professionItemUses({type:"weapon",name:"Sword"}).size,0);
});
test("declining or sending an invalid item ID does not consume or roll",async()=>{
 for(const response of ["skip","forged-id"]){const i=bobber();const n=await applyFishingBobber({total:8,mod:3,items:[i],choose:async()=>response,roll:()=>{throw Error("unexpected roll")},consume:()=>{throw Error("unexpected spend")}});assert.equal(n,8);assert.equal(i.system.quantity,2);}
});
test("extra roll uses same modifier, consumes one, allows either result",async()=>{
 for(const keep of ["original","extra"]){const i=bobber();let rolls=0;const n=await applyFishingBobber({total:8,mod:3,items:[i],choose:async step=>step.kind==="bobber"?"bobber":keep,roll:async(formula,mod)=>{assert.equal(formula,"1d20 + @mod");assert.equal(mod,3);rolls++;return 17;},consume:(item,q)=>item.system.quantity-=q});assert.equal(n,keep==="extra"?17:8);assert.equal(i.system.quantity,1);assert.equal(rolls,1);}
});
test("last bobber cannot be spent twice across checks",async()=>{
 const i=bobber(1);const args={total:8,mod:3,items:[i],choose:async step=>step.kind==="bobber"?"bobber":"extra",roll:async()=>17,consume:(item,q)=>item.system.quantity-=q};
 assert.equal(await applyFishingBobber(args),17);assert.equal(await applyFishingBobber(args),8);assert.equal(i.system.quantity,0);
});
test("tackle box and profession bag accept relevant gear for manual and automatic routing",()=>{
 const box={...basicFishingTackleItem(),_id:"box"};
 const mining={...bagData(0,"mining"),_id:"mining"};
 const bob=bobber();
 assert.equal(compatible(box,bob),true);
 assert.equal(compatible(mining,bob),false);
 assert.equal(compatible(mining,{type:"tool",name:"Mining Pick"}),true);
 assert.equal(compatible(box,{type:"weapon",name:"Sword"}),false);
 assert.equal(compatible(box,{type:"consumable",name:"Potion of Healing",system:{type:{value:"potion"}}}),false);
 assert.deepEqual(acquisitionTargets({extras:[box,mining]},bob),["box","prepared"]);
});
