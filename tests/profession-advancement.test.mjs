import test from "node:test";
import assert from "node:assert/strict";
import {PROFESSIONS,thresholdsFor,rankOf,professionTitle} from "../scripts/profession-data.mjs";
import {advancementOptions,advancementMilestones,advancementBinding,bindAdvancementQuests,advancementXP,pendingAdvancementGate,pendingAdvancementOffers} from "../scripts/profession-advancement.mjs";
const state=(k,xp)=>({learned:{[k]:{xp}}});
const template=(g,id="q")=>({id,title:"Trial",type:"profession",advancement:{profession:g.profession,rank:g.rank},objectives:[{id:"1",text:"Do the trial"}]});
test("all professions have fifty ranks, use calibrated XP thresholds and share titles",()=>{
 assert.equal(advancementOptions().length,Object.keys(PROFESSIONS).length*2);
 for(const k of Object.keys(PROFESSIONS)){
  const t=thresholdsFor(k);
  assert.equal(t.length,50);assert.equal(t.at(-1),8200);
  assert.ok(t.every((x,i)=>!i||x>t[i-1]));
  assert.equal(professionTitle(20,k),"Expert");assert.equal(professionTitle(50,k),"Legendary");
  assert.deepEqual([1,5,10,15,20,25,30,35,40,45,50].map(rank=>t[rank-1]),[0,120,360,720,1200,1850,2650,3650,4900,6400,8200]);
  const gs=advancementMilestones(k);
  assert.deepEqual(gs.map(g=>g.rank),[20,50]);
  for(const g of gs){assert.equal(rankOf(g.threshold-1,k),g.rank-1);assert.equal(rankOf(g.threshold,k),g.rank);assert.equal(advancementBinding(g.key).key,g.key);}
 }
});
test("large XP awards cannot skip either gate; only the matching completed quest unlocks it",()=>{
 for(const k of Object.keys(PROFESSIONS)){
  const [first,last]=advancementMilestones(k),s=state(k,0);
  assert.equal(advancementXP(s,k,1e6),first.threshold-1);
  assert.equal(advancementXP(s,k,50),0);
  assert.equal(pendingAdvancementGate(k,s.learned[k].xp).rank,20);
  const q=template(first),unrelated={...q,advancement:{profession:"not-"+k,rank:20},status:"completed"};
  bindAdvancementQuests(s,{other:unrelated,q:{...q,status:"active"}});
  assert.equal(advancementXP(s,k,100),0);
  bindAdvancementQuests(s,{q:{...q,status:"active",objectives:[{done:true}]}});
  assert.equal(advancementXP(s,k,1e6),last.threshold-first.threshold);
  assert.equal(s.learned[k].xp,last.threshold-1);
  assert.equal(advancementXP(s,k,5),0);
  bindAdvancementQuests(s,{q:{...q,status:"completed"},final:{...template(last,"final"),status:"completed"}});
  assert.equal(advancementXP(s,k,100),1);
  assert.equal(rankOf(s.learned[k].xp,k),50);
  assert.equal(advancementXP(s,k,1),0);
 }
});
test("existing advanced characters are not demoted and only future gates apply",()=>{
 const k="fishing",[first,last]=advancementMilestones(k),s=state(k,first.threshold+50);
 assert.equal(advancementXP(s,k,1),1);
 assert.equal(advancementXP(s,k,1e6),last.threshold-1-first.threshold-51);
 assert.equal(s.learned[k].xp,last.threshold-1);
});
test("auto issue waits for the milestone, uses the configured template and never duplicates",()=>{
 const k="cooking",[first,last]=advancementMilestones(k),q=template(first),q2=template(last,"q2"),catalog={q,q2};
 const s=state(k,first.threshold-2);assert.deepEqual(pendingAdvancementOffers(s,{},catalog),[]);
 s.learned[k].xp++;assert.deepEqual(pendingAdvancementOffers(s,{},catalog),[q]);
 for(const status of ["offered","active","completed"])assert.deepEqual(pendingAdvancementOffers(s,{q:{...q,status}},catalog),[]);
 assert.deepEqual(pendingAdvancementOffers(s,{},{}),[]);
 assert.deepEqual(pendingAdvancementOffers(s,{}, {q,dup:template(first,"dup")}),[]);
 s.learned[k].xp=last.threshold-1;assert.deepEqual(pendingAdvancementOffers(s,{q:{...q,status:"completed"}},catalog),[q2]);
});
