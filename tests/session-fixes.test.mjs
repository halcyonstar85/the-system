import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const src=name=>readFileSync(new URL("../scripts/"+name+".mjs",import.meta.url),"utf8");
const section=(s,start,end)=>{const a=s.indexOf(start),b=s.indexOf(end,a+1);assert.ok(a>=0&&b>a);return s.slice(a,b);};
const sheet=src("character-sheet");
test("vendor filter matches only visible names and clears",()=>{
 const match=Function(section(src("shops"),"function matchesWare","function installTradeTotal")+"return matchesWare")();
 assert.ok(match("Potion of Healing"," HEAL "));assert.ok(!match("Unknown potion","healing"));assert.ok(match("Sword",""));
});
test("armor swap removes every existing suit but keeps shield",async()=>{
 const swap=Function("possibleSlots","requirePrepared","isStorageBag","isTorch","unequipPatch","equippedSlots",section(sheet,"function bodyArmor","async function toggleEquip")+"return equipToSlot")(i=>[i.slot],()=>{},()=>false,()=>false,(a,i)=>({_id:i.id,"system.equipped":false}),()=>({placed:new Map()}));
 let result;
 const a={uuid:"A",isOwner:true,updateEmbeddedDocuments:(t,p)=>{result=p;}};
 a.items=["body","off","body","body"].map((slot,id)=>({id,slot,type:"equipment",parent:a,isOwner:true,system:{equipped:id!==3}}));
 await swap(a,a.items[3],"body");assert.deepEqual(result.map(i=>[i._id,i["system.equipped"]]),[[0,false],[2,false],[3,true]]);
 await assert.rejects(swap(a,a.items[3],"other"),/body slot/);
});
test("Wild Shape reflects native spent uses and Archdruid",()=>{
 const render=Function(section(sheet,"function wildShapePool","function paintSpellbook")+"return wildShapeSlots")();
 const a={items:[{type:"feat",name:"Wild Shape",system:{uses:{max:2,spent:1}}}]};
 assert.equal(render(a).match(/aria-pressed="true"/g).length,1);assert.match(render(a),/Restore/);
 a.classes={druid:{system:{levels:20}}};assert.match(render(a),/∞/);
});
test("Thunderwave cannot be placed downrange, preserves valid side placement",()=>{
 const {anchorWave,inWaveReach}=Function(section(sheet,"function waveReach",'Hooks.on("dnd5e.preUseActivity"')+"return {anchorWave,inWaveReach}")();
 const g={size:100,distance:5},t={x:0,y:0,width:1,height:1,elevation:0};
 for(const x of [100,1200]){const shape={x,y:-100,width:300,height:300};anchorWave(shape,t,g);assert.equal(shape.x,100);assert.equal(shape.y,-100);}
 assert.ok(inWaveReach(t,{...t,x:300},g));assert.ok(!inWaveReach(t,{...t,x:400},g));
});
test("harvest combat lock respects scene and combat start",()=>{
 const game={combats:[{scene:{id:"A"},started:false}]};
 const guard=Function("game",section(src("professions"),"const combatHarvestMessage","async function resolveHarvest")+"return requireHarvestPeace")(game);
 guard({id:"A"});game.combats[0].started=true;guard({id:"B"});assert.throws(()=>guard({id:"A"}),/combat/);
});
test("AP offers a roll after average HP and preserves initial maximum",async()=>{
 const flow=Function("label","choose","option","Roll",section(src("advancement"),"async function applyFlow",'if(type==="ItemGrant")')+"} return applyFlow")(String,async()=>["roll"],String,class{async evaluate(){return {total:7}}});
 const results=[],apHealth=[],advancement={hitDieValue:8,toObject:()=>({type:"HitPoints"}),automaticApplicationValue:l=>({[l]:l===1?"max":"avg"}),apply:(l,data)=>results.push(data[l])};
 for(const level of [1,2,3])await flow({level,advancement},{apHealth});
 assert.deepEqual(results,["max",7,7]);assert.equal(apHealth.length,2);
});
