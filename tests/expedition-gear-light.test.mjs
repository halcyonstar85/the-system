import test from "node:test";
import assert from "node:assert/strict";
import {externalGearKey, expeditionStackLimit, rangeSelection, isTorch} from "../scripts/expedition-gear.mjs";
import {remainingLight,tokenLightState,lightSpell} from "../scripts/expedition-light-rules.mjs";
const gear=(name,type="loot",flags={})=>({name,type,system:{},flags});
test("external rack admits only designated gear and limits torch bundles",()=>{
 assert.equal(externalGearKey(gear("Torch")),"external-torch");
 assert.equal(expeditionStackLimit(gear("Torch")),10);
 assert.equal(externalGearKey(gear("Rope, Hempen (50 feet)")),"external-rope");
 assert.equal(externalGearKey(gear("Shovel")),"external-tool");
 assert.equal(externalGearKey(gear("Longsword","weapon")),null);
 assert.equal(externalGearKey(gear("Torch","loot",{"the-system":{material:true}})),null);
 assert.equal(isTorch(gear("Torch","spell")),false);
});
test("range selection is inclusive, ordered, and retains earlier choices",()=>{
 assert.deepEqual(rangeSelection(["a","b","c","d"],"c","b",["a"]),["a","b","c"]);
 assert.deepEqual(rangeSelection(["a","b"],null,"b",[]),["b"]);
});
test("one hour light uses dungeon time or world time, never both added",()=>{
 const s={worldTime:1000,turn:5,journalId:"a"};
 assert.equal(remainingLight(s,{worldTime:1600,turn:6,journalId:"a"}),3000);
 assert.equal(remainingLight(s,{worldTime:1000,turn:11,journalId:"a"}),0);
 assert.equal(remainingLight(s,{worldTime:1000,turn:11,journalId:"b"}),3600);
 assert.equal(remainingLight(s,{worldTime:4600}),0);
});
test("native light is preserved when light sources expire",()=>{
 const base={bright:5,dim:15,angle:90};
 assert.deepEqual(tokenLightState(base,[{kind:"torch"}]),{bright:20,dim:40,angle:360});
 assert.deepEqual(tokenLightState(base,[]),base);
 assert.deepEqual(tokenLightState({bright:30,dim:60,angle:360},[{kind:"light"}]),{bright:30,dim:60,angle:360});
 assert.equal(lightSpell({name:"Light",type:"spell",system:{level:0}}),true);
 assert.equal(lightSpell({name:"Light",type:"spell",system:{level:1}}),false);
});
import {advanceRestStreak,actionKey,dungeonSkill} from "../scripts/dungeon-turn-rules.mjs";
test("rest counts only uninterrupted, ready turns, and searches use separate skills",()=>{
 const actor={uuid:"Actor.test"},key=actionKey(actor.uuid);
 let state={}; const ready={actor,record:{ready:true,action:"rest"}};
 for(let turn=1;turn<=6;turn++)state=advanceRestStreak(state,[ready],turn);
 assert.equal(state[key].turns,6);
 assert.deepEqual(advanceRestStreak(state,[{actor,record:{ready:true,action:"watch"}}],7),{});
 assert.equal(advanceRestStreak(state,[ready],9)[key].turns,1);
 assert.equal(dungeonSkill("search"),"nat");
 assert.equal(dungeonSkill("inspect"),"prc");
 assert.equal(dungeonSkill("investigate"),"inv");
});
