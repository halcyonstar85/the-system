import test from "node:test";
import assert from "node:assert/strict";
import {searchRank,searchRadius,searchDC,searchBonus,manifestationDC,searchCandidates,searchMatches,expertiseReward,spendForageAction} from "../scripts/foraging-rules.mjs";
import {nodeDiscovered} from "../scripts/resource-discovery.mjs";
test("rank one search and scaling",()=>{assert.equal(searchRadius({talents:{}},"harvesting"),30);assert.equal(searchRank({talents:{woodcraft:5}},"harvesting"),5);assert.equal(searchRadius({talents:{search:4}},"fishing"),75);for(const rank of [1,10,20,30,50])assert.equal(searchDC(rank,rank)-searchBonus(rank),10);assert.ok(searchDC(30,10)-searchBonus(10)>20);assert.equal(manifestationDC(25)-searchBonus(25),15);});
test("only manual or successful search reveals gathering nodes",()=>{const scene={getFlag:()=>["known"]};for(const profession of ["harvesting","mining","fishing"]){const n={id:"unknown",profession,x:0,y:0};assert.equal(nodeDiscovered(n,[{x:0,y:0}],scene),false);assert.equal(nodeDiscovered(n,[],scene,{gm:true}),true);assert.equal(nodeDiscovered({...n,id:"known"},[],scene),true);}});
test("range and DC filters",()=>{const nodes=[{id:"a",profession:"mining",rank:10,x:100,y:0},{id:"b",profession:"mining",rank:40,x:200,y:0},{id:"c",profession:"mining",rank:1,x:400,y:0},{id:"d",profession:"mining",rank:1,x:50,y:0}];const candidates=searchCandidates(nodes,{profession:"mining",origin:{x:0,y:0},range:15,used:n=>n.id==="d"?1:0});assert.deepEqual(candidates.map(n=>n.id),["a","b"]);assert.deepEqual(searchMatches(candidates,12,10).map(n=>n.id),["a"]);});
test("Expert advancement permits one minor and one major",()=>{assert.equal(expertiseReward({x:{type:"profession",advancement:{profession:"mining",rank:20},status:"completed"}},"mining"),true);assert.equal(expertiseReward({},"mining"),false);const row={turn:2,major:null,minor:null,pending:null};const normal=spendForageAction(row,"search",false,{actor:"a"});assert.throws(()=>spendForageAction(normal,"gather"),/major/);const expert=spendForageAction(row,"search",true);assert.equal(spendForageAction(expert,"gather").major,"gather");assert.throws(()=>spendForageAction(expert,"search",true),/minor/);});

import {dawnCycle,manifestationSpent} from "../scripts/foraging-rules.mjs";
test("manifestation refreshes at dawn, not at midnight or rest",()=>{
 const spent=dawnCycle(21600);
 assert.equal(spent,0);
 assert.equal(manifestationSpent(spent,21600),true);
 assert.equal(manifestationSpent(spent,86400),true);
 assert.equal(manifestationSpent(spent,107999),true);
 assert.equal(manifestationSpent(spent,108000),false);
 assert.equal(manifestationSpent(undefined,21600),false);
 assert.equal(manifestationSpent(false,21600),false);
 assert.equal(manifestationSpent(dawnCycle(0),0),true);
 assert.equal(manifestationSpent(dawnCycle(0),21600),false);
 assert.equal(manifestationSpent(2,21600),true);
});

test("all three professions use the same expanded search radii",()=>{for(const k of ["harvesting","mining","fishing"])for(let n=0;n<=4;n++)assert.equal(searchRadius({talents:{[k==="harvesting"?"woodcraft":"search"]:n}},k),[30,40,50,60,75][n]);});

import {gatheringSearchActions} from "../scripts/foraging-rules.mjs";
test("gathering actions reflect learned professions, ranks and expertise without changing shortcuts",()=>{
 const basic=gatheringSearchActions({harvesting:{talents:{}}});
 assert.deepEqual(basic.map(r=>r.action),["forage:harvesting"]);
 assert.equal(basic[0].radius,30);
 const all=gatheringSearchActions({harvesting:{talents:{woodcraft:4}},mining:{talents:{}},fishing:{talents:{search:2}}},k=>k==="harvesting",k=>k+".svg");
 assert.deepEqual(all.map(r=>r.name),["Forage","Prospect","Survey Waters"]);
 assert.deepEqual(all.map(r=>r.radius),[75,30,50]);
 assert.equal(all[0].minor,true);assert.equal(all[1].minor,false);assert.equal(all[0].action,basic[0].action);
});
