import {test} from "node:test";
import assert from "node:assert/strict";
import {orderSpells} from "../scripts/spellbook-codex.mjs";
test("Tactical Roster sorts spell ranges, times, names and levels without reordering actor items",()=>{
 const items=[["Shield",1,"1 Reaction","Self"],["Fire Bolt",0,"1 Action","120 ft"],["Find Familiar",1,"1 Hour","10 ft"],["Misty Step",2,"1 Bonus Action","30 ft"]];
 const sort=(column,dir=1)=>orderSpells(items.map(fields=>({fields,i:{name:fields[0]}})),column,dir).map(row=>row.i.name);
 assert.deepEqual(sort(3),["Shield","Find Familiar","Misty Step","Fire Bolt"]);
 assert.deepEqual(sort(2),["Fire Bolt","Misty Step","Shield","Find Familiar"]);
 assert.equal(sort(1,-1)[0],"Misty Step");
 assert.equal(sort(0)[0],"Find Familiar");
 assert.equal(items[0][0],"Shield");
});
