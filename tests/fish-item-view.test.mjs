import test from "node:test";
import assert from "node:assert/strict";
import {fishStatRows} from "../scripts/fish-item-view.mjs";
test("caught fish shows actual weight and price instead of original roll",()=>{
 const rows=fishStatRows({weight:{value:184},price:{value:20,denomination:"gp"}},{weight:184,dc:14},{creature:"large beast",level:"4",dc:"14",weight:"19d10+95"});
 assert.deepEqual(rows,[{label:"Creature",value:"Large beast"},{label:"Fish level",value:"4"},{label:"Caught weight",value:"184 lb"},{label:"Catch DC",value:"14"},{label:"Market value",value:"20 gp"}]);
});
test("uncaught fish shows weight formula and base DC",()=>{
 const rows=fishStatRows({},null,{weight:"1d4+1",dc:"8",level:"1/8"});
 assert.ok(rows.some(r=>r.label==="Weight range (roll)"&&r.value==="1d4+1"));assert.ok(rows.some(r=>r.label==="Base catch DC"&&r.value==="8"));
});
