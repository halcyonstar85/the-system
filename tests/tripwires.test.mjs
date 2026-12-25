import test from "node:test";
import assert from "node:assert/strict";
import {distance,inspectPath,detects,outcome} from "../scripts/tripwire-rules.mjs";
import {gmGroupActions,GM_GROUPS} from "../scripts/gm-controls-layout.mjs";
const p=(x,y)=>({x,y});
const w={id:"wire",state:"armed",seen:[],a:p(0,0),b:p(200,0),passiveDC:14,passiveRange:15,activeDC:12,activeRange:10,disarmDC:16,dispelDC:18};
test("GM can configure traps with no character selected",()=>{
 const a=GM_GROUPS.world.flatMap(g=>gmGroupActions(g,null)).find(x=>x.id==="traps");
 assert.equal(a.disabled,false);
});
test("passive range measured to nearest point, including endpoints",()=>{
 assert.equal(distance(p(-3,4),w.a,w.b),5);
 assert.equal(inspectPath(w,[p(100,300)],.05,14),"found");
 assert.equal(inspectPath(w,[p(100,301)],.05,25),null);
 assert.equal(inspectPath(w,[p(100,300)],.05,13),null);
 assert.equal(inspectPath(w,[p(-500,200),p(500,200)],.05,14),"found");
});
test("only Perception and Investigation, independent range and DC",()=>{
 for(const skill of ["inv","prc"]){
  assert.ok(detects(w,p(100,200),.05,skill,12));
  assert.ok(!detects(w,p(100,201),.05,skill,20));
  assert.ok(!detects(w,p(100,200),.05,skill,11));
 }
 assert.ok(!detects(w,p(0,0),.05,"per",25));
});
test("crossing and landing trigger, approach to anchor and waypoints around do not",()=>{
 for(const y of [0,500])assert.equal(inspectPath(w,[p(100,-500),p(100,y)],.05,0),"triggered");
 assert.equal(inspectPath(w,[p(100,-500),w.a],.05,0),null);
 assert.equal(inspectPath(w,[p(100,-500),p(-200,0),p(100,500)],.05,0),null);
});
test("disarm methods, failure policy and spell DC",()=>{
 const magic={...w,magic:true};
 assert.equal(outcome(w,"tools",16),"disarmed");
 assert.equal(outcome(w,"arcana",20),null);
 assert.equal(outcome(magic,"tools",20),null);
 assert.equal(outcome(magic,"arcana",16),"disarmed");
 assert.equal(outcome(magic,"dispel",16),"failed");
 assert.equal(outcome(magic,"dispel",18),"disarmed");
 assert.equal(outcome({...w,onFail:true},"tools",15),"triggered");
 assert.equal(outcome({...magic,onFail:true},"dispel",null),null);
});
test("GM hooks serialize discovery, refuse distant attempts, resolve a check only once",async()=>{
 const events={},alerts=[];
 globalThis.Hooks={on:(name,fn)=>events[name]=fn};
 globalThis.ChatMessage={getWhisperRecipients:()=>[],create:async data=>alerts.push(data)};
 const user={id:"u",character:{id:"a"}},gm={id:"gm",isGM:true};
 let list=[structuredClone(w)];
 const s={id:"s",grid:{distance:5,size:100},getFlag:()=>list,setFlag:async(_id,_k,data)=>{list=data;}};
 const t={parent:s,id:"t",x:0,y:150,width:1,height:1,actor:{id:"a",type:"character",hasPlayerOwner:true,testUserPermission:()=>true,system:{skills:{prc:{passive:13}}},items:[{type:"tool",system:{type:{baseItem:"thief"}}}]}};
 s.tokens=Object.assign([t],{get:()=>t});
 globalThis.game={user:gm,users:Object.assign([gm,user],{activeGM:gm}),scenes:{get:()=>s}};
 await import("../scripts/tripwires.mjs");
 await events.createToken(t);
 assert.deepEqual(list[0].seen,[]);
 const msg={type:"check",author:user,speaker:{scene:"s",token:"t",actor:"a"},system:{skill:"prc"},rolls:[{total:16}],getFlag:()=>null};
 events.createChatMessage(msg);
 const check={...msg,system:{tool:"thief",ability:"dex"},getFlag:()=>({scene:"s",token:"t",id:"wire",method:"tools"})};
 events.createChatMessage(check);
 await events.createToken(t);
 assert.deepEqual(list[0].seen,["u"]);
 assert.equal(list[0].state,"armed");
 t.y=0;
 events.createChatMessage(check);
 events.createChatMessage(check);
 await events.createToken(t);
 assert.equal(list[0].state,"disarmed");
 assert.equal(alerts.length,1);
});
