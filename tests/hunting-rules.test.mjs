import test from "node:test";import assert from "node:assert/strict";import {creatureKey,defeatedCreatures,mergeHuntLog,knowledgeLevel,visibleKnowledge,bossVisionBook} from "../scripts/hunting-rules.mjs";
const actor={name:"Goblin",uuid:"Actor.goblin",type:"npc",system:{details:{cr:.25,type:{value:"humanoid"}},attributes:{hp:{value:0},ac:{value:15}},traits:{dr:{value:new Set(["fire"])},dv:{value:["cold"]}}}};
test("one credit per defeated token, repeated creatures count, encounter retries are idempotent",()=>{const profiles=defeatedCreatures([{id:"a",actor},{id:"b",actor},{id:"a",actor},{id:"c",actor:{...actor,type:"character"}}]);assert.equal(profiles.length,2);const result=mergeHuntLog({},profiles,"combat");assert.equal(result.entries[creatureKey(actor)].count,2);assert.equal(mergeHuntLog(result,profiles,"combat"),null);assert.equal(mergeHuntLog(result,profiles,"other").entries[creatureKey(actor)].count,4);});
test("unlock thresholds and boss concealment",()=>{assert.deepEqual([0,1,4,5,9,10].map(knowledgeLevel),[0,1,1,2,2,3]);assert.equal(visibleKnowledge(10,true,false).hp,false);assert.equal(visibleKnowledge(0,true,true).hp,true);assert.equal(visibleKnowledge(0,true,true).ac,false);assert.equal(visibleKnowledge(5,false,false).ac,true);});
test("Boss Vision is a rare general skill book",()=>{const b=bossVisionBook();assert.equal(b.system.rarity,"rare");assert.equal(b.flags["the-system"].consumable.key,"book:bossvision");assert.equal(b.flags["the-system"].consumable.feature.type,"feat");});

import {huntHarvestReceipt,harvestedFrom} from "../scripts/hunting-rules.mjs";
test("harvest records only actual recovered material, accumulates quantities, ignores duplicate requests and other creatures",()=>{
 const mats={hide:{name:"Goblin Hide",rarity:"common"},bone:{name:"Bone",rarity:"common"}},r=huntHarvestReceipt(actor,{hide:2,bone:0},mats,()=> "hide.svg"),r2=huntHarvestReceipt(actor,{hide:3},mats);
 const claims={a:{requestId:"1",huntingHarvest:r},duplicate:{requestId:"1",huntingHarvest:r},b:{requestId:"2",huntingHarvest:r2},other:{requestId:"3",huntingHarvest:{...r,creature:"other"}},old:{counts:{hide:9}}};
 const out=harvestedFrom(claims,creatureKey(actor));assert.equal(out.length,1);assert.equal(out[0].quantity,5);assert.equal(out[0].name,"Goblin Hide");
});

import {observedAttack,addObservedAttack,mergeObservedAttacks} from "../scripts/hunting-rules.mjs";
test("only actual targeted party attacks, including saves, are recorded and credited on defeat",()=>{
 const npc={...actor,id:"g",uuid:"Actor.g"},pc={id:"p",uuid:"Actor.p",type:"character"},ally={id:"a",uuid:"Actor.a",type:"npc"},enemy={...actor,id:"e",uuid:"Actor.e"};
 const row=(a,id,disposition)=>({id,actor:a,tokenId:id,token:{id,uuid:"Scene.s.Token."+id,disposition,actor:a}});
 const rows=[row(npc,"g1",-1),row(npc,"g2",-1),row(pc,"p1",1),row(ally,"a1",1),row(enemy,"e1",-1)];
 const msg={type:"attack",speaker:{actor:"g",scene:"s",token:"g1"},system:{item:{name:"Scimitar"},activity:{name:"Attack",type:"attack"},targets:[{token:"Scene.s.Token.p1"}]}};
 const hit=observedAttack(msg,rows,"s");assert.equal(hit.attack.name,"Scimitar");
 assert.equal(observedAttack({...msg,type:"usage"},rows,"s"),null);
 assert.equal(observedAttack({...msg,system:{...msg.system,targets:[]}},rows,"s"),null);
 assert.equal(observedAttack({...msg,system:{...msg.system,targets:[{token:"Scene.s.Token.e1"}]}},rows,"s"),null);
 assert.equal(observedAttack({...msg,speaker:{actor:"g",scene:"s"}},rows,"s"),null);
 const save=observedAttack({...msg,type:"usage",system:{item:{name:"Breath Weapon"},activity:{name:"Save",type:"save"},targets:[{token:"Scene.s.Token.a1"}]}},rows,"s");assert.equal(save.attack.kind,"save");
 const observed=addObservedAttack(addObservedAttack(addObservedAttack({},hit),hit),save);
 const defeated=defeatedCreatures(rows.slice(0,2),()=>false,observed);
 assert.equal(defeated[0].attacks.length,2);assert.equal(defeated[1].attacks.length,0);
 const result=mergeHuntLog({},defeated,"battle");assert.equal(result.entries[creatureKey(npc)].attacks.length,2);
 assert.equal(mergeHuntLog(result,[{...defeated[0],attacks:[]}],"battle2").entries[creatureKey(npc)].attacks.length,2);
});

import {creatureProfile,huntIdentityIndex,reconcileHuntLog} from "../scripts/hunting-rules.mjs";

const wolfSource="Compendium.world.bestiary.Actor.wolf";
const wolf={name:"Wolf",uuid:"Actor.wolf",type:"npc",system:{
 details:{type:{value:"beast"},cr:.25},attributes:{hp:{value:0,max:11},ac:{value:13}},traits:{size:"med"}
}};
const expeditionWolf={...wolf,uuid:"Actor.expeditionWolf",flags:{"the-system":{expeditionSource:wolfSource}}};
const alias=(name,id,baseActor=expeditionWolf)=>({
 id,uuid:"Scene.scene.Token."+id,name,baseActor,actorId:baseActor.uuid.split(".").at(-1),
 actor:{...wolf,name,uuid:"Scene.scene.Token."+id+".Actor."+baseActor.uuid.split(".").at(-1)}
});
const black=alias("Black-muzzled wolf","black"),grey=alias("Lean grey wolf","grey");
const recorded=(name,count,fields={})=>({
 name,count,type:"beast",cr:.25,size:"med",ac:13,resistances:[],weaknesses:[],immunities:[],...fields
});
const oldKey=name=>encodeURIComponent(name.toLowerCase()+"|beast|0.25").replaceAll(".","%2E");

test("defeating renamed adventure wolves shares the source with other adventures and compendium imports",()=>{
 const directImport={...wolf,_stats:{compendiumSource:"Compendium.world.bestiary.wolf"}};
 const differentSource={...wolf,_stats:{compendiumSource:"Compendium.world.bestiary.Actor.otherBeast"}};
 const secondAdventure=alias("White wolf","white",{...expeditionWolf,uuid:"Actor.secondAdventure"});
 const rows=[black,grey,secondAdventure].map(token=>({token,actor:token.actor}));
 const profiles=defeatedCreatures(rows);
 assert.equal(profiles.length,3);
 assert.deepEqual(profiles.map(x=>x.name),["Wolf","Wolf","Wolf"]);
 assert.equal(new Set(profiles.map(x=>x.key)).size,1);
 const log=mergeHuntLog({},profiles,"sceneCombat");
 assert.equal(log.entries[creatureKey(directImport)].count,3);
 assert.notEqual(creatureKey(directImport),creatureKey(differentSource));
 assert.equal(creatureKey(black.actor,black),creatureKey({...black.actor,token:black}));
 assert.notEqual(creatureKey(wolf),creatureKey({...wolf,uuid:"Actor.unrelated"}));
 assert.equal(creatureKey(wolf),creatureKey({...wolf,name:"Renamed world actor"}));
});

test("verified old adventure aliases merge defeats, attacks and harvest receipts without double counting",()=>{
 const aliases=["Black-muzzled wolf","Lean grey wolf"];
 const expedition={enemies:aliases.map(label=>({label,name:"Wolf",type:"beast",cr:.25,uuid:wolfSource}))};
 const index=huntIdentityIndex({expeditions:[expedition]});
 const key=creatureKey(expeditionWolf);
 const log={entries:{
  [oldKey(aliases[0])]:recorded(aliases[0],1,{attacks:[{key:"bite",name:"Bite"}]}),
  [oldKey(aliases[1])]:recorded(aliases[1],3,{attacks:[{key:"pounce",name:"Pounce"}]}),
  [key]:{...creatureProfile(expeditionWolf),count:1}
 },credited:{encounter:true}};
 const receipt=(creature,quantity,requestId)=>({requestId,huntingHarvest:{creature,materials:[{id:"hide",name:"Wolf Hide",quantity}]}});
 const claims={a:receipt(oldKey(aliases[0]),1,"a"),b:receipt(oldKey(aliases[1]),2,"b"),c:receipt(key,3,"c"),retry:receipt(key,3,"c")};
 const combined=reconcileHuntLog(log,index,claims);
 assert.deepEqual(Object.keys(combined.entries),[key]);
 const entry=combined.entries[key];
 assert.equal(entry.name,"Wolf");
 assert.equal(entry.count,5);
 assert.deepEqual(entry.attacks.map(x=>x.name),["Bite","Pounce"]);
 assert.equal(harvestedFrom(claims,key,entry.legacyKeys)[0].quantity,6);
 assert.equal(visibleKnowledge(entry.count,false,false).ac,true);
 assert.equal(visibleKnowledge(entry.count,true,false).hp,false);
 assert.deepEqual(combined.credited,log.credited);
 assert.equal(reconcileHuntLog(combined,index,claims),null);
 assert.equal(Object.keys(log.entries).length,3);
 assert.equal(mergeHuntLog(combined,[creatureProfile(expeditionWolf)],"encounter"),null);
 assert.deepEqual(mergeHuntLog(combined,[creatureProfile(expeditionWolf)],"later").entries[key].legacyKeys,entry.legacyKeys);
});

test("legacy imports resolve through base actors and leave ambiguous or unsupported records alone",()=>{
 const unrelated={...expeditionWolf,flags:{"the-system":{expeditionSource:"Compendium.world.bestiary.Actor.other"}}};
 const other=alias(black.name,"other",unrelated);
 const index=huntIdentityIndex({tokens:[black,grey,other]});
 const entries=Object.fromEntries([black.name,grey.name,"Unknown wolf"].map(name=>[oldKey(name),recorded(name,1)]));
 const migrated=reconcileHuntLog({entries},index);
 assert.ok(migrated.entries[oldKey(black.name)]);
 assert.ok(migrated.entries[oldKey("Unknown wolf")]);
 assert.equal(migrated.entries[oldKey(grey.name)],undefined);
 assert.equal(migrated.entries[creatureKey(grey.actor,grey)].count,1);
});
