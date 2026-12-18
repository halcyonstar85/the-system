import test from "node:test";
import assert from "node:assert/strict";
import {challengeInput,challengeProgress,challengeView,authoredPuzzleStats} from "../scripts/expedition-challenge-model.mjs";
const ch={id:"audit",room:5,name:"Audit Console",prompt:"Witness, balance, release.",controls:["Balance","Purge","Witness","Release"],order:[2,0,3],success:"Authorized",failure:"A loud clang"};
test("the original authored sequence resolves exactly once",()=>{
 let state=challengeProgress(ch);
 for(const move of [2,0,3]){const r=challengeInput(ch,state,move,{progress:state.progress,attempts:state.attempts});state=r.state;}
 assert.deepEqual(state,{progress:3,attempts:0,solved:true});assert.equal(challengeInput(ch,state,1).kind,"solved");
});
test("wrong controls reset progress and flag noise; stale requests do not reset progress",()=>{
 const first=challengeInput(ch,{},2).state;
 const stale=challengeInput(ch,first,2,{progress:0,attempts:0});assert.equal(stale.kind,"stale");assert.deepEqual(stale.state,first);
 const wrong=challengeInput(ch,first,1,{progress:1,attempts:0});assert.equal(wrong.kind,"failure");assert.equal(wrong.loud,true);assert.deepEqual(wrong.state,{progress:0,attempts:1,solved:false});
 assert.throws(()=>challengeInput(ch,{},99),/valid puzzle control/);
});
test("player-facing state contains no private answer sequence",()=>{
 const publicState=challengeView(ch,{});assert.equal(publicState.order,undefined);assert.equal(publicState.success,undefined);assert.deepEqual(publicState.controls,ch.controls);assert.equal(publicState.total,3);
});
test("old imported puzzles remain accessible and placement status is independent from progress",()=>{
 const records={audit:{progress:2,attempts:1,solved:false}};
 const missing=authoredPuzzleStats([ch],records,[],"bank");
 assert.equal(missing.total,1);assert.equal(missing.placed,0);assert.equal(missing.rows[0].state.progress,2);
 const placed=authoredPuzzleStats([ch],records,[{challengeId:"audit",expeditionId:"other"},{challengeId:"audit",expeditionId:"bank"}],"bank");
 assert.equal(placed.placed,1);assert.equal(placed.rows[0].state.progress,2);assert.equal(placed.solved,0);
});

