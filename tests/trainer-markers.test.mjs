import test from "node:test";
import assert from "node:assert/strict";
import {TRAINER_ICONS,trainerMarkerProfessions,trainerMarkerEligible,trainerMarkerVisible,trainerMarkerLayout} from "../scripts/trainer-markers.mjs";
const npc=()=>({actor:{type:"npc",system:{attributes:{hp:{value:5}}}},document:{hidden:false},mesh:{visible:true,renderable:true}});
test("only designated living NPC trainers receive a marker",()=>{
 const t=npc(),cfg={enabled:true,professions:["fishing"]};
 assert.equal(trainerMarkerEligible(t,cfg),true);assert.equal(trainerMarkerEligible(t,{}),false);
 assert.equal(trainerMarkerEligible({...t,actor:{type:"character"}},cfg),false);
 assert.equal(trainerMarkerEligible({...t,document:{hidden:true}},cfg),false);
 assert.equal(trainerMarkerEligible({...t,isPreview:true},cfg),false);
 assert.equal(trainerMarkerEligible({...t,combatant:{isDefeated:true}},cfg),false);
 t.actor.system.attributes.hp.value=0;assert.equal(trainerMarkerEligible(t,cfg),false);
});
test("profession icons are unique and use only supported assets",()=>{
 assert.deepEqual(trainerMarkerProfessions({enabled:true,professions:["fishing","alchemy","fishing","invalid"]}),["fishing","alchemy"]);
 assert.deepEqual(trainerMarkerProfessions({enabled:false,professions:["fishing"]}),[]);
 assert.equal(Object.keys(TRAINER_ICONS).length,10);
});
test("visibility follows the token and mesh; layout wraps icons in compact rows",()=>{
 const t=npc();assert.equal(trainerMarkerVisible(t),true);
 for(const field of ["visible","isVisible","renderable"])assert.equal(trainerMarkerVisible({...t,[field]:false}),false);
 assert.equal(trainerMarkerVisible({...t,mesh:{renderable:false}}),false);
 const a=trainerMarkerLayout(100,100,7);assert.equal(a.x,50);assert.equal(a.columns,5);assert.equal(a.rows,2);assert.ok(a.y<0);
 assert.equal(trainerMarkerLayout(200,200,1).scale,1);
});
