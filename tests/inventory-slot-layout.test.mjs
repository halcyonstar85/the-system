import test from "node:test";
import assert from "node:assert/strict";
import {storageSlotLayout,storageSlotMovePlan,sameInventoryStack,storageSlotDropPlan,stackSize,inventorySplitPlan} from "../scripts/inventory-storage.mjs";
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

test("crafted and compendium Fishing Bait stacks of 8 and 7 merge into 15 despite bookkeeping",()=>{
 const bait=(key,q,position,definition,extra={})=>({...item(key,"Fishing Bait",position),system:{quantity:q,rarity:"common"},flags:{[ID]:{material:"bait",materialDefinition:definition,inventorySlotPosition:position,...extra}}});
 const a=bait("a",8,1,{name:"Fishing Bait",tags:["bait"]},{craftWriteId:"crafted",inventoryCatchProfession:"fishing"});
 const b=bait("b",7,4,{name:"Fishing Bait",tags:["bait"],baseId:"bait",img:"new.webp"},{professionPackKey:"material:bait",guildBankTransfer:"receipt"});
 b.flags.core={sourceId:"Compendium.world.ts-prof-materials.Item.bait"};
 b.flags.dnd5e={sourceId:"old",itemOrigin:"Compendium.world.ts-prof-materials.Item.bait"};
 assert.equal(stackSize(a),100);assert.ok(sameInventoryStack(a,b));
 const p=storageSlotDropPlan(view(zone([a,b]),zone([])),a,"prepared",4,"b");
 assert.deepEqual(p.deletes,["a"]);assert.equal(p.mergedInto,"b");
 assert.equal(p.patches.find(x=>x._id==="b")["system.quantity"],15);
 const cross=storageSlotDropPlan(view(zone([a]),zone([b])),a,"packed",4,"b");
 assert.equal(cross.patches.find(x=>x._id==="b")["system.quantity"],15);
 b.system.quantity=97;
 const partial=storageSlotDropPlan(view(zone([a,b]),zone([])),a,"prepared",4,"b");
 assert.deepEqual(partial.deletes,[]);
 assert.equal(partial.patches.find(x=>x._id==="b")["system.quantity"],100);
 assert.equal(partial.patches.find(x=>x._id==="a")["system.quantity"],5);
 b.flags[ID].materialDefinition.masterwork=true;assert.equal(sameInventoryStack(a,b),false);
 b.flags[ID].materialDefinition.masterwork=false;b.system.rarity="rare";assert.equal(sameInventoryStack(a,b),false);
 b.system.rarity="common";b.flags[ID].materialDefinition.origin="Different creature";assert.equal(sameInventoryStack(a,b),false);
});
test("equivalent denominations merge but different unit values or unidentified status do not",()=>{
 const a=item("a","Iron Ore",1),b=item("b","Iron Ore",4);
 for(const x of [a,b]){x.flags[ID].material="iron";x.flags[ID].materialDefinition={tags:["ore"]};}
 a.system.price={value:1,denomination:"sp"};b.system.price={value:10,denomination:"cp"};
 assert.ok(sameInventoryStack(a,b));
 b.system.price.value=11;assert.equal(sameInventoryStack(a,b),false);
 b.system.price.value=10;b.system.identified=false;assert.equal(sameInventoryStack(a,b),false);
});

test("basic crafted and native purchased bait merge despite type, price and source differences",()=>{
 const crafted={...item("a","Fishing Bait",1),system:{quantity:8,rarity:"common"},flags:{[ID]:{material:"bait",materialDefinition:{tags:["bait"],level:0},[POS]:1,craftedRecipe:"fishing-bait"}}};
 const purchased={...item("b","Fishing Bait",4),type:"consumable",system:{quantity:7,rarity:"common",price:{value:5,denomination:"cp"},description:{value:"Original vendor description"},uses:{max:"1",spent:0}},flags:{[ID]:{[POS]:4,professionPackKey:"material:bait"},ddbimporter:{id:123},core:{sourceId:"Compendium.io.Item.bait"}}};
 assert.ok(sameInventoryStack(crafted,purchased));
 assert.equal(stackSize(crafted),100);assert.equal(stackSize(purchased),100);
 const p=storageSlotDropPlan(view(zone([crafted,purchased]),zone([])),crafted,"prepared",4,"b");
 assert.equal(p.patches.find(x=>x._id==="b")["system.quantity"],15);assert.deepEqual(p.deletes,["a"]);
 purchased.flags[ID].artificialFly="fly";assert.equal(sameInventoryStack(crafted,purchased),false);delete purchased.flags[ID].artificialFly;
 purchased.name="Desert Fishing Bait";assert.equal(sameInventoryStack(crafted,purchased),false);
 purchased.name="Fishing Bait";purchased.system.rarity="rare";assert.equal(sameInventoryStack(crafted,purchased),false);
});

test("split 15 bait into 8 and 7, keep the source slot and reserve an empty slot",()=>{
 const a=item("a","Fishing Bait",1);a.system.quantity=15;a.flags[ID].material="bait";
 const z=zone([a]),v=view(z,zone([]));
 const split=inventorySplitPlan(v,a,7);
 assert.deepEqual(split,{location:"prepared",slot:0,remaining:8,quantity:7});
 a.system.quantity=split.remaining;
 const b=item("b","Fishing Bait",split.slot);b.system.quantity=split.quantity;b.flags[ID].material="bait";
 const after=view(zone([a,b]),zone([]));
 const p=storageSlotDropPlan(after,b,"prepared",1,"a");
 assert.equal(p.patches.find(x=>x._id==="a")["system.quantity"],15);assert.deepEqual(p.deletes,["b"]);
 assert.throws(()=>inventorySplitPlan(view({capacity:1,items:[{...a,flags:{[ID]:{material:"bait",[POS]:0}}}]},zone([])),a,3),/free inventory slots/);
});

test("bait stacks hold 100, while meals, fish and ordinary materials retain their previous limits",()=>{
 const bait=item("a","Forest Fishing Bait",1);bait.type="consumable";
 const fly=item("b","Artificial Fly Fishing Bait",2);fly.type="consumable";fly.flags[ID].artificialFly="fly";
 const charge=item("c","Tinker Fishing Charge",3);charge.type="consumable";charge.flags[ID].tinkerBait="blast";
 const meal=item("d","Cooked Fish",4);meal.flags[ID].meal={tempHP:2};
 const fish=item("e","River Trout",5);fish.flags[ID].materialDefinition={tags:["fish","food"]};
 for(const i of [bait,fly,charge])assert.equal(stackSize(i),100);
 assert.equal(stackSize(meal),20);assert.equal(stackSize(fish),20);assert.equal(stackSize(item("ore","Iron Ore",0)),50);
 const a=item("a","Fishing Bait",1),b=item("b","Fishing Bait",4);
 a.system.quantity=40;b.system.quantity=90;
 const v=view(zone([a,b]),zone([]));
 const p=storageSlotDropPlan(v,a,"prepared",4,"b");
 assert.equal(p.patches.find(x=>x._id==="b")["system.quantity"],100);
 assert.equal(p.patches.find(x=>x._id==="a")["system.quantity"],30);
 assert.deepEqual(inventorySplitPlan(v,b,45),{location:"prepared",slot:0,quantity:45,remaining:45});
});
