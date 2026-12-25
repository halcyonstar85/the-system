import test from "node:test";
import {canReload,reloadSettings,supplies,spendRope} from "../scripts/trap-reload.mjs";
import assert from "node:assert/strict";
import {distance,inspectPath,detects,outcome,tileData,wireFromTile} from "../scripts/tripwire-rules.mjs";
import {gmGroupActions,GM_GROUPS} from "../scripts/gm-controls-layout.mjs";
const p=(x,y)=>({x,y});
const w={id:"wire",state:"armed",seen:[],a:p(0,0),b:p(200,0),passiveDC:14,passiveRange:15,activeDC:12,activeRange:10,disarmDC:16,dispelDC:18};
test("GM can configure traps with no character selected",()=>{
 const a=GM_GROUPS.world.flatMap(g=>gmGroupActions(g,null)).find(x=>x.id==="traps");
 assert.equal(a.disabled,false);
});
test("passive range measured to nearest point, including endpoints",()=>{
 assert.equal(distance(p(-3,4),w.a,w.b),5);
 assert.equal(inspectPath(w,[p(100,300)],.05,14),"found");
 assert.equal(inspectPath(w,[p(100,301)],.05,25),null);
 assert.equal(inspectPath(w,[p(100,300)],.05,13),null);
 assert.equal(inspectPath(w,[p(-500,200),p(500,200)],.05,14),"found");
});
test("only Perception and Investigation, independent range and DC",()=>{
 for(const skill of ["inv","prc"]){
  assert.ok(detects(w,p(100,200),.05,skill,12));
  assert.ok(!detects(w,p(100,201),.05,skill,20));
  assert.ok(!detects(w,p(100,200),.05,skill,11));
 }
 assert.ok(!detects(w,p(0,0),.05,"per",25));
});
test("crossing and landing trigger, approach to anchor and waypoints around do not",()=>{
 for(const y of [0,500])assert.equal(inspectPath(w,[p(100,-500),p(100,y)],.05,0),"triggered");
 assert.equal(inspectPath(w,[p(100,-500),w.a],.05,0),null);
 assert.equal(inspectPath(w,[p(100,-500),p(-200,0),p(100,500)],.05,0),null);
});
test("disarm methods, failure policy and spell DC",()=>{
 const magic={...w,magic:true};
 assert.equal(outcome(w,"tools",16),"disarmed");
 assert.equal(outcome(w,"arcana",20),null);
 assert.equal(outcome(magic,"tools",20),null);
 assert.equal(outcome(magic,"arcana",16),"disarmed");
 assert.equal(outcome(magic,"dispel",16),"failed");
 assert.equal(outcome(magic,"dispel",18),"disarmed");
 assert.equal(outcome({...w,onFail:true},"tools",15),"triggered");
 assert.equal(outcome({...magic,onFail:true},"dispel",null),null);
});
test("hidden tile preserves anchor direction and length on every axis",()=>{
 for(const b of [p(0,100),p(-100,0),p(100,-100),p(-100,-100)]){
  const tile=tileData({...w,b},{id:"floor",elevation:{bottom:10}});
  assert.equal(tile.hidden,true);
  assert.equal(tile.height,5);
  assert.deepEqual(tile.levels,["floor"]);
  const result=wireFromTile(tile);
  assert.ok(Math.hypot(result.a.x,result.a.y)<1);
  assert.ok(Math.hypot(result.b.x-b.x,result.b.y-b.y)<1);
 }
});
test("GM hooks serialize discovery, refuse distant attempts, resolve a check only once",async()=>{
 const events={},alerts=[];
 globalThis.Hooks={on:(name,fn)=>events[name]=fn};
 globalThis.ChatMessage={getWhisperRecipients:()=>[],create:async data=>alerts.push(data)};
 const prompts=[];
 const user={id:"u",character:{id:"a"},active:true,query:async(key,data)=>{
  assert.equal(key,"theSystemTrapMode");
  prompts.push(data);
  return data.assisted||data.flavor.includes("Poison")?"advantage":"normal";
 }},gm={id:"gm",isGM:true};
 globalThis.ui={notifications:{info:()=>{},warn:()=>{},error:assert.fail}};
 const tile={...tileData(w),id:"wire"};
 const list=[tile.flags["the-system"].tripwire];
 const s={id:"s",grid:{distance:5,size:100},tiles:Object.assign([tile],{get:()=>tile}),
  updateEmbeddedDocuments:async(type,[patch])=>{
   assert.equal(type,"Tile");assert.equal(patch._id,"wire");
   Object.assign(list[0],patch["flags.the-system.tripwire"]);return [tile];
  }};
 const t={parent:s,id:"t",x:0,y:150,width:1,height:1,actor:{id:"a",type:"character",hasPlayerOwner:true,testUserPermission:()=>true,system:{skills:{prc:{passive:13}}},items:[{type:"tool",system:{type:{baseItem:"thief"}}}]}};
 s.tokens=Object.assign([t],{get:()=>t});
 globalThis.game={user:gm,users:Object.assign([gm,user],{activeGM:gm}),scenes:{get:()=>s}};
 await import("../scripts/tripwires.mjs");
 await events.createToken(t);
 assert.deepEqual(list[0].seen,[]);
 const msg={type:"check",author:user,speaker:{scene:"s",token:"t",actor:"a"},system:{skill:"prc"},rolls:[{total:16}],getFlag:()=>null};
 events.createChatMessage(msg);
 const check={...msg,system:{tool:"thief",ability:"dex"},getFlag:()=>({scene:"s",token:"t",id:"wire",method:"tools"})};
 events.createChatMessage(check);
 await events.createToken(t);
 assert.deepEqual(list[0].seen,["u"]);
 assert.equal(list[0].state,"armed");
 t.y=0;
 events.createChatMessage(check);
 events.createChatMessage(check);
 await events.createToken(t);
 assert.equal(list[0].state,"disarmed");
 assert.equal(alerts.length,1);
 Object.assign(list[0],{state:"armed",seen:[]});
 t.actor.system.skills.prc.passive=14;
 await events.createToken(t);
 assert.deepEqual(list[0].seen,["u"]);
 await events.moveToken(t,{origin:p(0,-200),destination:p(0,100)});
 assert.equal(list[0].state,"triggered");
 assert.equal(alerts.length,2);
 Object.assign(list[0],{state:"hanging",target:"t",base:5});
 assert.equal(events.preMoveToken(t),false);
 assert.equal(events.preUpdateToken(t,{elevation:0},{}),false);
 assert.equal(events.preUpdateToken(t,{rotation:20},{}),undefined);
 events.createChatMessage(check);
 await events.createToken(t);
 assert.equal(list[0].state,"hanging");
 const helper={...t,id:"helper",actor:{...t.actor,id:"helperActor"}};
 s.tokens.push(helper);s.tokens.get=id=>s.tokens.find(x=>x.id===id);
 t.elevation=20;t.update=async data=>{Object.assign(t,data);return t;};
 globalThis.ChatMessage.getSpeaker=()=>({});
 helper.actor.items=[];
 const aid={...helper,id:"aid",actor:{...helper.actor,id:"aidActor"}};
 s.tokens.push(aid);
 const request=(token,action,capture=null)=>events.createChatMessage({author:user,getFlag:()=>({scene:"s",id:"wire",token,action,capture})});
 await request("aid","help");
 assert.deepEqual(list[0].helpers,["aid"]);
 await request("helper","lower","old");
 assert.equal(list[0].state,"hanging");
 const checks=[];
 helper.actor.rollAbilityCheck=async config=>{checks.push(config);return [{total:15}];};
 await request("helper","lower");
 assert.deepEqual(checks,[{ability:"str",advantage:true}]);
 Object.assign(list[0],{state:"hanging",helpers:["aid"]});
 aid.x=500;
 await request("helper","lower");
 assert.deepEqual(checks[1],{ability:"str",advantage:false});
 await events.createToken(t);
 assert.equal(list[0].state,"disarmed");assert.equal(t.elevation,5);
 assert.deepEqual(prompts.map(p=>p.assisted),[true,false]);
 game.users.get=id=>game.users.find(u=>u.id===id);
 Object.assign(list[0],{state:"armed",payload:"spikes",save:"dex",saveDC:14,condition:"poisoned",resist:"con",effectDC:12});
 const saves=[];
 t.actor.rollSavingThrow=async config=>{
  assert.equal(list[0].state,"sprung");
  saves.push(config);return [{total:config.advantage?16:5}];
 };
 await events.moveToken(t,{origin:p(0,-200),destination:p(0,100)});
 assert.deepEqual(saves,[{ability:"dex",advantage:false},{ability:"con",advantage:true}]);
 assert.match(prompts.at(-1).flavor,/Poison.*Constitution/);
 assert.equal(list[0].state,"triggered");
 globalThis.CONFIG={queries:{}};
 events.init();
 globalThis.foundry={applications:{api:{DialogV2:{wait:async opts=>{
  assert.deepEqual(opts.buttons.map(b=>b.action),["normal","advantage","disadvantage"]);
  assert.match(opts.content,/Dwarven Resilience/);
  return "disadvantage";
 }}}}};
 assert.equal(await CONFIG.queries.theSystemTrapMode(prompts.at(-1)),"disadvantage");
 Object.assign(list[0],{reloadable:true,reloadSkill:"sur",reloadDC:15,reloadTool:"thief"});
 const rope={name:"Rope, Hempen (50 feet)",type:"loot",system:{quantity:2},async update(d){this.system.quantity=d["system.quantity"];return this;}};
 t.actor.items.push(rope);
 const reload=total=>events.createChatMessage({...msg,system:{skill:"sur"},rolls:[{total}],getFlag:()=>({scene:"s",token:"t",id:"wire",state:"triggered",method:"reload",count:0})});
 await reload(14);
 assert.equal(rope.system.quantity,2);
 t.x=500;await reload(17);assert.equal(rope.system.quantity,2);
 t.x=0;await Promise.all([reload(15),reload(20)]);
 assert.equal(rope.system.quantity,1);assert.equal(list[0].state,"armed");
 assert.equal(list[0].target,null);assert.deepEqual(list[0].seen,["u"]);
 const before=prompts.length;
 const enemy={...t,id:"enemy",name:"Goblin",actor:{...t.actor,type:"npc",id:"goblin",testUserPermission:u=>u.isGM}};
 const rolls=[];
 enemy.actor.rollSavingThrow=async cfg=>{rolls.push(cfg);return [{total:20}];};
 foundry.applications.api.DialogV2.wait=async opts=>{assert.match(opts.window.title,/Goblin/);return "normal";};
 await events.moveToken(enemy,{origin:p(0,-200),destination:p(0,100)});
 assert.equal(list[0].target,"enemy");assert.equal(list[0].state,"triggered");
 assert.deepEqual(rolls,[{ability:"dex",advantage:false}]);
 assert.equal(prompts.length,before);
 Object.assign(list[0],{state:"armed",target:null,payload:"alert"});
 enemy.x=0;enemy.y=-200;await events.createToken(enemy);
 enemy.y=100;events.updateToken(enemy,{y:100});
 await new Promise(resolve=>setTimeout(resolve,140));
 assert.equal(list[0].state,"triggered");assert.equal(list[0].target,"enemy");
});
test("reload requires accessible 50 ft rope and the configured reusable kit",async()=>{
 const settings=reloadSettings(new Map([["reloadable","on"]]));
 assert.equal(settings.reloadDC,15);assert.equal(settings.reloadSkill,"sur");
 for(const state of ["hanging","armed","sprung"])assert.equal(canReload({...settings,state}),false);
 assert.equal(canReload({...settings,state:"disarmed"}),true);
 assert.equal(canReload({state:"triggered"}),false);
 const coil={name:"Silk Rope (50 ft.)",system:{quantity:1},toObject:()=>({name:"coil"}),delete:async()=>true};
 const actor={items:[{name:"Rope (10 feet)",system:{}},coil]};
 assert.ok(supplies(actor,settings,i=>i!==coil).error);
 settings.reloadTool="tinker";
 assert.ok(supplies(actor,settings).error);
 actor.items.push({type:"tool",name:"Tinker's Tools",system:{}});
 assert.equal(supplies(actor,settings).rope,coil);
 assert.ok(supplies(actor,{reloadTool:"thief"}).error);
 assert.equal(supplies(actor,{reloadTool:"custom",reloadKit:"Tinker's Tools"}).rope,coil);
 let restored=false;
 coil.parent={createEmbeddedDocuments:async()=>{restored=true;}};
 const rollback=await spendRope(coil);await rollback();assert.ok(restored);
});

test("placement saves a hidden tile, GM sees gearbox, only the detecting player sees the overlay",async()=>{
 const events={},frames=[],elements=[],notices=[];
 globalThis.Hooks={on:(key,fn)=>events[key]=fn};
 const gm={isGM:true,id:"gm"};
 globalThis.game={user:gm,users:{activeGM:gm}};
 globalThis.ui={notifications:{info:text=>notices.push(text),warn:text=>notices.push(text),error:assert.fail}};
 globalThis.CONFIG={sounds:{}};
 globalThis.requestAnimationFrame=fn=>frames.push(fn);
 const flush=()=>{while(frames.length)frames.shift()();};
 globalThis.window={addEventListener(){}};
 const element=()=>({style:{},append(){},addEventListener(){},remove(){this.removed=true;}});
 globalThis.document={body:{append:e=>elements.push(e)},createElement:element,
  createElementNS:()=>({...element(),lastElementChild:element(),append(e){this.child=e;}})};
 const tiles=Object.assign([],{get:id=>tiles.find(t=>t.id===id)});
 const scene={id:"s",tiles,tokens:[],createEmbeddedDocuments:async(type,[data])=>{
  assert.equal(type,"Tile");tiles.push({...data,id:"tile",parent:scene});return tiles;
 }};
 globalThis.canvas={scene,ready:true,level:{id:"L"},app:{canvas:{getBoundingClientRect:()=>({width:0,height:0})}},
  canvasCoordinatesFromClient:p=>p,clientCoordinatesFromCanvas:p=>p};
 globalThis.foundry={utils:{randomID:()=>"new"},applications:{api:{DialogV2:{wait:async()=>({...w,name:"Test"})}}}};
 const {configureTraps}=await import("../scripts/tripwires.mjs?drawing");
 await configureTraps();
 const cover=elements.at(-1);
 cover.onpointerdown({button:0,clientX:10,clientY:20});
 cover.onpointerup({button:0,clientX:210,clientY:20});
 await new Promise(resolve=>setImmediate(resolve));
 flush();
 assert.equal(tiles.length,1);
 assert.equal(tiles[0].hidden,true);
 assert.equal(tiles[0].width,200);
 assert.match(elements.at(-1).child.innerHTML,/rotate\(315\)/);
 const mesh={renderable:true},document=tiles[0];
 document.object={mesh,document};
 game.users=Object.assign([{id:"u",character:{id:"a"}}],{activeGM:gm});
 canvas.tokens={controlled:[{document:{id:"pc",actor:{type:"character",id:"a",testUserPermission:()=>true}}}]};
 events.controlToken();await Promise.resolve();flush();
 assert.equal(mesh.renderable,false);assert.ok(elements.at(-1).removed);
 document.flags["the-system"].tripwire.seen=["u"];
 events.updateTile(document);flush();assert.ok(!elements.at(-1).removed);
 document.flags["the-system"].tripwire.seen=[];
 canvas.tokens.controlled=[{document:{actor:{type:"npc"}}}];
 events.controlToken();await Promise.resolve();flush();
 assert.equal(mesh.renderable,true);assert.ok(!elements.at(-1).removed);
 game.user={id:"u",isGM:false};
 events.updateTile(tiles[0]);flush();
 assert.ok(elements.at(-1).removed);
 tiles[0].flags["the-system"].tripwire.seen=["u"];
 events.updateTile(tiles[0]);flush();
 assert.equal(elements.at(-1).child.lastElementChild.style.cssText,"pointer-events:all;cursor:pointer");
 assert.equal(notices.at(-1),"Tripwire detected!");
 game.user=gm;
 const path="worlds/game/audio/Metal snap.ogg",played=[];
 foundry.audio={AudioHelper:{play:async({src},broadcast)=>played.push([src,broadcast])}};
 foundry.applications.apps={FilePicker:{implementation:class{
  constructor(opts){this.opts=opts;}
  render(){assert.equal(this.opts.type,"audio");this.opts.callback(path);}
 }}};
 scene.updateEmbeddedDocuments=async(type,[patch])=>{
  tiles[0].flags["the-system"].tripwire=structuredClone(patch["flags.the-system.tripwire"]);
  events.updateTile(tiles[0]);
 };
 const original=globalThis.FormData;
 let reopened=false;
 foundry.applications.api.DialogV2.wait=async opts=>{
  if(opts.window.title==="Configure Traps")return "tile";
  if(reopened){assert.ok(opts.content.includes('value="'+path+'"'));return null;}
  const input={value:""},browse={},preview={};
  opts.render(null,{element:{querySelector:key=>key.includes("browse")?browse:key.includes("preview")?preview:input}});
  browse.onclick();await preview.onclick();
  reopened=true;
  return opts.buttons[0].callback(null,{form:{elements:{sound:input}}});
 };
 try{
  globalThis.FormData=class extends Map{constructor(){super(Object.entries({...w,label:"Test"}));}};
  await configureTraps();await configureTraps();
 }finally{globalThis.FormData=original;}
 const cfg=tiles[0].flags["the-system"].tripwire;
 assert.equal(cfg.sound,path);
 assert.deepEqual(played,[[path,false]]);
 const state=value=>{cfg.state=value;events.updateTile(tiles[0]);};
 state("triggered");state("triggered");
 assert.equal(played.length,2);
 game.user={id:"other",isGM:false};
 state("armed");cfg.seen=["other"];state("armed");
 assert.equal(played.length,3);
 state("disarmed");cfg.seen=[];state("armed");
 assert.equal(played.length,3);
 state("triggered");
 assert.equal(played.length,4);
 assert.ok(played.every(([src,broadcast])=>src===path&&!broadcast));
});
