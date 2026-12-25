import test from "node:test";
import assert from "node:assert/strict";
import {squareEnd,inside,rimDistance,pitAppearance,fallInto,climb,canAssist,restorePits,rimPosition,escapePit} from "../scripts/pitfalls.mjs";
import {tileData,wireFromTile} from "../scripts/tripwire-rules.mjs";
const p=(x,y)=>({x,y});
const base={kind:"pit",a:p(100,100),b:p(400,400),state:"armed",name:"Well",bottom:"empty",victims:[],depth:10,saveDC:13,seen:[],passiveRange:15,activeRange:10,passiveDC:14,activeDC:12};
test("arbitrary squares in all drag directions hide all three textures until open",()=>{
 for(const bottom of ["empty","spikes","snakes"])for(const x of [-1,1])for(const y of [-1,1]){
  const tile=tileData({...base,b:squareEnd(base.a,p(100+x*161,100+y*74)),bottom});
  assert.equal(tile.width,161);assert.equal(tile.height,161);
  assert.equal(tile.hidden,true);assert.match(tile.texture.src,/cover.svg$/);
  const w=wireFromTile(tile);
  assert.deepEqual(w.a,p(Math.min(100,100+x*161),Math.min(100,100+y*161)));
  assert.deepEqual(w.a,p(tile.x-tile.width*tile.texture.anchorX,tile.y-tile.height*tile.texture.anchorY));
  assert.equal(rimDistance(w,p(w.a.x-3,w.a.y-4)),5);
  assert.equal(inside(w,w.a),true);assert.equal(inside(w,w.b),false);
  assert.equal(pitAppearance({...w,state:"open"})["texture.src"],"modules/the-system/assets/pit-"+bottom+".png");
 }
});
const rolls=[];
test("old 2-square pits keep the drawn outline when centered, opened, and loaded twice",async()=>{
 for(const state of ["open","armed"]){
  const cfg={...base,state,kind:"pit",surface:0};
  const tile={id:"pit",x:375,y:247,width:248,height:248,texture:{},flags:{"the-system":{tripwire:cfg}}};
  const original=wireFromTile(tile);
  let updates=0;
  const s={tiles:{get:()=>tile},async updateEmbeddedDocuments(_,rows){
   updates++;
   for(const [key,value] of Object.entries(rows[0])){
    const path=key.split("."),last=path.pop();
    path.reduce((obj,k)=>obj[k],tile)[last]=value;
   }
  }};
  await restorePits(s,[original]);
  await restorePits(s,[wireFromTile(tile)]);
  assert.equal(updates,1);
  assert.deepEqual(p(tile.x,tile.y),p(499,371));
  assert.deepEqual(wireFromTile(tile).a,original.a);
  assert.deepEqual(wireFromTile(tile).b,original.b);
  assert.deepEqual(p(tile.x-tile.width/2,tile.y-tile.height/2),p(375,247));
  assert.equal(tile.hidden,state==="armed");
  await s.updateEmbeddedDocuments("Tile",[pitAppearance({...wireFromTile(tile),state:"open"})]);
  assert.deepEqual(wireFromTile(tile).a,p(375,247));
  assert.deepEqual(wireFromTile(tile).b,p(623,495));
 }
});
globalThis.Roll=class{
 constructor(f){rolls.push(f);this.total=4;}
 async evaluate(){return this;}
 async toMessage(){}
};
globalThis.ChatMessage={getSpeaker:()=>({}),create:async()=>{},getWhisperRecipients:()=>[]};
function person(id,results){
 const effects=[],damage=[],checks=[];
 return {id,name:id,width:1,height:1,x:100,y:100,elevation:0,effects,damage,checks,
  async update(delta){Object.assign(this,delta);return this;},
  actor:{type:"character",id,items:[],testUserPermission:()=>true,system:{skills:{prc:{passive:14}}},
   rollSavingThrow:async({ability})=>{checks.push(ability);return [{total:results.shift()}];},
   toggleStatusEffect:async key=>effects.push(key),applyDamage:async ([d])=>damage.push(d.type),getRollData:()=>({})}};
}
test("spike scaling, elevated terrain, independent effect save and snake bite",async()=>{
 const t=person("a",[4,11]);t.elevation=30;
 const w={...base,victims:[],depth:25,bottom:"spikes",spikeDie:8,condition:"poisoned",resist:"con",effectDC:12};
 await fallInto(w,t,()=>({}));
 assert.equal(t.elevation,30);assert.equal(w.victims[0].base,30);assert.deepEqual(rolls,["2d6","2d8"]);
 assert.deepEqual(t.damage,["bludgeoning","piercing"]);assert.deepEqual(t.effects,["prone","poisoned"]);
 const u=person("b",[1,15]);
 await fallInto({...w,bottom:"snakes",bite:"1d4"},u,()=>({}));
 assert.deepEqual(u.checks,["dex","con"]);assert.deepEqual(u.effects,["prone"]);assert.equal(rolls.at(-1),"1d4");
});
test("movement stops, passive and active checks, save, second entry and reusable rescue rope",async()=>{
 const events={};
 globalThis.Hooks={on:(k,f)=>events[k]=f};
 const gm={id:"gm",isGM:true},u={id:"u",active:true,query:async()=>"normal"};
 const tile={id:"pit",...tileData(base)},cfg=tile.flags["the-system"].tripwire;
 const t=person("a",[13,1]),helper=person("h",[]);
 const s={id:"scene",grid:{size:100,distance:5},tiles:Object.assign([tile],{get:()=>tile}),tokens:Object.assign([t,helper],{get:id=>id==="a"?t:helper}),
  updateEmbeddedDocuments:async(_,rows)=>{
   for(const row of rows){
    if(row["flags.the-system.tripwire.state"])cfg.state=row["flags.the-system.tripwire.state"];
    Object.assign(cfg,row["flags.the-system.tripwire"]);
    tile.hidden=row.hidden;
   }
   return [tile];
   return [tile];
  }};
 globalThis.game={user:gm,users:Object.assign([gm,u],{get:()=>u,activeGM:gm}),scenes:{get:()=>s}};
 globalThis.ui={notifications:{info(){},warn(){},error:assert.fail}};
 await import("../scripts/tripwires.mjs");
 t.parent=helper.parent=s;t.x=450;helper.x=0;
 await events.moveToken(t,{origin:p(-100,100),destination:p(450,100)});
 assert.deepEqual(t.checks,[]);assert.equal(tile.hidden,true);assert.deepEqual(cfg.seen,["u"]);
 cfg.seen=[];t.actor.system.skills.prc.passive=0;
 events.createChatMessage({author:u,getFlag:()=>null,system:{skill:"inv"},speaker:{token:"a",actor:"a",scene:"scene"},rolls:[{total:12}]});
 await events.createToken(t);
 assert.deepEqual(cfg.seen,["u"]);assert.equal(tile.hidden,true);
 t.x=100;
 const enter={origin:p(450,100),destination:p(100,100)};
 await events.moveToken(t,enter);
 assert.equal(tile.hidden,false);assert.equal(t.elevation,0);assert.equal(cfg.state,"open");
 assert.equal(t.x,400);
 assert.equal(events.preMoveToken(t,enter),false);
 assert.equal(events.preUpdateToken(t,{x:100},{}),false);
 assert.equal(events.preMoveToken(t,{origin:p(400,100),destination:p(0,100)}),false);
 assert.equal(events.preMoveToken(t,{origin:p(400,100),pending:{waypoints:[p(400,0),p(0,0)]},destination:p(0,100)}),undefined);
 assert.equal(events.preMoveToken(t,{origin:p(400,100),pending:{waypoints:[p(200,200)]},destination:p(400,300)}),false);
 assert.equal(events.preMoveToken(t,{origin:p(400,100),method:"teleport",destination:p(0,100)}),undefined);
 await events.moveToken(t,enter);
 assert.deepEqual(t.checks,["dex"]);assert.equal(cfg.victims.length,0);
 cfg.state="armed";t.x=100;
 await events.moveToken(t,enter);
 assert.equal(t.elevation,0);assert.equal(cfg.victims.length,1);
 assert.equal(events.preMoveToken(t,{destination:p(200,200)}),undefined);
 assert.equal(events.preUpdateToken(t,{x:200},{}),undefined);
 assert.equal(events.preMoveToken(t,{destination:p(400,200)}),false);
 assert.equal(events.preMoveToken(t,{pending:{waypoints:[p(600,200)]},destination:p(200,200)}),false);
 await events.moveToken(t,{origin:p(100,100),destination:p(200,200)});
 assert.equal(events.preMoveToken(t),false);
 assert.equal(canAssist(wireFromTile(tile),helper,p(50,150)),false);
 helper.actor.items=[{name:"Hempen Rope (50 feet)",type:"loot",system:{quantity:1}}];
 assert.equal(canAssist(wireFromTile(tile),helper,p(150,150)),false);
 await events.createChatMessage({author:u,getFlag:()=>({action:"climb",scene:s.id,id:tile.id,token:"h",victim:"a"})});
 assert.equal(t.elevation,0);assert.equal(cfg.victims.length,0);assert.equal(helper.actor.items[0].system.quantity,1);
 assert.deepEqual(helper.checks,[]);assert.deepEqual(t.checks,["dex","dex"]);assert.equal(inside(base,p(t.x+50,t.y+50)),false);
 const enemy=person("Goblin",[2]);enemy.parent=s;enemy.actor.type="npc";
 enemy.actor.testUserPermission=user=>user.isGM;
 globalThis.foundry={applications:{api:{DialogV2:{wait:async()=>"normal"}}}};
 s.tokens.push(enemy);s.tokens.get=id=>s.tokens.find(o=>o.id===id);
 await events.moveToken(enemy,{origin:p(-100,100),destination:p(450,100)});
 assert.deepEqual(enemy.checks,[]);
 assert.equal(events.preMoveToken(enemy,enter),false);
 await events.moveToken(enemy,enter);
 assert.deepEqual(enemy.checks,[]);
 cfg.state="armed";
 await events.moveToken(enemy,enter);
 assert.equal(enemy.elevation,0);assert.deepEqual(enemy.damage,["bludgeoning"]);
 assert.equal(events.preMoveToken(enemy),false);
 await events.createChatMessage({author:u,getFlag:()=>({action:"climb",scene:s.id,id:tile.id,token:"h",victim:enemy.id})});
 assert.equal(enemy.elevation,0);assert.equal(cfg.victims.length,0);
 const cover=()=>events.createChatMessage({author:u,getFlag:()=>({action:"cover",scene:s.id,id:tile.id,token:"h"})});
 const wood={name:"Wood",system:{quantity:2},async update(d){this.system.quantity=d["system.quantity"];return this;}};
 helper.actor.items.push(wood);
 let total=14;
 helper.actor.rollSkill=async options=>{assert.equal(options.skill,"sur");return [{total}];};
 await cover();assert.equal(cfg.state,"open");
 helper.actor.items.push({name:"Shovel",system:{quantity:1}});
 await cover();assert.equal(wood.system.quantity,2);
 total=15;await cover();assert.equal(wood.system.quantity,1);assert.equal(cfg.state,"armed");assert.equal(tile.hidden,true);
 assert.equal(helper.actor.items.at(-1).system.quantity,1);
});
test("edge follows last entry, including corners and a bent route",()=>{
 const t={parent:{grid:{size:100}},width:1,height:1};
 for(const [from,expected] of [[p(0,200),p(0,150)],[p(500,200),p(400,150)],[p(200,0),p(150,0)],[p(200,500),p(150,400)]]){
  assert.deepEqual(rimPosition(base,t,[p(500,500),from,p(200,200)]),expected);
 }
 assert.deepEqual(rimPosition(base,t,[p(0,0),p(200,300)]),p(0,100));
});
test("depth limit, DC 10 choice and flight without a check",async()=>{
 for(const ability of ["str","dex"]){
  const t=person("x",[]);t.parent={grid:{size:100}};
  const w={...base,victims:[{id:t.id,base:0}]};
  let total=9,calls=0;
  t.actor.rollAbilityCheck=async cfg=>{calls++;assert.equal(cfg.ability,ability);return [{total}];};
  assert.equal(await escapePit(w,t,ability,()=>({})),false);
  total=10;
  assert.equal(await escapePit(w,t,ability,()=>({})),true);
  assert.equal(w.victims.length,0);
  w.depth=30;w.victims.push({id:t.id,base:0});t.x=100;
  assert.equal(await escapePit(w,t,ability),false);assert.equal(await escapePit(w,t,"fly"),false);
  t.actor.system.attributes={movement:{fly:30}};
  assert.equal(await escapePit(w,t,"fly"),true);assert.equal(calls,2);
 }
});
test("repair open pits and legacy occupants without damaging them again",async()=>{
 const t=person("old",[]);t.elevation=-10;
 const pit={...base,id:"legacy",state:"open",surface:0,victims:[{id:t.id,base:0}]};
 const tile={elevation:-11,hidden:false};
 await restorePits({tokens:{get:()=>t},tiles:{get:()=>tile},updateEmbeddedDocuments:async(_,rows)=>Object.assign(tile,rows[0])},[pit]);
 assert.equal(tile.elevation,0);assert.equal(tile.hidden,false);assert.equal(t.elevation,0);assert.deepEqual(t.damage,[]);
});
