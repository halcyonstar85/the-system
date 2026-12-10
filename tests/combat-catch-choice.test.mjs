import test from "node:test";
import assert from "node:assert/strict";
import {combatCatchPrice,normalCombatCatch,beginCombatCatchPause} from "../scripts/fishing-combat.mjs";
test("explicit species combat values override the general tenfold rule",()=>{
 assert.deepEqual(combatCatchPrice("The fish’s Market Value becomes 14,000 gp if encountered as a Combat Catch.",{value:2800,denomination:"gp"}),{value:14000,denomination:"gp"});
 assert.deepEqual(combatCatchPrice("Combat Catch",{value:20,denomination:"gp"}),{value:200,denomination:"gp"});
});
test("declining combat produces an ordinary kept fish without a spawn link",()=>{
 const e={kind:"manual",caught:true,item:{name:"Venomserpent"},weight:15,encounter:{successes:1},combatActorUuid:"Actor.fish",special:"Combat Catch"};
 const n=normalCombatCatch(e);assert.equal(n.kind,"fish");assert.equal(n.disposition,"keep");assert.equal(n.combatActorUuid,null);assert.equal(e.combatActorUuid,"Actor.fish");
});

function pauseGameMock(paused=false){
 const calls=[];globalThis.game={user:{isGM:true},paused,togglePause(value,options){assert.equal(options.broadcast,true);calls.push(value);this.paused=value;return value;}};
 return calls;
}
test("combat catch pauses immediately and resumes after fish reward",()=>{
 const calls=pauseGameMock(),finish=beginCombatCatchPause();
 assert.equal(game.paused,true);assert.deepEqual(calls,[true]);
 finish();assert.equal(game.paused,false);assert.deepEqual(calls,[true,false]);
});
test("combat choice keeps the game paused",()=>{
 const calls=pauseGameMock(),finish=beginCombatCatchPause();finish(true);
 assert.equal(game.paused,true);assert.deepEqual(calls,[true]);
});
test("existing GM pause is preserved",()=>{
 const calls=pauseGameMock(true),finish=beginCombatCatchPause();finish();
 assert.equal(game.paused,true);assert.deepEqual(calls,[]);
});
test("overlapping decisions only resume after the last normal reward",()=>{
 const calls=pauseGameMock(),first=beginCombatCatchPause(),second=beginCombatCatchPause();
 first();assert.equal(game.paused,true);second();assert.deepEqual(calls,[true,false]);
});
test("overlapping combat choice prevents automatic resume",()=>{
 const calls=pauseGameMock(),first=beginCombatCatchPause(),second=beginCombatCatchPause();
 first(true);second();assert.equal(game.paused,true);assert.deepEqual(calls,[true]);
});
