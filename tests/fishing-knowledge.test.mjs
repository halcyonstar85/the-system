import test from "node:test";
import assert from "node:assert/strict";
import {fishKnowledge,fishingCheckPresentation,learnFishEncounter} from "../scripts/fishing-knowledge.mjs";
const item={id:"catfish",name:"Mudrock Catfish"},encounter={dc:11,successes:2,attempts:3};
const present=s=>fishingCheckPresentation(s,item,encounter,{remaining:3,successes:0,mod:3,hook:79,img:"fish.webp"});
test("new encounters conceal identity, art, requirements and DC",()=>{
 const p=present({});assert.equal(p.name,"Unknown Fish");assert.equal(p.img,null);assert.equal(p.dc,null);assert.equal(p.required,null);assert.equal(p.remaining,null);assert.equal(p.successes,null);assert.equal(p.mod,3);assert.ok(!p.subtitle.includes("79"));
});
test("failed encounter teaches DC without identifying the fish",()=>{
 const state={};assert.equal(learnFishEncounter(state,{item,encounter,kind:"escaped",attempts:1}).learnedDC,true);const p=present(state);assert.equal(p.dc,11);assert.equal(p.img,"fish.webp");assert.equal(p.name,"Unknown Fish");assert.equal(p.required,null);assert.equal(fishKnowledge(state,item,15).dcKnown,false);assert.equal(present({}).dc,null);
});
test("abandoning an encounter does not grant discovery; landing or prior catch reveals species",()=>{
 const state={};learnFishEncounter(state,{item,encounter,kind:"escaped",attempts:1,abandoned:true});assert.equal(present(state).dc,null);
 learnFishEncounter(state,{item,encounter,kind:"fish",disposition:"release",attempts:2});assert.equal(present(state).name,item.name);assert.equal(present(state).required,2);assert.equal(present({fishLog:{"io-catfish":{count:1}}}).img,"fish.webp");
});

test("legacy escaped DC records also unlock the image",()=>{const p=present({fishKnowledge:{"io-catfish":{caught:false,dcs:[11]}}});assert.equal(p.img,"fish.webp");assert.equal(p.name,"Unknown Fish");});

test("discovery fanfare is earned on first landing only, even after previous escape",()=>{
 const state={};assert.equal(!!learnFishEncounter(state,{item,encounter,kind:"escaped",attempts:1}).newDiscovery,false);
 assert.equal(learnFishEncounter(state,{item,encounter,kind:"fish",disposition:"release",attempts:2}).newDiscovery,true);
 assert.equal(learnFishEncounter(state,{item,encounter,kind:"fish",attempts:2}).newDiscovery,false);
 assert.equal(learnFishEncounter({fishLog:{"io-catfish":{count:1}}},{item,encounter,kind:"fish"}).newDiscovery,false);
 assert.equal(learnFishEncounter({},{item,encounter,kind:"manual",caught:true}).newDiscovery,true);
 assert.equal(!!learnFishEncounter({},{kind:"junk",item}).newDiscovery,false);
});
