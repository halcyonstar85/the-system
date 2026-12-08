import test from "node:test";
import assert from "node:assert/strict";
import {corpseHasActions,corpseLootStatus} from "../scripts/corpse-loot.mjs";
const exhausted={allowed:false},available={allowed:true},complete={status:"complete"};
test("fully exhausted corpses do not open interaction menus",()=>{
 assert.equal(corpseHasActions(complete,null,exhausted),false);
 assert.equal(corpseHasActions(complete,{rows:[],pending:null},exhausted),false);
 assert.equal(corpseHasActions({status:"pending"},null,exhausted),false);
});
test("remaining harvest or treasure remains accessible",()=>{
 assert.equal(corpseHasActions(complete,null,available),true);
 assert.equal(corpseHasActions(null,null,exhausted),true);
 assert.equal(corpseHasActions({status:"recruiting"},null,exhausted),true);
 assert.equal(corpseHasActions({status:"ready"},null,exhausted),true);
 assert.equal(corpseHasActions(complete,{rows:[{quantity:1}],pending:null},exhausted),true);
 assert.equal(corpseLootStatus(complete,{rows:[{quantity:1}]}).label,"Open Loot Chest");
});
