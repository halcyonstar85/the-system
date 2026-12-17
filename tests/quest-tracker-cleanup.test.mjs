import test from "node:test";
import assert from "node:assert/strict";
globalThis.Hooks??={once(){},on(){}};
globalThis.window??={addEventListener(){}};
const {trackedQuestRecord,staleQuestTrackerPatch}=await import("../scripts/quests.mjs");
const actor=(records,id)=>({getFlag:(_m,k)=>k==="quests"?records:k==="trackedQuest"?id:undefined});
const active={status:"active",objectives:[{text:"Find it",done:false}]};
test("deleted template never remains in tracker and tracked orphan is removed",()=>{
 const a=actor({old:active,other:active},"old"),templates={other:{}};
 assert.equal(trackedQuestRecord(a,templates),null);
 assert.deepEqual(staleQuestTrackerPatch(a,templates),{"flags.the-system.quests.-=old":null,"flags.the-system.trackedQuest":""});
});
test("missing or completed record clears tracking without deleting valid quest history",()=>{
 assert.deepEqual(staleQuestTrackerPatch(actor({},"q"),{q:{}}),{"flags.the-system.trackedQuest":""});
 assert.deepEqual(staleQuestTrackerPatch(actor({q:{status:"completed"}},"q"),{q:{}}),{"flags.the-system.trackedQuest":""});
 assert.equal(staleQuestTrackerPatch(actor({},""),{}),null);
});
test("active quest with existing template keeps tracking",()=>{
 const a=actor({q:active},"q");assert.equal(trackedQuestRecord(a,{q:{}}).id,"q");assert.equal(staleQuestTrackerPatch(a,{q:{}}),null);
});
test("orphaned completed advancement retains credit",()=>{
 const a=actor({q:{type:"profession",status:"completed",advancement:{profession:"fishing",rank:20}}},"q");
 assert.equal(staleQuestTrackerPatch(a,{})["flags.the-system.questAdvancementHistory.fishing-20"].status,"completed");
});
