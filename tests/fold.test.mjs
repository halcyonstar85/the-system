import {test} from "node:test";
import assert from "node:assert/strict";
import {features,foldFeature,PRICE,FOLD} from "../scripts/fold-data.mjs";
import {awardInto,BUILTINS,matchesReward} from "../scripts/system-cache-model.mjs";
import {buildFold,foldDoc} from "../scripts/fold.mjs";
test("one curated crystal per character, never ordinary loot",()=>{
 const items=[],tx={setAchievementRecords(records){this.achievementRecords=records;},add(i){items.push(i);}};
 const grant=()=>awardInto(tx,{getFlag:()=>null},PRICE,BUILTINS[PRICE]);
 assert.ok(grant());assert.equal(grant(),null);assert.equal(items.length,1);
 const cache=items[0].flags["the-system"].systemCache;
 assert.equal(cache.kind,"custom");assert.equal(cache.contents.length,1);
 const i=cache.contents[0];assert.equal(i.flags["the-system"].consumable.name,FOLD);
 assert.equal(matchesReward(i,{kind:"ascension"}),false);
});
test("native feature activities consume only limited resources",()=>{
 for(const row of features){
  const item=foldFeature(row),activity=Object.values(item.system.activities??{})[0];
  assert.equal(activity?.activation.type??"",row[3]);
  if(row[5]){
   assert.equal(activity.consumption.targets[0].type,"itemUses");
   assert.equal(item.system.uses.recovery[0].period,"lr");
  }else assert.equal(item.system.uses,undefined);
  if(row[1]==="domain")assert.equal(activity.duration.concentration,false);
 }
});
test("GM loads unique packs twice without duplicating documents or changing grant references",async()=>{
 const packs=new Map();
 globalThis.game={user:{isActiveGM:true},packs};
 globalThis.foundry={utils:{randomID:()=>crypto.randomUUID()},documents:{collections:{CompendiumCollection:{createCompendium({name}){
  const collection="world."+name,docs=[];
  const pack={collection,docs,getDocuments:async()=>docs,configure(p){Object.assign(this,p);}};
  packs.set(collection,pack);return pack;
 }}}}};
 globalThis.Item={createDocuments(rows,{pack}){for(const i of rows){
  i.uuid=pack+"."+crypto.randomUUID();i.getFlag=(id,k)=>i.flags[id][k];packs.get(pack).docs.push(i);
 }return rows;}};
 await buildFold();const first=await foldDoc();await buildFold();assert.equal(await foldDoc(),first);
 assert.deepEqual(first.system.advancement.map(g=>[g.level,g.configuration.items.length]),[[2,2],[6,2],[10,2],[14,1]]);
 assert.deepEqual([...packs.values()].map(p=>p.docs.length),[8,1]);
});
