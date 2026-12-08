import assert from "node:assert/strict";
import {hitGatherNode,rewardRow,chooseGatheringToken,rewardHeadPoint} from "../scripts/gathering-ui.mjs";
const nodes=[{id:"plant",x:100,y:100,tileId:"a"},{id:"mine",x:300,y:100,tileId:"b"},{id:"legacy",x:500,y:100}];
const tile=id=>({x:id==="a"?50:250,y:70,width:100,height:60,rotation:0,hidden:id==="b"});
assert.equal(hitGatherNode({x:120,y:100},nodes,tile).id,"plant");
assert.equal(hitGatherNode({x:100,y:140},nodes,tile),null);
assert.equal(hitGatherNode({x:300,y:100},nodes,tile),null);
assert.equal(hitGatherNode({x:500,y:100},nodes,tile).id,"legacy");
assert.equal(hitGatherNode({x:100,y:145},nodes,id=>({x:id==="a"?100:300,y:100,width:100,height:60,anchorX:.5,anchorY:.5,rotation:90})).id,"plant");
assert.equal(rewardRow("test",{name:"Gem",rarity:"veryRare"},2).rarity,"epic");

const actors=[{id:"1",actor:{uuid:"A"},controlled:false,center:{x:100,y:100},document:{x:50,y:50}},{id:"2",actor:{uuid:"A"},controlled:true,center:{x:300,y:100},document:{x:250,y:50}},{id:"3",actor:{uuid:"B"},controlled:true,document:{}}];
assert.equal(chooseGatheringToken(actors,"A",{x:100,y:100}).id,"2");
actors[1].controlled=false;
assert.equal(chooseGatheringToken(actors,"A",{x:100,y:100}).id,"1");
assert.deepEqual(rewardHeadPoint({x:100,y:200,w:100,h:150,document:{}}),{x:150,y:200});
assert.deepEqual(rewardHeadPoint({document:{x:10,y:20,width:2,height:1}},100),{x:110,y:20});
