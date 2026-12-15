import test from "node:test";
import assert from "node:assert/strict";
globalThis.Hooks??={once(){},on(){}};
globalThis.window??={addEventListener(){}};
const {questRecords,questRecordOrder,questActorName,questActorOrder}=await import("../scripts/quests.mjs");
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
