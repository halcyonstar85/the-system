import test from "node:test";
import assert from "node:assert/strict";
import {storageSlotLayout,storageSlotMovePlan,sameInventoryStack,storageSlotDropPlan,stackSize} from "../scripts/inventory-storage.mjs";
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

const view=(a,b)=>({zones:new Map([["prepared",a],["packed",b]]),where:new Map([...a.items.map(i=>[i._id,"prepared"]),...b.items.map(i=>[i._id,"packed"])])});
const pos="flags."+ID+"."+POS;
test("different items exchange their exact slots in the same bag",()=>{
 const a=item("a","A",1),b=item("b","B",4),z=zone([a,b]);
 const p=storageSlotDropPlan(view(z,zone([])),a,"prepared",4,"b");
 assert.equal(p.patches.find(x=>x._id==="a")[pos],4);
 assert.equal(p.patches.find(x=>x._id==="b")[pos],1);
 assert.deepEqual(p.deletes,[]);
});
test("identical stack merges into target, retaining its ID",()=>{
 const a=item("a","Ore",1),b=item("b","Ore",4),z=zone([a,b]);a.system.quantity=3;b.system.quantity=2;
 const p=storageSlotDropPlan(view(z,zone([])),a,"prepared",4,"b");
 assert.deepEqual(p.deletes,["a"]);assert.equal(p.mergedInto,"b");
 assert.equal(p.patches.find(x=>x._id==="b")["system.quantity"],5);
});
test("stack limit respected and remainder stays at source",()=>{
 const a=item("a","Ore",1),b=item("b","Ore",4),z=zone([a,b]);a.system.quantity=5;b.system.quantity=stackSize(b)-2;
 const p=storageSlotDropPlan(view(z,zone([])),a,"prepared",4,"b");
 assert.deepEqual(p.deletes,[]);
 assert.equal(p.patches.find(x=>x._id==="a")["system.quantity"],3);
 assert.equal(p.patches.find(x=>x._id==="b")["system.quantity"],stackSize(b));
 b.system.quantity=stackSize(b);assert.deepEqual(storageSlotDropPlan(view(z,zone([])),a,"prepared",4,"b").patches,[]);
});
test("cross-bag swaps exchange locations as well as positions",()=>{
 const a=item("a","A",1),b=item("b","B",4),p=storageSlotDropPlan(view(zone([a]),zone([b])),a,"packed",4,"b");
 assert.equal(p.patches.find(x=>x._id==="a")["flags.the-system.inventoryLocation"],"packed");
 assert.equal(p.patches.find(x=>x._id==="b")["flags.the-system.inventoryLocation"],"prepared");
});
test("nonstackable identical equipment swaps rather than merges",()=>{
 const a={...item("a","Sword",1),type:"weapon"},b={...item("b","Sword",4),type:"weapon"};
 const p=storageSlotDropPlan(view(zone([a,b]),zone([])),a,"prepared",4,"b");
 assert.deepEqual(p.deletes,[]);assert.equal(p.patches.find(x=>x._id==="a")[pos],4);
});
test("stale destination and incompatible swaps are rejected",()=>{
 const a=item("a","Ore",1),b=item("b","Potion",4);b.type="consumable";b.system.type={value:"potion"};
 assert.throws(()=>storageSlotDropPlan(view(zone([a]),zone([b])),a,"packed",4,"missing"),/changed/);
 assert.throws(()=>storageSlotDropPlan(view({...zone([a]),prepared:true},zone([b])),a,"packed",4,"b"),/original bag/);
});
