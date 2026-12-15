import test from "node:test";
import assert from "node:assert/strict";
import {inventoryStackKey,sameInventoryStack,stackNormalizationPlan,inventoryView,storageFits,acquisitionPlan,fishingInventory,requireResourceInventory,obeliskInRange} from "../scripts/inventory-storage.mjs";
import {gatheringAccess} from "../scripts/resource-access.mjs";
const ID="the-system";
function item(id,location,quantity=1,extra={}){
 const row={_id:id,name:"River Snake Scales",type:"loot",system:{quantity,rarity:"common"},flags:{[ID]:{material:"river-snake-scales",materialDefinition:{origin:"River Snake"},inventoryLocation:location}},...extra};
 return {...row,toObject:()=>structuredClone(row)};
}
const actor=items=>({items,system:{abilities:{str:{mod:1}}},getFlag:()=>null});
test("identical materials ignore bag provenance, but not rarity or species",()=>{
 const a=item("a","prepared",2),b=item("b","packed",3);
 b.flags[ID].inventoryCatchProfession="harvesting";
 assert.equal(sameInventoryStack(a,b),true);
 b.system.rarity="rare";assert.equal(sameInventoryStack(a,b),false);
 b.system.rarity="common";b.flags[ID].materialDefinition.origin="Other Snake";assert.equal(sameInventoryStack(a,b),false);
 assert.equal(inventoryStackKey({...a,type:"equipment"}),null);
 assert.equal(inventoryStackKey({...a,type:"consumable",name:"Potion of Healing",system:{type:{value:"potion"},quantity:1}}),null);
});
test("opening and refreshing inventory leaves deliberately separate stacks alone",()=>{
 const rows=[item("a","packed",20),item("b","packed",10),item("c","prepared",5)];
 const p=stackNormalizationPlan(actor(rows));
 assert.deepEqual(p.deletes,[]);assert.deepEqual(p.updates,[]);assert.deepEqual(p.creates,[]);
});
test("a newly acquired stack fills existing stacks without consolidating them",()=>{
 const rows=[item("a","prepared",20),item("b","prepared",10),item("new","prepared",5)];
 const p=stackNormalizationPlan(actor(rows),{acquiredIds:["new"]});
 assert.deepEqual(p.deletes,["new"]);
 assert.equal(p.updates.find(x=>x._id==="a")["system.quantity"],25);
 assert.ok(!p.updates.some(x=>x._id==="b"));
});
test("a full bag accepts a transfer when the existing matching stack has room",()=>{
 const i=item("a","prepared",20),j=item("b","packed",10);
 assert.equal(storageFits({used:1,capacity:1,items:[i],prepared:true},j),true);
});
test("fishing excludes packed and overflow items even when an obelisk exists",()=>{
 const a=actor([item("a","prepared"),item("b","packed"),item("c","overflow")]);
 assert.deepEqual(fishingInventory(a).map(i=>i._id),["a"]);
 assert.throws(()=>requireResourceInventory(a),/Overflow Pouch/);
 const v=inventoryView(actor([]),{prepared:1});
 v.zones.get("prepared").used=1;
 const potion={name:"Potion of Healing",type:"consumable",system:{quantity:1,type:{value:"potion"}}};
 assert.deepEqual(acquisitionPlan(v,potion,1,[],()=>false,{preparedOnly:true}).creates,[{location:"overflow",quantity:1}]);
});
test("all resource nodes reject overflow and obelisk distance does not restrict same-scene access",()=>{
 for(const profession of ["harvesting","mining","fishing","archaeology"])assert.equal(gatheringAccess({profession,uses:10,x:0,y:0},{centers:[{x:0,y:0}],overflow:true}).allowed,false);
 const scene={id:"scene"},tile={parent:scene,flags:{[ID]:{guildObelisk:{range:15}}},x:0,y:0},token={parent:scene,x:10000,y:10000,actor:{testUserPermission:()=>true}};
 assert.equal(obeliskInRange(token,tile,{}),true);
 assert.equal(obeliskInRange({...token,parent:{id:"other"}},tile,{}),false);
});

test("acquiring basic bait from another source fills an existing stack",()=>{
 const bait=(key,q,type,flags,price)=>item(key,"prepared",q,{name:"Fishing Bait",type,system:{quantity:q,rarity:"common",price},flags:{[ID]:{inventoryLocation:"prepared",...flags}}});
 const rows=[bait("a",8,"loot",{material:"bait",materialDefinition:{tags:["bait"]},craftWriteId:"a"},undefined),bait("b",7,"consumable",{professionPackKey:"old",craftWriteId:"b"},{value:5,denomination:"cp"})];
 const p=stackNormalizationPlan(actor(rows),{acquiredIds:["b"]});
 assert.equal(p.updates.find(x=>x._id==="a")["system.quantity"],15);assert.deepEqual(p.deletes,["b"]);
 assert.deepEqual(stackNormalizationPlan(actor(rows)).deletes,[]);
});

test("new bait fills a stack to 100 and creates only the remaining stack",()=>{
 const existing=item("a","prepared",95,{name:"Fishing Bait",type:"consumable",system:{quantity:95,rarity:"common"},flags:{[ID]:{inventoryLocation:"prepared"}}});
 const incoming={...existing,_id:"new",system:{...existing.system,quantity:30}};
 const v=inventoryView(actor([existing]));
 const p=acquisitionPlan(v,incoming,30,[existing],i=>sameInventoryStack(i,incoming));
 assert.equal(p.merges[0].quantity,5);assert.deepEqual(p.creates,[{location:"prepared",quantity:25}]);
});
