import assert from "node:assert/strict";
import {test} from "node:test";
import {reviveCrystal,deadCharacter,rollReviveCrystal,reviveState,costOperation,revivalCleanup} from "../scripts/revive-rules.mjs";
import {validCorpseLootRow} from "../scripts/corpse-item-policy.mjs";
const raid={getFlag:(_,k)=>k==="raidBoss"};
test("1% only for raid bosses, including inherited actor flags",()=>{
 assert(rollReviveCrystal(raid,()=>0));assert(rollReviveCrystal({actor:raid},()=>.00999));
 assert(!rollReviveCrystal(raid,()=>.01));assert(!rollReviveCrystal({getFlag:()=>false},()=>0));
 assert(validCorpseLootRow({kind:"item",item:reviveCrystal()}));
});
test("0 HP is insufficient without actual death",()=>{
 const a={type:"character",system:{attributes:{hp:{value:0},death:{failure:2}}},statuses:new Set(["unconscious"])};
 assert(!deadCharacter(a));a.system.attributes.death.failure=3;assert(deadCharacter(a));
 a.system.attributes.death.failure=0;a.statuses.add("dead");assert(deadCharacter(a));
 a.system.attributes.hp.value=1;assert(!deadCharacter(a));a.type="npc";a.system.attributes.hp.value=0;assert(!deadCharacter(a));
});
test("progression retains lines, books and initial choice",()=>{
 const s={level:9,approved:true,respecAuthorization:"old",initial:"wizard",books:[{key:"book"}],lines:{wizard:{acquiredVia:"initial"},fighter:{acquiredVia:"crystal",ascension:"Champion"}}};
 const next=reviveState(s,"wizard");assert.equal(next.level,1);assert(!next.approved);assert(!next.respecAuthorization);
 assert.deepEqual(next.lines,s.lines);assert.deepEqual(next.books,s.books);
 assert.throws(()=>reviveState(s,"rogue"));assert.throws(()=>reviveState({...s,recoveryIncomplete:true},"wizard"));
});
test("only one crystal is spent",()=>{
 const i={...reviveCrystal(),id:"c",getFlag:(id,k)=>i.flags[id][k]};
 assert.deepEqual(costOperation(i).ids,["c"]);i.system.quantity=3;assert.equal(costOperation(i).updates[0]["system.quantity"],2);
 i.system.quantity=0;assert.throws(()=>costOperation(i));
});
test("clear death, removed grants and only the revived combatant",()=>{
 const a={uuid:"Actor.A",effects:["dead","unconscious","blessed","other"].map(id=>({id,system:{type:id},getFlag:()=>null,origin:id==="other"?"Actor.A.Item.old":""}))};
 const ops=revivalCleanup(a,["old"],[{combatants:[{id:"a",actor:a,defeated:true},{id:"b",actor:{uuid:"Actor.B"},defeated:true}]}]);
 assert.deepEqual(ops[0].ids,["dead","unconscious","other"]);assert.deepEqual(ops[1].updates,[{_id:"a",defeated:false}]);
});
