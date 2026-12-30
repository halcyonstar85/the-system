import test from "node:test";
import assert from "node:assert/strict";
import {roomAtPoint,tokenOrigin,sameRoomResources,natureSearchDC,actionText,turnEntry,changeTurnEntry,spendTurnEntry,actionKey} from "../scripts/dungeon-turn-rules.mjs";
const plan={grid:{size:100,x:100,y:200},layout:{rooms:[{id:1,x:0,y:0,w:4,h:4,elevation:0},{id:2,x:4,y:0,w:4,h:4,elevation:0},{id:3,x:0,y:0,w:4,h:4,elevation:10}]}};
const node=(id,x,y,profession="harvesting",elevation=0)=>({id,x,y,profession,elevation,uses:1,rank:1});
test("same room only, including outdoor boundaries and overlapping floors",()=>{
 const origin=tokenOrigin({x:100,y:200,width:1,height:1,elevation:0},plan);
 assert.equal(roomAtPoint(plan,origin),1);
 const nodes=[node("far-in-room",490,590),node("next-room",500,250),node("upper-floor",150,250,"mining",10),node("fish",180,270,"fishing"),node("depleted",200,250),node("known",210,250),node("wrong-assignment",220,250),node("hidden",230,250),node("other",240,250,"archaeology")];
 nodes[7].hidden=true;
 assert.deepEqual(sameRoomResources(nodes,{plan,origin,used:n=>n.id==="depleted"?1:0,revealed:n=>n.id==="known",assignedRoom:n=>n.id==="wrong-assignment"?2:null}).map(n=>n.id),["far-in-room","fish"]);
 assert.deepEqual(sameRoomResources(nodes,{plan,origin:{x:99,y:250,elevation:0}}),[]);
 assert.equal(roomAtPoint(plan,{x:150,y:250,elevation:10}),3);
 assert.equal(natureSearchDC(1),10);assert.equal(natureSearchDC(50),28);
});
test("ready must select an action; completed action cannot change; new turn resets",()=>{
 const row=turnEntry({},"Actor.a",4,"j");
 assert.throws(()=>changeTurnEntry(row,"",true),/Choose/);
 const chosen=changeTurnEntry(row,"gather",false);
 const spent=spendTurnEntry(chosen,"gather");
 assert.throws(()=>spendTurnEntry(spent,"gather"),/already/);
 assert.throws(()=>changeTurnEntry(spent,"search",false),/already/);
 const ready=changeTurnEntry(spent,"gather",true);
 assert.equal(ready.ready,true);
 assert.throws(()=>spendTurnEntry(ready,"gather"),/not ready/);
 const state={entries:{[actionKey("Actor.a")]:ready}};
 assert.equal(turnEntry(state,"Actor.a",4,"j").ready,true);
 assert.equal(turnEntry(state,"Actor.a",5,"j").ready,false);
 assert.equal(turnEntry(state,"Actor.a",4,"other").ready,false);
 assert.equal(turnEntry({},"Actor.a",4,"j",{turn:4,major:"gather"}).spent,true);
});

test("Other Action carries the player's own words, and nothing else does",()=>{
 const row=turnEntry({},"Actor.a",4,"j"),other=changeTurnEntry(row,"other",true,"  singing  to the\n eggs ");
 assert.equal(other.note,"singing to the eggs");assert.equal(actionText(other),"singing to the eggs");
 assert.equal(actionText(changeTurnEntry(row,"other",false)),"Other Action");
 assert.equal(changeTurnEntry(row,"other",false,"x".repeat(500)).note.length,80);
 const search=changeTurnEntry({...other,ready:false},"search",false,"left over");assert.equal(search.note,"");assert.equal(actionText(search),"Nature Survey");
});
