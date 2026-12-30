import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {actionKey} from "../scripts/dungeon-turn-rules.mjs";
// The real hooks, run as a player and then as the GM on a pretend scene.
const hooks={},warnings=[],lang=JSON.parse(readFileSync(new URL("../lang/en.json",import.meta.url)));
const get=(o,path)=>path.split(".").reduce((v,k)=>v?.[k],o);
globalThis.Hooks={on:(n,f)=>(hooks[n]??=[]).push(f),once(){}};
globalThis.ui={notifications:{warn:m=>warnings.push(m)}};
const player={id:"p",isGM:false,active:true},gm={id:"g",isGM:true,active:true};
const plan={sceneId:"s",status:"active",turn:3,tracker:{holdRooms:true},grid:{size:100,x:0,y:0},party:[],layout:{rooms:[{id:1,x:0,y:0,w:4,h:4},{id:2,x:6,y:0,w:4,h:4}]}};
const flags={expeditionJournal:"j"};
const scene={id:"s",tokens:[],getFlag:(_,k)=>get(flags,k),async update(c){for(const [k,v] of Object.entries(c)){const keys=k.split(".").slice(2);let o=flags;for(const x of keys.slice(0,-1))o=o[x]??={};o[keys.at(-1)]=v;}},async setFlag(_,k,v){await this.update({["flags.the-system."+k]:v});}};
const actor={uuid:"Actor.a",name:"Hero",type:"character",system:{attributes:{hp:{value:9}}},getFlag(){},testUserPermission:u=>u.id==="p"};
const token={id:"t",uuid:"Scene.s.Token.t",name:"Hero",actor,actorId:"a",width:1,height:1,elevation:0,parent:scene};scene.tokens.push(token);
let combat=false;
globalThis.canvas={scene};
// Just enough of a page for the player's panel.
const body={innerHTML:""},panel={classList:{toggle(){}},querySelector:q=>q==="[data-dt-body]"?body:{addEventListener(){}},addEventListener(){},animate(){},remove(){}};
globalThis.document={createElement:()=>panel,body:{append(){}}};
const friend={...actor,uuid:"Actor.b",name:"Friend",testUserPermission:u=>u.id==="q"};scene.tokens.push({...token,id:"u",uuid:"Scene.s.Token.u",actor:friend,actorId:"b"});
globalThis.game={user:gm,users:Object.assign([player,{id:"q",isGM:false,active:true},gm],{activeGM:gm}),combats:{some:()=>combat},scenes:{get:()=>scene},journal:{get:id=>id==="j"&&game.user.isGM?{id:"j",getFlag:(_,k)=>k==="expedition"?plan:undefined}:undefined},i18n:{format:(k,d)=>get(lang,k).replace(/\{(\w+)\}/g,(_,x)=>d[x])}};
globalThis.foundry={utils:{}};
const {syncDungeonTurn,dungeonReadyHTML}=await import("../scripts/dungeon-turn-actions.mjs");
const move=(from,to)=>({origin:{x:from*100,y:100},passed:{waypoints:[{x:to*100,y:100}]},pending:{waypoints:[]}});
const allowed=m=>hooks.preMoveToken.every(f=>f(token,m)!==false),done=m=>hooks.moveToken.forEach(f=>f(token,m));
test("held on arrival, free next turn, in combat, when let through, and for the GM",async()=>{
 await syncDungeonTurn(scene);assert(flags.dungeonTurnActions.holdMap);
 done(move(1,7));await new Promise(r=>setTimeout(r));
 assert.equal(flags.dungeonTurnActions.holds.t.room,2);
 assert(allowed(move(7,5)),"the GM may always move tokens");
 game.user=player;
 assert(allowed(move(7,8)),"moving inside the room");
 assert(!allowed(move(7,5)));assert.match(warnings.at(-1),/Hero is not done here/);
 assert.match(body.innerHTML,/0 \/ 2 ready/);assert.match(body.innerHTML,/ts-dt-other"><b>Friend<\/b><span>Deciding/);assert(!body.innerHTML.includes('data-dt-ready="u"'),"no buttons for someone else");
 combat=true;assert(allowed(move(7,5)));combat=false;
 flags.dungeonTurnActions.holdFree={journalId:"j",turn:3};assert(allowed(move(7,5)));delete flags.dungeonTurnActions.holdFree;
 assert(!allowed(move(7,5)));
 game.user=gm;assert.match(dungeonReadyHTML(scene,plan),/Let them through/);
 plan.turn=4;await syncDungeonTurn(scene);game.user=player;assert(allowed(move(7,5)),"a new turn");
});
test("switched off, nothing is held",async()=>{
 game.user=gm;plan.tracker={};await syncDungeonTurn(scene);done(move(1,7));game.user=player;
 assert.equal(flags.dungeonTurnActions.holdMap,"");assert(allowed(move(7,5)));
});

test("the player gets a box, and a friend's words are shown as plain text",async()=>{
 game.user=gm;plan.tracker={holdRooms:true};plan.turn=5;await syncDungeonTurn(scene);
 const say=(id,uuid,note)=>{(flags.dungeonTurnActions.entries??={})[actionKey(uuid)]={turn:5,journalId:"j",action:"other",ready:false,spent:false,note};};
 say("t","Actor.a","humming");say("u","Actor.b","<img src=x onerror=alert(1)>");
 assert.match(dungeonReadyHTML(scene,plan),/<span class="ts-dt-note">humming</);
 game.user=player;done(move(1,7));assert(!allowed(move(7,5)));
 assert.match(body.innerHTML,/<input type="text" class="ts-dt-note" data-dt-note="t"[^>]*value="humming"/);
 assert(!body.innerHTML.includes("<img"));assert(body.innerHTML.includes("&lt;img"));
});
