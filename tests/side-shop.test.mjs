import test from "node:test";
import assert from "node:assert/strict";
import {generateStock,eligibleStock,missingSidePacks,SIDE_VENDOR} from "../scripts/shop-economy.mjs";
const item=(name,type="equipment",price=1,extra={})=>({name,type,uuid:"test."+name,system:{source:{rules:"2014"},price:{value:price,denomination:"gp"},rarity:"common",...extra}});
test("SIDE vendor stocks every eligible starting item, even in a hamlet with a one-item limit",()=>{
 const items=[item("Longsword","weapon",15),item("Chain Mail","equipment",75),item("Plate Armor","equipment",1500),item("Fire Genasi","race"),item("Component Pouch","equipment",25),item("Explorer's Pack","container",10),item("Lute","tool",35),item("Fireball","spell"),item("Longsword +1","weapon",500,{rarity:"uncommon"}),item("Rations","consumable",.5),item("Dagger","weapon",2,{source:{rules:"2024"}})];
 const config={vendor:SIDE_VENDOR,settlement:"hamlet",grade:0,stockCount:1};
 const rows=generateStock(items,config,()=>0);
 assert.deepEqual(rows.map(r=>r.name).sort(),["Chain Mail","Component Pouch","Explorer's Pack","Longsword","Lute","Plate Armor","Rations"].sort());
 assert.equal(rows.find(r=>r.name==="Chain Mail").base,7500);
 assert.equal(rows.find(r=>r.name==="Rations").quantity,1000);
 assert.deepEqual(generateStock(items,config,()=>.99),rows);
 assert.ok(!eligibleStock(item("Longsword +1","weapon",500,{rarity:"uncommon"}),config));
 assert.equal(missingSidePacks(items).length,6);
});
