import test from "node:test";
import assert from "node:assert/strict";
import {combatCatchPrice,normalCombatCatch} from "../scripts/fishing-combat.mjs";
test("explicit species combat values override the general tenfold rule",()=>{
 assert.deepEqual(combatCatchPrice("The fish’s Market Value becomes 14,000 gp if encountered as a Combat Catch.",{value:2800,denomination:"gp"}),{value:14000,denomination:"gp"});
 assert.deepEqual(combatCatchPrice("Combat Catch",{value:20,denomination:"gp"}),{value:200,denomination:"gp"});
});
test("declining combat produces an ordinary kept fish without a spawn link",()=>{
 const e={kind:"manual",caught:true,item:{name:"Venomserpent"},weight:15,encounter:{successes:1},combatActorUuid:"Actor.fish",special:"Combat Catch"};
 const n=normalCombatCatch(e);assert.equal(n.kind,"fish");assert.equal(n.disposition,"keep");assert.equal(n.combatActorUuid,null);assert.equal(e.combatActorUuid,"Actor.fish");
});
