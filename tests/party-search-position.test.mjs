import test from "node:test";
import assert from "node:assert/strict";
import {partySearchPosition,corpseScreenRect} from "../scripts/party-search-position.mjs";
const viewport={left:0,top:0,right:1000,bottom:800},panel={width:300,height:160};
test("centered above the corpse, not above the selected character",()=>assert.deepEqual(partySearchPosition({left:450,top:400,right:550,bottom:500},panel,viewport),{left:350,top:228}));
test("flips below a corpse near the top",()=>assert.deepEqual(partySearchPosition({left:450,top:30,right:550,bottom:130},panel,viewport),{left:350,top:142}));
test("clamps at the viewport sides",()=>{assert.equal(partySearchPosition({left:0,top:400,right:100,bottom:500},panel,viewport).left,8);assert.equal(partySearchPosition({left:900,top:400,right:1000,bottom:500},panel,viewport).left,692);});
test("offscreen corpses hide the panel",()=>assert.equal(partySearchPosition({left:1010,top:400,right:1110,bottom:500},panel,viewport),null));
test("world projection follows pan and zoom using the rendered token position",()=>{
 const token={x:100,y:200,w:100,h:100,document:{x:0,y:0,width:1,height:1}};
 const canvas={scene:{grid:{size:100}},clientCoordinatesFromCanvas:p=>({x:p.x*2+50,y:p.y*2-40})};
 assert.deepEqual(corpseScreenRect(canvas,token,null),{left:250,top:360,right:450,bottom:560});
 canvas.clientCoordinatesFromCanvas=p=>({x:p.x*.5,y:p.y*.5});
 assert.deepEqual(corpseScreenRect(canvas,token,null),{left:50,top:100,right:100,bottom:150});
});
test("fallback canvas projection respects renderer scale and board offset",()=>{
 const canvas={scene:{grid:{size:100}},stage:{worldTransform:{apply:p=>({x:p.x+10,y:p.y+20})}},app:{renderer:{screen:{width:500,height:400}}}};
 const view={getBoundingClientRect:()=>({left:40,top:50,width:1000,height:800})};
 assert.deepEqual(corpseScreenRect(canvas,{document:{x:100,y:100,width:2,height:1}},view),{left:260,top:290,right:660,bottom:490});
});
