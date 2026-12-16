import test from "node:test";
import assert from "node:assert/strict";
import {FRESH_START_FEATS,freshStartEligible,eligibleBackground,randomBackgroundPool,clearIneligibleFreshStart,freshStartRequirements,eligibleFreshStartFeat,freshStartAdvancement,auditFreshStart} from "../scripts/fresh-start.mjs";
import {backgroundSlots,validBackgroundChoices,randomBackgroundChoices} from "../scripts/background-choices.mjs";
import {towerBackgrounds,backgroundData} from "../scripts/backgrounds.mjs";
import {applyStartingTraining} from "../scripts/background-training.mjs";
const bg={id:"fresh-start"},ordinary={id:"artisan"};
const immigrant={group:"Extraplanar",bornOnOrenthis:false,background:bg,freshStartConsent:true};
const feat=(name,rules="2014")=>({name,type:"feat",uuid:"Compendium.test.Item."+name,system:{source:{rules}}});
test("birthplace rather than ancestry controls eligibility; fate never consents",()=>{
 assert.equal(freshStartEligible(immigrant),true);
 for(const s of [{group:"Human",bornOnOrenthis:false},{group:"Extraplanar",bornOnOrenthis:true},{group:"Extraplanar",bornOnOrenthis:null}]){assert.equal(eligibleBackground(bg,s),false);assert.equal(eligibleBackground(ordinary,s),true);}
 assert.deepEqual(randomBackgroundPool([bg,ordinary]),[ordinary]);
 assert.deepEqual(freshStartRequirements(immigrant),[]);
 assert.equal(freshStartRequirements({...immigrant,freshStartConsent:false}).length,1);
 const s={...immigrant,bornOnOrenthis:true,backgroundChoices:{extra1:"a"},kit:"alchemy"};assert.equal(clearIneligibleFreshStart(s),true);assert.equal(s.background,null);assert.equal(s.freshStartConsent,false);assert.deepEqual(s.backgroundChoices,{});
});
test("one fewer background proficiency; ordinary backgrounds unchanged",()=>{
 const options={skills:["skills:arc","skills:ath"].map(value=>({value})),extra:["tool:art:smith","languages:elvish"].map(value=>({value}))};
 const selected={skill1:"skills:arc",skill2:"skills:ath",extra1:"tool:art:smith"};
 assert.equal(backgroundSlots(bg.id).length,3);assert.equal(backgroundSlots(ordinary.id).length,4);
 assert.equal(validBackgroundChoices(options,selected,[],bg.id),true);assert.equal(validBackgroundChoices(options,selected,[],ordinary.id),false);
 assert.equal(validBackgroundChoices(options,randomBackgroundChoices(options,[],()=>0),[]),true);
});
test("exact six permitted 2014 feats, no duplicate feat or fallback",()=>{
 const docs=FRESH_START_FEATS.map(n=>feat(n));const a=freshStartAdvancement("test", [...docs,feat("Lucky"),feat("Tough"),feat("Observant","2024")]);
 assert.equal(a.configuration.choices["0"].count,1);assert.equal(a.configuration.pool.length,6);
 assert.equal(eligibleFreshStartFeat(feat("Actor"),[feat("Actor (PHB)")]),false);assert.equal(eligibleFreshStartFeat(feat("Lucky")),false);
 assert.throws(()=>freshStartAdvancement("test",[feat("Lucky")]));
});
test("background registers and final audit requires exactly one distinct linked feat",()=>{
 const entry=towerBackgrounds.find(b=>b.id===bg.id);assert.ok(entry);assert.equal(backgroundData(entry).system.identifier,bg.id);
 const state={};assert.equal(applyStartingTraining(state,bg.id,null,()=>({})),true);assert.equal(state.backgroundTraining.id,bg.id);
 const granted={...feat("Actor"),id:"feat1"};const background={type:"background",system:{identifier:bg.id,advancement:[{type:"ItemChoice",value:{added:{0:{feat1:granted.uuid}}}}]}};
 const actor={items:[background,granted],getFlag:()=>true};assert.deepEqual(auditFreshStart(actor,immigrant),[]);
 actor.items.push({...granted,id:"feat2"});assert.equal(auditFreshStart(actor,immigrant).length,1);
 actor.items=[background];assert.equal(auditFreshStart(actor,immigrant).length,1);
});
