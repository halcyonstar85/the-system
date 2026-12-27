import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const source=readFileSync(new URL("../scripts/character-sheet.mjs",import.meta.url),"utf8");
const item={type:"spell",name:"Shield",id:"abc"};
test("Tactical prompts once, rechecks the item and routes cast, details or cancel",async()=>{
 const w={actor:{items:new Map([[item.id,item]])},root:{isConnected:true}},calls=[];
 let answer="details";
 const ask=Function("sideChoice","useItemOptions","showItemDescription",source.slice(source.indexOf("async function tacticalChoice"),source.indexOf("function openSpellbook(a)"))+"return tacticalChoice")(
  async options=>{assert.deepEqual(options.buttons.map(b=>b.label),["Cast Spell","View Details"]);calls.push("prompt");return answer;},
  i=>calls.push("cast "+i.name),(a,i)=>calls.push("details "+i.name));
 await Promise.all([ask(w,item,{detail:1}),ask(w,item,{detail:1})]);
 answer="cast";await ask(w,item,{detail:0});await ask(w,item,{detail:2});
 answer=null;await ask(w,item,{detail:1});
 answer="cast";w.actor.items.clear();await ask(w,item,{detail:1});
 assert.deepEqual(calls,["prompt","details Shield","prompt","cast Shield","prompt","prompt"]);
});
test("Tactical context menu provides direct spell actions",async()=>{
 const actions={};
 Function("w","item","event","owned","add","useItemOptions","showItemDescription","a",source.slice(source.indexOf('if(w.layout==="tactical"&&item.type==="spell")'),source.indexOf('else add("View Item"')))({layout:"tactical"},item,{},true,(k,icon,cb)=>actions[k]=cb,i=>i.id,(a,i)=>i.name,{});
 assert.equal(actions["Cast Spell"](),"abc");assert.equal(actions["View Details"](),"Shield");
});
