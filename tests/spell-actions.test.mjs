import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {installDefenses,defenseKind,shieldPoint} from "../scripts/defensive-spells.mjs";
import {anchor,step} from "../scripts/effect-clock.mjs";
const src=readFileSync(new URL("../scripts/character-sheet.mjs",import.meta.url),"utf8");
const segment=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
test("old and new shortcuts cast while items still open, hover resolves the source spell",async()=>{
 const item={type:"spell",isOwner:true},a={type:"character",isOwner:true,items:new Map([["abc",item]])};
 const game={user:{hotbar:{1:"m"}},macros:new Map([["m",{getFlag:()=>({actorUuid:"Actor.foo",action:"item:abc"})}]])};
 const api=Function("windows","useItemOptions","showItemDescription","game","fromUuidSync","ID",
 segment("export function shortcutParts","const draggableAction").replace("export ","")+
 segment("export async function runActorShortcut","async function runShortcut").replace("export ","")+
 segment("function hotbarSpell","const boundHotbars")+"return {runActorShortcut,hotbarSpell}")(new Map(),()=> "cast",()=>"details",game,()=>a,"the-system");
 for(const op of ["item","useitem"])assert.equal(await api.runActorShortcut(a,op+":abc"),"cast");
 assert.equal(api.hotbarSpell({dataset:{slot:"1"},querySelector:()=>null}),item);
 item.type="loot";assert.equal(await api.runActorShortcut(a,"item:abc"),"details");
});
test("Shield expires when the caster next acts on either side of the reaction",()=>{
 const p={id:"c",turn:1,round:3,order:["a","b","c"]};
 for(const index of [0,1,2]){
  const t=anchor(6,shieldPoint(p,index));
  assert.equal(step(t,p).left,6);
  assert.equal(step(t,{...p,turn:index,round:index===2?3:4}).left,0);
 }
});
test("usage chat applies real AC changes to the right recipient",async()=>{
 const hooks={},effects=[];
 globalThis.Hooks={on:(k,v)=>hooks[k]=v};
 globalThis.game={user:{targets:[]}};
 globalThis.ui={notifications:{info(){},warn:assert.fail}};
 globalThis.foundry={utils:{setProperty:(o,k,v)=>o.cast=v}};
 const actor=id=>({uuid:id,documentName:"Actor",isOwner:true,items:[],effects:[],createEmbeddedDocuments:async(t,[d])=>{effects.push([id,d]);return [{uuid:"effect"}];}});
 const caster=actor("caster"),ally=actor("ally");
 const item={uuid:"spell",type:"spell",actor:caster,name:"Mage Armor",system:{}};
 globalThis.fromUuidSync=id=>({caster,ally,spell:item})[id];
 globalThis.document={createElement:()=>({style:{},dataset:{},addEventListener(k,f){this.click=f;}})};
 installDefenses();
 game.user.targets=[{actor:ally}];
 for(const name of ["Mage Armor","Shield"]){
  item.name=name;
  const config={data:{}};
  hooks["dnd5e.preCreateUsageMessage"]({item},config);
  let b;
  hooks["dnd5e.renderChatMessage"]({id:"card",getFlag:(id,k)=>k==="defensiveCast"?config.data.cast:null},{ownerDocument:document,querySelector:selector=>selector===".message-content"?{after:button=>b=button}:null});
  assert.ok(b.textContent.startsWith("Apply Effect"));
  await b.click({preventDefault(){},stopPropagation(){}});
 }
 assert.deepEqual(effects.map(([id,d])=>[id,d.system.changes[0].key,d.system.changes[0].value,d.duration.value]),[["ally","system.attributes.ac.calc","mage",28800],["caster","system.attributes.ac.bonus","5",1]]);
 item.name="Mage Armor";
 const old={type:"usage",system:{targets:new Map([["t",{actor:ally.uuid}]])},getFlag:()=>null,getAssociatedItem:()=>item};
 let legacy;
 hooks["dnd5e.renderChatMessage"](old,{ownerDocument:document,querySelector:()=>null,append:b=>legacy=b});
 assert.equal(legacy.dataset.tsDefense,"mage");
 assert.equal(defenseKind({type:"spell",name:"Shield of Faith"}),null);
});
