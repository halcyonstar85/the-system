import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {spellOwner,preparationPools,restriction} from "../scripts/spell-preparation.mjs";
const src=readFileSync(new URL("../scripts/advancement.mjs",import.meta.url),"utf8");
const rule=Function(src.slice(src.indexOf("const FULL_SLOTS="),src.indexOf("function deltaLabel")).replaceAll("export function","function")+"return spellEntitlement;")();
const cls=(name,levels)=>({type:"class",name,system:{levels}});
const spell=(source,level=1,prepared=1)=>({name:"Spell",type:"spell",system:{level,prepared,canPrepare:true},flags:{"the-system":{progressionSource:source}}});
const actor=(items,int=3)=>({type:"character",items,system:{abilities:{int:{mod:int},wis:{mod:2},cha:{mod:4}}}});
test("wizard class rank 1–20 controls accessible levels and count",()=>{
 for(let n=1;n<=20;n++){
  const pool=preparationPools(actor([cls("Wizard",n)]),rule).get("wizard");
  assert.equal(pool.limit,n+3);assert.equal(pool.max,Math.min(9,Math.ceil(n/2)));
 }
 assert.equal(preparationPools(actor([cls("Wizard",3)],-4),rule).get("wizard").limit,1);
});
test("copied spells count independently of always prepared spells and cantrips",()=>{
 const copied=spell();copied.system.sourceItem="class:wizard";
 const list=[cls("Wizard",3),cls("Cleric",5),copied,spell("class:wizard",0),spell("class:wizard",1,2),spell("class:cleric"),...Array.from({length:5},()=>spell("class:wizard"))];
 const pools=preparationPools(actor(list),rule),wiz=pools.get("wizard");
 assert.equal(wiz.used,6);assert.equal(pools.has("cleric"),false);
 assert.match(restriction(spell("class:wizard",2,0),wiz),/6\/6/);
 assert.match(restriction(spell("class:wizard",3,0),wiz),/higher/);
 assert.equal(restriction(copied,wiz,true),"");
 list.push(spell("class:wizard"));assert.match(restriction(copied,preparationPools(actor(list),rule).get("wizard"),true),/7\/6/);
 assert.equal(spellOwner(spell("class:sorcerer"),pools),undefined);
});
test("non-Wizard lists never use Wizard limits or preparation controls",()=>{
 const pools=preparationPools(actor([cls("Paladin",3),cls("Druid",4),cls("Artificer",5)]),rule);
 assert.equal(pools.size,0);
 const mixed=preparationPools(actor([cls("Wizard",3),cls("Druid",3)]),rule);
 for(const source of ["class:druid","class:paladin",undefined]){
  const i=spell(source,2,0);assert.equal(spellOwner(i,mixed),undefined);
  assert.equal(restriction(i,spellOwner(i,mixed),true),"");
 }
 assert.equal(spellOwner(spell("class:wizard"),mixed).key,"wizard");
});
