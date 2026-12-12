import test from "node:test";
import assert from "node:assert/strict";
import {missingStageRequirements,stageValid} from "../scripts/creator-registry.mjs";
import {missingBackgroundChoices,validBackgroundChoices} from "../scripts/background-choices.mjs";
import {missingGalleryRequirements,missingSelectionRequirements,missingAttributeRequirements,setRequirementButton} from "../scripts/creator-requirements.mjs";

test("ancestry identifies name and race independently; surname is optional",()=>{
 const s={step:"ancestry",name:"",group:null,race:null};
 assert.deepEqual(missingStageRequirements(s),["Enter your character's first name.","Select an ancestry."]);
 s.name="Ada";s.group="Dwarf";
 assert.deepEqual(missingStageRequirements(s),["Select an ancestry variant."]);
 s.race={};assert.equal(stageValid(s),true);
});
test("class and attribute requirements are both reported",()=>{
 const s={step:"class",name:"Ada",race:{},scores:[15,15,14,8,8,8]};
 assert.deepEqual(missingStageRequirements(s),["Select a class.","Spend 2 remaining attribute points."]);
 s.class={};s.scores[2]=15;assert.deepEqual(missingStageRequirements(s),[]);
});
test("background and birthplace requirements remain independent",()=>{
 const s={step:"background",name:"Ada",race:{},class:{},scores:[15,15,15,8,8,8],group:"Extraplanar",bornOnOrenthis:false,background:{training:{kit:true}}};
 assert.deepEqual(missingStageRequirements(s),["Choose an artisan's kit.","Select your universe.","Enter your homeworld's name."]);
 s.kit="kit";s.bornOnOrenthis=true;assert.equal(stageValid(s),true);
});
test("background hints identify missing or conflicting specific slots",()=>{
 const options={skills:[{value:"skills:a"},{value:"skills:b"}],extra:[{value:"tool:a"},{value:"languages:b"}]};
 const selected={skill1:"skills:a",skill2:"skills:b",extra1:"tool:a"};
 assert.deepEqual(missingBackgroundChoices(options,selected).map(s=>s.key),["extra2"]);
 selected.extra2="languages:b";assert.equal(validBackgroundChoices(options,selected),true);
 assert.deepEqual(missingBackgroundChoices(options,selected,["skills:a"]).map(s=>s.key),["skill1"]);
});
test("gallery and generic selection hints update as choices are completed",()=>{
 assert.deepEqual(missingGalleryRequirements({family:null,race:null}),["Select an extraplanar ancestry."]);
 assert.deepEqual(missingGalleryRequirements({family:{},race:null}),["Select an ancestry variant."]);
 assert.deepEqual(missingGalleryRequirements({race:{}}),[]);
 assert.deepEqual(missingSelectionRequirements([{}],2),["Select 1 more option."]);
 assert.deepEqual(missingSelectionRequirements([{}],2,{optional:true}),[]);
 assert.deepEqual(missingSelectionRequirements([{},{}],2),[]);
 assert.deepEqual(missingAttributeRequirements(1),["Allocate 1 remaining attribute point."]);
});
test("starting magic reports exact remaining counts by group",()=>{
 const quotas=new Map([["Cantrips",4],["1st-Level Spells",2]]);
 const choices=[{group:"Cantrips"},{group:"Cantrips"},{group:"Cantrips"},{group:"1st-Level Spells"}];
 assert.deepEqual(missingSelectionRequirements(choices,6,{quotas}),["Select 1 more: Cantrips.","Select 1 more: 1st-Level Spells."]);
 choices.push({group:"Cantrips"});
 assert.deepEqual(missingSelectionRequirements(choices,6,{quotas}),["Select 1 more: 1st-Level Spells."]);
 choices.push({group:"1st-Level Spells"});assert.deepEqual(missingSelectionRequirements(choices,6,{quotas}),[]);
});
