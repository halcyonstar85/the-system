import test from "node:test";
import assert from "node:assert/strict";
import {GM_TABS,GM_GROUPS,gmGroupActions} from "../scripts/gm-controls-layout.mjs";
test("each static GM action has one location on its related tab",()=>{
 const all=Object.entries(GM_GROUPS).flatMap(([tab,groups])=>groups.flatMap(g=>g.actions.map(([id])=>[id,tab])));
 const ids=all.map(([id])=>id);assert.equal(ids.length,new Set(ids).size);
 const byId=Object.fromEntries(all);
 assert.deepEqual(GM_TABS.map(([id])=>id),["progression","professions","encounters","world","expeditions"]);
 for(const key of ["buildprofessions","universalkit","professiontrainer","fishingnodes","config","fishingtrainer","safearea"])assert.equal(byId[key],"professions");
 for(const key of ["placecreature","harvest","installharvest","harvestbestiary","reviewharvest"])assert.equal(byId[key],"encounters");
 for(const key of ["buildall","quests","shop","travel","guildbank","partyframe","publishlayout"])assert.equal(byId[key],"world");
 assert.equal(byId.expeditiontracker,"expeditions");
 assert.equal(byId.importexpedition,"expeditions");
 assert.ok(!ids.includes("generateexpedition"));
 assert.ok(!ids.includes("maxcharacter"));assert.ok(!ids.includes("obelisk"));
});
test("global controls do not require a selected character and character controls do",()=>{
 for(const groups of Object.values(GM_GROUPS))for(const g of groups){
  assert.ok(gmGroupActions(g,null).every(a=>a.disabled===(g.domain!=="world")));
  assert.ok(gmGroupActions(g,{getFlag:()=>true}).every(a=>a.disabled===(g.domain!=="world")));
  assert.ok(gmGroupActions(g,{getFlag:()=>false}).every(a=>!a.disabled));
 }
});
