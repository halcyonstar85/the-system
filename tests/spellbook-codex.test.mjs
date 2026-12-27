import test from "node:test";
import assert from "node:assert/strict";
import {spellSlots} from "../scripts/spellbook-codex.mjs";
const slots={spell1:{max:4,value:4},spell2:{max:2,value:0},pact:{max:1,level:3,value:1},spell4:{max:0},resource:{max:8}};
const keys=system=>spellSlots({system},slots).map(([k])=>k);
test("codex retains empty eligible slots for disabled display and checks pact level",()=>{
 assert.deepEqual(keys({level:2,method:"spell"}),["spell2","pact"]);
 assert.deepEqual(keys({level:4}),[]);
});
test("cantrips, innate and fixed spells have no slot picker",()=>{
 for(const system of [{level:0},{level:1,method:"innate"},{level:1,canScale:false}])assert.deepEqual(keys(system),[]);
});
