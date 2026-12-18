import test from "node:test";
import assert from "node:assert/strict";
import {ID,CACHE_FLAG,ACH_FLAG,BUILTINS,cacheData,cacheSpec,cacheFlag,cleanItem,depositRows,withdrawRows,occupied,matchesReward,loadCacheRewardRows,qualifiesCraft,awardInto} from "../scripts/system-cache-model.mjs";
import {inventoryView,acquisitionPlan,stackSize,slotCost,sameInventoryStack,storageItemArtwork} from "../scripts/inventory-storage.mjs";
const item=(name,type="loot",q=1,rarity="common",extra={})=>({name,type,system:{quantity:q,rarities:[rarity],source:{rules:"2014"}},flags:{[ID]:extra}});
test("sealed and persistent caches each consume one nonstackable inventory slot",()=>{
 for(const kind of ["error","custom","equipment","recipe","book","ascension","material"]){const c=cacheData({kind});assert.equal(stackSize(c),1);assert.equal(slotCost(c),1);assert.equal(sameInventoryStack(c,c),false);}
 assert.equal(cacheFlag(cacheData({kind:"error"})).capacity,12);
 assert.equal(cacheFlag(cacheData({kind:"material"})).count,3);
 assert.equal(cacheFlag(cacheData({kind:"equipment",rarity:"epic"})).count,1);
});
test("curated snapshots preserve gameplay data while removing inventory metadata",()=>{
 const source=item("Potion","consumable",4,"rare",{potion:true,inventoryLocation:"packed",gearSlot:"other",inventoryBagEquipped:true});
 source._id="source";source.system.equipped=true;
 const config=cacheSpec({kind:"custom",contents:[source]});
 assert.equal(config.contents[0].system.quantity,4);assert.equal(config.contents[0].flags[ID].potion,true);
 assert.equal(config.contents[0].flags[ID].inventoryLocation,undefined);assert.equal(config.contents[0]._id,undefined);
 assert.equal(config.contents[0].system.equipped,false);assert.equal(source.system.equipped,true);
 assert.throws(()=>cacheSpec({kind:"custom",contents:[cacheData({kind:"error"})]}),/Error Cache/);
});
test("Error Cache combines matching stacks, rejects capacity overflow and never mutates input",()=>{
 const ore=item("Iron Ore","loot",150,"common",{material:"iron"}),full=depositRows([],ore,100);
 assert.equal(occupied(full),2);assert.equal(full.length,2);assert.equal(full[0].system.quantity,50);
 const next=depositRows(full,ore,30);assert.equal(occupied(next),3);assert.equal(full.length,2);
 const weapons=Array.from({length:12},(_,i)=>item("Sword "+i,"weapon"));
 assert.throws(()=>depositRows(weapons,ore,1),/no free/);
 assert.throws(()=>depositRows([],cacheData({kind:"error"}),1),/cannot contain/);
 assert.equal(occupied(depositRows([],cacheData({kind:"equipment"}),1)),1);
 const out=withdrawRows(next,2,10);assert.equal(out.reward.system.quantity,10);assert.equal(out.next[2].system.quantity,20);assert.equal(next[2].system.quantity,30);
 assert.throws(()=>withdrawRows(next,2,31),/quantity/);
});
test("random cache matching honors actual native rarity, category and 2014 source",()=>{
 const epic=item("Blade","weapon",1,"veryRare");assert(matchesReward(epic,{kind:"equipment",rarity:"epic"}));assert(!matchesReward(epic,{kind:"equipment",rarity:"rare"}));
 const epicArmor=item("Plate","equipment",1,"veryRare");epicArmor.system.type={value:"heavy"};
 assert(matchesReward(epicArmor,{kind:"armor",rarity:"epic"}));assert(!matchesReward(epicArmor,{kind:"accessory"}));
 const b=item("Skill","consumable",1,"rare",{consumable:{kind:"book"}});assert(matchesReward(b,{kind:"book",rarity:"rare"}));assert(!matchesReward(b,{kind:"consumable"}));
 const r=item("Recipe","consumable",1,"rare",{consumable:{kind:"recipe"}});assert(matchesReward(r,{kind:"recipe"}));assert(!matchesReward(r,{kind:"book"}));
 const cr=item("Crystal","consumable",1,"rare",{consumable:{kind:"ascension"}});assert(matchesReward(cr,{kind:"ascension"}));
 assert(!matchesReward(cacheData({kind:"equipment"}),{kind:"loot"}));
 epic.system.source.rules="2024";assert(!matchesReward(epic,{kind:"equipment",rarity:"epic"}));
});
test("existing inventory routes rewards to overflow after the vacated cache slot is used",()=>{
 const rows=Array.from({length:11},(_,i)=>({...item("Weapon "+i,"weapon"),_id:"weapon-"+i,flags:{[ID]:{inventoryLocation:"prepared"}}}));
 const cache={...cacheData({kind:"equipment",rarity:"epic"}),_id:"cache"};cache.flags[ID].inventoryLocation="prepared";
 const actor=items=>({items,system:{abilities:{str:{value:10}}},flags:{[ID]:{}},getFlag:()=>undefined});
 const full=inventoryView(actor([...rows,cache]));assert.equal(full.zones.get("prepared").used,12);
 const freed=inventoryView(actor(rows));const plan=acquisitionPlan(freed,item("Epic Sword","weapon",1,"veryRare"),3);
 assert.deepEqual(plan.creates,[{location:"prepared",quantity:1},{location:"overflow",quantity:2}]);
});
test("achievement records and reward allocation happen together, only once",()=>{
 const actor={getFlag:()=>({})};const tx={achievementRecords:null,added:[],setAchievementRecords(r){this.achievementRecords=r;},add(data,q){this.added.push({data,q});}};
 const d=BUILTINS["web-of-regret"];assert(awardInto(tx,actor,"web-of-regret",d));
 assert.equal(tx.achievementRecords["web-of-regret"].title,d.title);assert.equal(tx.added.length,1);assert.equal(cacheFlag(tx.added[0].data).rarity,"uncommon");
 assert.equal(awardInto(tx,actor,"web-of-regret",d),null);assert.equal(tx.added.length,1);
 const crafted=item("Masterwork","weapon",1,"legendary",{masterwork:true});
 assert(qualifiesCraft({output:crafted}));assert(!qualifiesCraft({output:item("Ordinary","weapon",1,"legendary")}));assert(!qualifiesCraft({output:item("Masterwork","weapon",1,"veryRare",{masterwork:true})}));
});

test("skill-book lookup avoids projecting nested fields through legacy scalar data",async()=>{
 const legacy={...item("Skill Book","consumable",1,"rare",{consumable:{kind:"book"}}),_id:"legacy"};
 legacy.system.source=1;
 const revised={...item("Revised Book","consumable",1,"rare",{consumable:{kind:"book"}}),_id:"revised"};
 revised.system.source.rules="2024";
 const pack={
  getIndex:async({fields})=>{
   assert(fields.includes("system.source"));
   assert(!fields.some(field=>field.startsWith("system.source.")));
   assert(!fields.some(field=>field.startsWith("flags.the-system.materialDefinition.")));
   return [legacy,revised];
  },
  getDocuments:async()=>assert.fail("A successful index lookup should not load full documents")
 };
 const rows=await loadCacheRewardRows(pack);
 assert.deepEqual(rows.filter(row=>matchesReward(row,{kind:"book",rarity:"rare"})),[legacy]);
});

test("legacy index projection failures fall back to full documents",async()=>{
 const doc={...item("Skill Book","consumable",1,"rare",{consumable:{kind:"book"}}),id:"book"};
 const pack={
  getIndex:async()=>{throw Error("Cannot use 'in' operator to search for 'rules' in 1");},
  getDocuments:async()=>[doc]
 };
 assert.deepEqual(await loadCacheRewardRows(pack),[doc]);
 await assert.rejects(loadCacheRewardRows({...pack,getIndex:async()=>{throw Error("Permission denied");}}),/Permission denied/);
});

test("caches use category artwork and existing custom icons are preserved",()=>{
 const icon=kind=>cacheData({kind}).img;
 assert.match(icon("book"),/assets\/caches\/containment\/book\.webp$/);
 assert.notEqual(icon("book"),icon("error"));
 assert.equal(icon("equipment"),icon("armor"));
 const old={...cacheData({kind:"book"}),img:"icons/svg/item-bag.svg"};
 assert.equal(storageItemArtwork(old),icon("book"));
 assert.equal(storageItemArtwork({...old,img:"modules/the-system/assets/caches/book.webp"}),icon("book"));
 const custom="worlds/my-world/custom-book.webp";
 assert.equal(storageItemArtwork({...old,img:custom}),custom);
 assert.equal(storageItemArtwork({type:"loot",img:"icons/svg/item-bag.svg"}),"icons/svg/item-bag.svg");
});
