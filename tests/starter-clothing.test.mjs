import test from "node:test";
import assert from "node:assert/strict";
import {sideJumpsuitData,grantSideJumpsuit} from "../scripts/starter-clothing.mjs";
test("S.I.D.E. jumpsuit is equipped mundane clothing, not armor or a usable ability",()=>{
 const item=sideJumpsuitData(),s=item.system;
 assert.equal(item.name,"S.I.D.E. Jumpsuit");assert.equal(item.type,"equipment");assert.equal(s.type.value,"clothing");
 assert.equal(s.equipped,true);assert.equal(s.quantity,1);assert.equal(s.armor.value,0);assert.equal(s.armor.magicalBonus,"");
 assert.equal(s.weight.value,0);assert.equal(s.price.value,0);assert.equal(s.attunement,"");assert.equal(s.attuned,false);
 assert.deepEqual(item.effects,[]);assert.deepEqual(s.activities,{});assert.deepEqual(s.properties,[]);
});
test("starter clothing is only issued once per draft",async()=>{
 const items=[],actor={items,async createEmbeddedDocuments(type,data){assert.equal(type,"Item");const added=data.map(d=>({...d,getFlag:(ns,key)=>d.flags?.[ns]?.[key]}));items.push(...added);return added;}};
 const first=await grantSideJumpsuit(actor);assert.equal(await grantSideJumpsuit(actor),first);assert.equal(items.length,1);
});
