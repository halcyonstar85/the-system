import test from "node:test";
import assert from "node:assert/strict";
import {fishingTransactionState,fishingStateUnchanged,fishingRecoveryAction} from "../scripts/fishing-transaction.mjs";
import {settleFishingRecord,reserveFishingRecord} from "../scripts/shared-resource-uses.mjs";
function actor(){
 const professions={learned:{fishing:{xp:12}}};
 return {name:"Angler",flags:{unrelated:0},system:{abilities:{wis:{mod:2},str:{mod:1}},skills:{sur:{value:1}},attributes:{prof:2,hp:{value:12}}},items:[{_id:"bait",system:{quantity:5},flags:{"the-system":{inventoryLocation:"prepared"}},_stats:{modifiedTime:0}}],getFlag:()=>professions};
}
test("unrelated actor updates and item timestamps do not interrupt a cast",()=>{
 const a=actor(),before=structuredClone(fishingTransactionState(a));
 a.name="Renamed";a.flags.unrelated++;a.system.attributes.hp.value--;a.items[0]._stats.modifiedTime++;
 assert.equal(fishingStateUnchanged(before,a),true);
});
test("changed bait, bag placement, fishing stats or profession data invalidate a cast",()=>{
 for(const change of [a=>a.items[0].system.quantity--,a=>a.items[0].flags["the-system"].inventoryLocation="packed",a=>a.system.abilities.wis.mod++,a=>a.getFlag().learned.fishing.xp++]){
  const a=actor(),before=structuredClone(fishingTransactionState(a));change(a);
  assert.equal(fishingStateUnchanged(before,a),false);
 }
});
test("pre-write cancellation frees only the failed reservation, without consuming a cast",()=>{
 const r=reserveFishingRecord(reserveFishingRecord({used:0,fishingPending:[]},"one","a",2),"two","b",2);
 assert.equal(fishingRecoveryAction(null,"one",false),"release");
 const next=settleFishingRecord(r,"one");
 assert.equal(next.used,0);assert.deepEqual(next.fishingPending,[{id:"two",actor:"b"}]);
});
test("committed receipt wins; uncertain writes remain reserved",()=>{
 assert.equal(fishingRecoveryAction({id:"one",spent:true},"one",true),"settle");
 assert.equal(fishingRecoveryAction({id:"old",spent:true},"one",false),"release");
 assert.equal(fishingRecoveryAction(null,"one",true),"review");
});
