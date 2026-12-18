import test from "node:test";
import assert from "node:assert/strict";
import {inventoryView,bagData,universalBagData,displayedInventoryZones,inventoryDragScrollVelocity,highlightInventoryDragSlot,inventoryActionPosition,inventoryDropDestination,storageSlotDropPlan,PACKED_KEY,POTION_BELT_KEY} from "../scripts/inventory-storage.mjs";
const ID="the-system",equip=(id,p,slot)=>{const data=p?bagData(0,p):universalBagData(0);return {...data,_id:id,flags:{[ID]:{...data.flags[ID],inventoryBagEquipped:true,inventoryBagSlot:slot}}};};
const row=(id,loc,quantity=1)=>({_id:id,name:"Fishing Bait",type:"consumable",system:{quantity,rarity:"common"},flags:{[ID]:{inventoryLocation:loc,inventorySlotPosition:0}}});
const a={items:[equip("fish","fishing",0),equip("general",null,1),row("back","prepared",30),row("extra","fish",20),row("packed",PACKED_KEY,10)],system:{abilities:{str:{mod:2}}}};
test("default backpack lists active storage and six external rack slots, never packed storage",()=>{
 const v=inventoryView(a),w={storage:"prepared"};
 assert.deepEqual(displayedInventoryZones(w,v).map(z=>z.key),["prepared","fish","general","external-rope","external-bedroll","external-tool","external-utility","external-torch","external-supplies"]);
 assert.deepEqual(displayedInventoryZones({storage:"packed",showAll:true},v).map(z=>z.key),[PACKED_KEY]);
 assert.deepEqual(displayedInventoryZones({storage:"bag",bagId:"fish",showAll:true},v).map(z=>z.key),["fish"]);
});
test("section drop resolves actual bag rather than main backpack and preserves stack identity",()=>{
 const v=inventoryView(a),w={storage:"prepared"};
 const target={closest:s=>s==="[data-inventory-zone]"?{dataset:{inventoryZone:"fish"}}:null};
 assert.equal(inventoryDropDestination(w,v,target),"fish");
 const p=storageSlotDropPlan(v,a.items[2],"fish",0,"extra");
 assert.equal(p.patches.find(x=>x._id==="extra")["system.quantity"],50);
 assert.deepEqual(p.deletes,["back"]);
 const bad={closest:s=>s==="[data-inventory-zone]"?{dataset:{inventoryZone:"missing"}}:null};
 assert.equal(inventoryDropDestination(w,v,bad),null);
});
test("packed window has independent drop destination",()=>{
 const v=inventoryView(a),target={closest:s=>s===".ccs-bag-grid"?{}:null};
 assert.equal(inventoryDropDestination({storage:"packed"},v,target),PACKED_KEY);
 assert.equal(inventoryDropDestination({storage:"prepared"},v,target),"prepared");
});

test("drag edge scrolling accelerates, reverses and stops in the central area",()=>{
 assert.equal(inventoryDragScrollVelocity(250,100,400),0);
 assert.ok(inventoryDragScrollVelocity(105,100,400)<inventoryDragScrollVelocity(160,100,400));
 assert.ok(inventoryDragScrollVelocity(395,100,400)>inventoryDragScrollVelocity(340,100,400));
 assert.equal(inventoryDragScrollVelocity(99,100,400),-880);
 assert.equal(inventoryDragScrollVelocity(401,100,400),880);
 assert.equal(inventoryDragScrollVelocity(100,100,100),0);
});

test("only one hovered slot is highlighted, including empty or occupied tiles",()=>{
 const square=()=>{const classes=new Set();return {classes,classList:{add:k=>classes.add(k),remove:k=>classes.delete(k)}};};
 const occupied=square(),empty=square(),other=square(),root={contains:x=>x===occupied||x===empty},target=x=>({closest:()=>x});
 let previous=highlightInventoryDragSlot(root,target(occupied));assert.equal(previous,occupied);assert.ok(occupied.classes.has("ts-inv-drag-target"));
 previous=highlightInventoryDragSlot(root,target(empty),previous);assert.equal(previous,empty);assert.equal(occupied.classes.size,0);
 previous=highlightInventoryDragSlot(root,target(other),previous);assert.equal(previous,null);assert.equal(empty.classes.size,0);
 previous=highlightInventoryDragSlot(root,target(occupied),previous);assert.equal(highlightInventoryDragSlot(root,null,previous),null);assert.equal(occupied.classes.size,0);
});
test("compact actions anchor above the item, flip below near top, and stay in bounds",()=>{
 const b={left:0,top:25,right:400,bottom:500},p={width:180,height:80};
 assert.deepEqual(inventoryActionPosition({left:120,right:200,top:240,bottom:320},p,b),{left:70,top:155});
 assert.deepEqual(inventoryActionPosition({left:0,right:80,top:40,bottom:120},p,b),{left:6,top:125});
 assert.equal(inventoryActionPosition({left:340,right:420,top:450,bottom:530},p,b).left,214);
});

test("external gear rack is bounded and independently addressable",()=>{
 const torch={_id:"torch",name:"Torch",type:"loot",system:{quantity:10}};
 const v=inventoryView({...a,items:[...a.items,torch]});
 assert.equal(v.where.get("torch"),"external-torch");
 assert.equal(v.zones.get("external-torch").used,1);
 assert.equal(v.zones.get("external-torch").capacity,1);
 assert.equal(displayedInventoryZones({storage:"bag",bagId:"external-torch"},v)[0].key,"external-torch");
 assert.throws(()=>storageSlotDropPlan(v,a.items[2],"external-torch",0,"torch"),/cannot|fit|storage|slot|compatible/i);
});
