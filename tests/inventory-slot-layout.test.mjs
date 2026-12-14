import test from "node:test";
import assert from "node:assert/strict";
import {storageSlotLayout,storageSlotMovePlan,sameInventoryStack} from "../scripts/inventory-storage.mjs";
const ID="the-system",POS="inventorySlotPosition";
const item=(id,name,position)=>({_id:id,name,type:"loot",system:{quantity:1,rarity:"common"},flags:{[ID]:{...(position===undefined?{}:{[POS]:position})}}});
const zone=items=>({capacity:6,items});
const cells=z=>storageSlotLayout(z).cells.map(c=>c?.item._id??null);
test("moving an item to an empty slot preserves the other positions and gaps",()=>{
 const a=item("a","A"),b=item("b","B"),z=zone([a,b]);
 assert.deepEqual(cells(z),["a","b",null,null,null,null]);
 const patches=storageSlotMovePlan(z,"a",4);
 for(const p of patches)z.items.find(i=>i._id===p._id).flags[ID][POS]=p["flags."+ID+"."+POS];
 assert.deepEqual(cells(z),[null,"b",null,null,"a",null]);
 assert.deepEqual(cells(zone([b,a,item("c","C")])),["c","b",null,null,"a",null]);
 assert.deepEqual(cells(zone([a])),[null,null,null,null,"a",null]);
});
test("occupied and out-of-range slots are rejected, and current slot is a no-op",()=>{
 const z=zone([item("a","A",2),item("b","B",5)]);
 assert.throws(()=>storageSlotMovePlan(z,"a",5),/empty inventory slot/);
 assert.throws(()=>storageSlotMovePlan(z,"a",6),/empty inventory slot/);
 assert.deepEqual(storageSlotMovePlan(z,"a",2),[]);
});
test("different saved slot positions never prevent identical item stacking",()=>{
 assert.ok(sameInventoryStack(item("a","Ore",1),item("b","Ore",5)));
});
test("legacy colliding positions fall back to unoccupied slots",()=>{
 assert.deepEqual(cells(zone([item("a","A",3),item("b","B",3)])),["b",null,null,"a",null,null]);
});
