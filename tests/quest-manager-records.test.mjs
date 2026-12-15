import test from "node:test";
import assert from "node:assert/strict";
globalThis.Hooks??={once(){},on(){}};
globalThis.window??={addEventListener(){}};
const {questRecords,questRecordOrder,questActorName,questActorOrder,questLogRows,questWorldActors,questDeletionRecipients,questRemovalPatch,questObjectivePatch,objectiveRows,offeredQuestRecipients,questResponsePatch,wireQuestRecipientSelection}=await import("../scripts/quests.mjs");
test("incomplete quest templates remain editable without crashing sorting or descriptions",()=>{
 const raw={z:{id:"z",type:"dynamic",title:"Z Quest",objectives:[{id:"o",text:"Find it"}]},a:{type:"system"},b:{title:42,objectives:null},bad:null,deleted:false,"-=old":null};
 const view=questRecords(raw);
 assert.deepEqual(Object.keys(view),["z","a","b"]);
 assert.deepEqual(Object.values(view).sort(questRecordOrder).map(q=>q.id),["a","b","z"]);
 assert.equal(view.a.title,"Untitled Quest (a)");
 assert.deepEqual(view.a.objectives,[]);
 assert.equal(view.a.range,15);
 assert.equal(raw.a.title,undefined);
 assert.equal(raw.b.title,42);
 assert.equal(view.z.objectives[0].text,"Find it");
});
test("unnamed characters sort safely without changing actor documents",()=>{
 const actors=[{name:"Zeni",uuid:"Actor.z"},{id:"a",uuid:"Actor.a"},{name:"",id:"b",uuid:"Actor.b"}];
 assert.deepEqual(actors.slice().sort(questActorOrder).map(a=>a.uuid),["Actor.a","Actor.b","Actor.z"]);
 assert.equal(questActorName(actors[1]),"Unnamed Character (a)");
 assert.equal(actors[1].name,undefined);
});

const actor=(id,records={},tracked="")=>({uuid:id,type:"character",name:id,getFlag:(_m,k)=>k==="quests"?records:k==="trackedQuest"?tracked:undefined});
test("active and completed quest tabs separate objective-complete and explicit-complete quests",()=>{
 const raw={a:{status:"active",title:"A",objectives:[{done:false}]},b:{status:"active",title:"B",objectives:[{done:true}]},c:{status:"completed",title:"C",objectives:[]},d:{status:"offered"},e:{status:"declined"}};
 assert.deepEqual(questLogRows(raw,"active").map(q=>q.id),["a"]);
 assert.deepEqual(questLogRows(raw,"completed").map(q=>q.id),["b","c"]);
});
test("global deletion targets off-scene unlinked characters and stale trackers, clearing the record and tracker",()=>{
 const a=actor("Actor.a",{q:{type:"system",status:"active"}},"q"),b=actor("Scene.s.Token.b.Actor.b",{q:{type:"system",status:"completed"}}),c=actor("Actor.c",{},"q"),d=actor("Actor.d");
 const actors=questWorldActors([a,c,d],[{tokens:[{actor:a,actorLink:true},{actor:b,actorLink:false}]}]);
 assert.deepEqual(questDeletionRecipients(actors,"q").map(x=>x.uuid),[a.uuid,c.uuid,b.uuid]);
 assert.deepEqual(questRemovalPatch(a,"q"),{"flags.the-system.quests.-=q":null,"flags.the-system.trackedQuest":""});
 assert.deepEqual(questRemovalPatch(b,"q"),{"flags.the-system.quests.-=q":null});
 const completed=actor("Actor.e",{q:{type:"profession",status:"completed",advancement:{profession:"fishing",rank:20}}});
 assert.equal(questRemovalPatch(completed,"q",{preserveAdvancement:true})["flags.the-system.questAdvancementHistory.fishing-20"].status,"completed");
});
test("editing repeated objective text never creates duplicate IDs",()=>{
 let n=0;const rows=objectiveRows([{id:"old",text:"Find it"}],["Find it","Find it"],()=>String(++n));
 assert.deepEqual(rows.map(x=>x.id),["old","1"]);
});

test("finishing the last objective clears the tracker and saves completed status",()=>{
 const a=actor("Actor.a",{},"q"),objectives=[{id:"x",done:true}];
 assert.deepEqual(questObjectivePatch(a,"q",objectives),{"flags.the-system.quests.q.objectives":objectives,"flags.the-system.quests.q.status":"completed","flags.the-system.trackedQuest":""});
 assert.equal(questObjectivePatch(a,"q",[{id:"x",done:false}])["flags.the-system.quests.q.status"],"active");
});
test("deleted completed advancement history still unlocks the next rank",async()=>{
 const {advancementQuestRecords,advancementMilestones,pendingAdvancementGate}=await import("../scripts/profession-advancement.mjs");
 const gate=advancementMilestones("fishing")[0],row={type:"profession",status:"completed",advancement:{profession:"fishing",rank:20}};
 const a={getFlag:(_m,k)=>k==="questAdvancementHistory"?{"fishing-20":row}:{}};
 assert.equal(pendingAdvancementGate("fishing",gate.threshold-1,advancementQuestRecords(a)),null);
});

test("bulk accept targets only pending offers for the selected quest and preserves existing tracking",()=>{
 const a=actor("a",{q:{status:"offered"},other:{status:"active"}},"other"),b=actor("b",{q:{status:"offered"}}),c=actor("c",{q:{status:"completed"}}),d=actor("d",{q:{status:"declined"}}),e=actor("e",{q:{status:"active"}}),f=actor("f",{other:{status:"offered"}});
 assert.deepEqual(offeredQuestRecipients([a,b,c,d,e,f],"q"),[a,b]);
 assert.deepEqual(questResponsePatch(a,"q",true),{"flags.the-system.quests.q.status":"active"});
 assert.deepEqual(questResponsePatch(b,"q",true),{"flags.the-system.quests.q.status":"active","flags.the-system.trackedQuest":"q"});
 for(const x of [c,d,e,f])assert.equal(questResponsePatch(x,"q",true),null);
});
test("Select All toggles eligible recipients and reflects partial selection",()=>{
 const input=(checked=false)=>({checked,disabled:false,events:{},addEventListener(k,fn){this.events[k]=fn}});
 const master=input(),a=input(true),b=input(),disabled=input();
 disabled.disabled=true;
 const form={querySelector:()=>master,querySelectorAll:()=>[a,b,disabled].filter(x=>!x.disabled)};
 wireQuestRecipientSelection(form);
 assert.equal(master.indeterminate,true);
 master.checked=true;master.events.change();assert.equal(a.checked,true);assert.equal(b.checked,true);assert.equal(disabled.checked,false);assert.equal(master.indeterminate,false);
 b.checked=false;b.events.change();assert.equal(master.indeterminate,true);assert.equal(master.checked,false);
 master.checked=false;master.events.change();assert.equal(a.checked,false);assert.equal(b.checked,false);assert.equal(master.indeterminate,false);
});
