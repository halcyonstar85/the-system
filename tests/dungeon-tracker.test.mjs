import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {
 checkDungeonEncounter,dungeonPlanForJournal,dungeonMembers,linkDungeonScene,saveDungeonClock,writeDungeonTurn,
 dungeonCamp,campRestProgress,dungeonUsesEncounterCheck,effectTurnsLeft
} from "../scripts/dungeon-tracker-state.mjs";
import {validateAdventure} from "../scripts/expedition-import-format.mjs";
import {dungeonRoster,rosterHTML} from "../scripts/dungeon-tracker-ui.mjs";

test("an ordinary turn rolls once and a hit generates distance and reaction",()=>{
 const dice=[];
 const results=[1,2,5,3,6];
 const die=sides=>{dice.push(sides);return results.shift();};
 assert.deepEqual(checkDungeonEncounter({die}),{roll:1,encounter:true,distance:70,reaction:9});
 assert.deepEqual(dice,[8,6,6,6,6]);
 assert.deepEqual(checkDungeonEncounter({die:sides=>{assert.equal(sides,8);return 3;}}),{roll:3,encounter:false,distance:null,reaction:null});
 assert.equal(checkDungeonEncounter({skip:true,die:()=>assert.fail("Secured camps do not roll")}).roll,null);
 assert(dungeonUsesEncounterCheck({manualMap:true}));
 assert(!dungeonUsesEncounterCheck({manualMap:true,tracker:{manualTurns:true}}));
});

function createJournal(id, plan) {
 const flags={expedition:plan};
 const document={
  id,getFlag:(_scope,key)=>flags[key],
  async setFlag(_scope,key,value){flags[key]=structuredClone(value);},
  async update(changes){
   for(const [path,value] of Object.entries(changes)){
    const [, , flag, ...keys]=path.split(".");
    const target=keys.slice(0,-1).reduce((obj,key)=>obj[key]??={},flags[flag]??={});
    target[keys.at(-1)]=structuredClone(value);
   }
  }
 };
 return document;
}
test("linked maps share a clock, encounter and effects while retaining their room data",async()=>{
 const root=createJournal("root",{sceneId:"top",name:"Hollow",turn:3,rooms:[{id:1,name:"Portal"}],tracker:{manualTurns:false}});
 const floor=createJournal("lower",{sceneId:"lower-map",name:"Lower Floor",turn:0,rooms:[{id:1,name:"Tunnel"}],tracker:{manualSearch:true}});
 const journals=new Map([root,floor].map(journal=>[journal.id,journal]));
 globalThis.game={journal:{get:id=>journals.get(id),[Symbol.iterator]:()=>journals.values()}};
 try{
  await linkDungeonScene(root,floor);
  assert.deepEqual(dungeonMembers(floor).map(j=>j.id),["root","lower"]);
  assert.equal(dungeonPlanForJournal(floor).turn,3);
  assert.equal(dungeonPlanForJournal(floor).rooms[0].name,"Tunnel");
  assert.equal(dungeonPlanForJournal(floor).tracker.manualSearch,true);
  const effect={name:"Torch",ends:9};
  await saveDungeonClock(floor,{opening:{turn:4,roll:1},effects:[effect]});
  assert.equal(dungeonPlanForJournal(root).opening.roll,1);
  await writeDungeonTurn(floor,{...dungeonPlanForJournal(floor),turn:4,opening:null,partyRoom:1});
  assert.equal(dungeonPlanForJournal(root).turn,4);
  assert.equal(dungeonPlanForJournal(root).partyRoom,undefined);
  assert.equal(dungeonPlanForJournal(floor).opening,null);
  assert.equal(effectTurnsLeft(dungeonPlanForJournal(root).effects[0],4),5);
  await assert.rejects(()=>linkDungeonScene(root,floor),/existing linked dungeon/);
 }finally{delete globalThis.game;}
});

test("camp safety and six consecutive rest turns are independent of room discovery",()=>{
 const plan={rooms:[{id:2,name:"Dry Room",safe:true}],markers:[]};
 assert.equal(dungeonCamp(plan,2).secured,false);
 assert.equal(dungeonCamp({...plan,camps:{2:true}},2).secured,true);
 assert.equal(dungeonCamp(plan,1),null);
 let progress;
 for(let turn=2;turn<=7;turn++)progress=campRestProgress(progress,2,true,turn);
 assert.equal(progress.turns,6);
 assert.equal(campRestProgress(progress,2,false,8),null);
 assert.equal(campRestProgress(progress,2,true,9).turns,1);
 assert.equal(campRestProgress(progress,3,true,8).turns,1);
});

const original={
 schema:"tower-saga-expedition-v1",name:"Crossing",biome:"Cavern",mission:"Hold the bridge",
 brief:"Cross the bridge.",event:"The bell tolls.",omen:"Stopped tracks.",
 layout:{width:18,height:12,rooms:[{id:1,x:3,y:3,w:7,h:6}],paths:[]},
 rooms:[{id:1,name:"Bridge",text:"A bridge.",gm:"The rivals approach."}],
 objectives:[{id:"resolve",text:"Open the route."}]
};
test("the v1 import accepts multiple named apex factions and creature-free floors",()=>{
 const enemies=[
  {name:"Bugbear",faction:"Goblins",role:"boss",room:1,point:[4,4]},
  {name:"Dragon",faction:"Kobolds",role:"boss",room:1,point:[6,5]}
 ];
 const result=validateAdventure({...original,dungeonType:"conflict",enemies,encounterTable:["Distant voices"]});
 assert.equal(result.enemies.length,2);
 assert.equal(result.enemies[0].faction,"Goblins");
 assert.deepEqual(result.encounterTable,["Distant voices"]);
 assert.equal(validateAdventure(original).bossProfile,null);
});

test("live roster shows shared-room apex contact and respects the GM's selection",()=>{
 const token=(id,name)=>({id,name,x:420,y:420,width:1,height:1,elevation:0,
  getFlag:()=>null,actor:{type:"npc",system:{attributes:{hp:{value:10}}}}});
 const scene={id:"scene",tokens:[token("a","Bugbear"),token("b","Dragon")]};
 const plan={...original,enemies:[{tokenId:"a",role:"boss"},{tokenId:"b",role:"boss"}]};
 const roster=dungeonRoster(scene,plan);
 assert.match(rosterHTML([{scene,roster}],"scene"),/Apex contact in Bridge/);
 assert.doesNotMatch(rosterHTML([{scene,roster:dungeonRoster(scene,{...plan,apexRoster:[]})}],"scene"),/Dragon/);
 scene.tokens[1].elevation=10;
 assert.doesNotMatch(rosterHTML([{scene,roster:dungeonRoster(scene,plan)}],"scene"),/Apex contact/);
});

test("the dungeon runner has a current-scene setup entry point and no generator",()=>{
 const main=readFileSync(new URL("../scripts/expeditions.mjs",import.meta.url),"utf8");
 assert.match(main,/Set Up This Scene/);
 assert.match(main,/export async function openExpeditionImporter/);
 assert.doesNotMatch(main,/openExpeditionGenerator/);
});
