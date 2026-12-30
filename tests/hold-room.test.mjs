import test from "node:test";
import assert from "node:assert/strict";
import {holdMapText,roomsAlong,holdRefusal,lastRoomEntered} from "../scripts/hold-room.mjs";
// Room 1, a two-square hallway, room 2, then room 3 right beside it.
const plan={sceneId:"s",tracker:{holdRooms:true},grid:{size:100,x:0,y:0},rooms:[{id:1,gm:"secret"}],layout:{rooms:[{id:1,name:"Secret name",x:0,y:0,w:4,h:4},{id:2,x:6,y:0,w:4,h:4},{id:3,x:10,y:0,w:4,h:4}]}};
const map=JSON.parse(holdMapText(plan)),token={width:1,height:1,elevation:0},p=(x,y=1)=>({x:x*100,y:y*100});
const walk=(...points)=>roomsAlong(map,{},token,points);
test("off unless switched on, and no room names or notes reach the players",()=>{
 assert.equal(holdMapText({...plan,tracker:{}}),"");assert.equal(holdMapText(null),"");
 assert(!holdMapText(plan).match(/secret/i));
});
test("a long drag sees every room on the way",()=>{
 assert.deepEqual(walk(p(1),p(12)),[1,null,2,3]);
 assert.equal(lastRoomEntered(walk(p(1),p(7))),2);
 assert.equal(lastRoomEntered(walk(p(1),p(5))),null);
 assert.equal(lastRoomEntered(walk(p(1),p(2))),null);
});
test("a new turn lets you leave, arriving holds you, hallways never do",()=>{
 assert.equal(holdRefusal(walk(p(1),p(7)),null),null);
 assert.equal(holdRefusal(walk(p(7),p(8)),2),null);
 assert.equal(holdRefusal(walk(p(7),p(5)),2),"held");
 assert.equal(holdRefusal(walk(p(9),p(10)),2),"held");
 assert.equal(holdRefusal(walk(p(4),p(5)),1),null);
 assert.equal(holdRefusal(walk(p(1),p(12)),null),"through");
 assert.equal(holdRefusal(walk(p(4),p(7),p(4)),null),"through");
});
test("big tokens count from their middle",()=>{
 assert.deepEqual(roomsAlong(map,{},{width:2,height:2,elevation:0},[p(4),p(5)]),[null,2]);
});
