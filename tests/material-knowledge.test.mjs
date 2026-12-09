import test from "node:test";
import assert from "node:assert/strict";
import {learnMaterialProperties,knowsMaterialProperties,materialInfo,materialInfoHTML,materialPropertySummary,learnFirstMaterialProperty,isRawEdible} from "../scripts/material-knowledge.mjs";
const herb={name:"Medicinal Herb",rarity:"uncommon",tags:["herb","reagent"],craftProperties:[{use:"alchemy",label:"+1d4 healing (manual)"}]};
test("unknown materials conceal bonuses but always show professions and family",()=>{const html=materialInfoHTML(materialInfo("herb",herb,{},["Alchemy","Cooking"]));assert.match(html,/>\?<\/div>/);assert.match(html,/Alchemy/);assert.match(html,/Cooking/);assert.match(html,/Botanical Materials/);assert.doesNotMatch(html,/1d4/);});
test("learning is per character, identity and rarity; no special bonuses before use",()=>{const a={},b={};assert.equal(learnMaterialProperties(a,"herb",herb),true);assert.equal(learnMaterialProperties(a,"herb",herb),false);assert.equal(knowsMaterialProperties(a,"herb",herb),true);assert.equal(knowsMaterialProperties(b,"herb",herb),false);assert.equal(knowsMaterialProperties(a,"herb",{...herb,rarity:"rare"}),false);assert.match(materialInfoHTML(materialInfo("herb",herb,a,["Alchemy"])),/1d4 healing/);});

test("ordinary components have no mystery marker or discovery instruction",()=>{for(const rarity of ["common","uncommon","rare"]){const state={},m={name:"Ore",rarity,tags:["ore","metal"]};const info=materialInfo("ore",m,state,["Mining"]),html=materialInfoHTML(info);assert.equal(info.hasProperties,false);assert.match(html,new RegExp(rarity+" component\\."));assert.doesNotMatch(html,/Unknown|discover its properties|\\? Unknown/);assert.equal(materialPropertySummary(info),info.description);assert.equal(learnMaterialProperties(state,"ore",m),false);assert.equal(state.knownMaterialProperties,undefined);}});
test("common materials with actual properties retain discovery",()=>{const m={...herb,rarity:"common"};const state={};assert.equal(materialInfo("herb",m,state).hasProperties,true);assert.match(materialInfoHTML(materialInfo("herb",m,state)),/>\?<\/div>/);assert.equal(learnMaterialProperties(state,"herb",m),true);assert.match(materialInfoHTML(materialInfo("herb",m,state)),/1d4 healing/);});
test("food-only and rune-only properties are discoverable",()=>{for(const m of [{name:"Food",rarity:"rare",foodBonuses:[{label:"+2 temporary HP"}]},{name:"Rune",rarity:"rare",rune:true,description:"A magic effect."}]){const s={};assert.equal(materialInfo("x",m,s).hasProperties,true);assert.deepEqual(materialInfo("x",m,s).bonuses,[]);assert.equal(learnMaterialProperties(s,"x",m),true);assert.equal(materialInfo("x",m,s).bonuses.length,1);}});

test("edible first property is learned only once, remaining slots stay hidden",()=>{
 const state={},meat={name:"Fiend Meat",rarity:"epic",tags:["food","meat"],foodBonuses:[{label:"Advantage on a check",minutes:60},{label:"Fire resistance",minutes:30}]};
 const hidden=materialInfo("meat",meat,state);
 assert.equal(materialPropertySummary(hidden),"?\n?");
 assert.equal((materialInfoHTML(hidden).match(/>\?<\/div>/g)||[]).length,2);
 assert.equal(learnFirstMaterialProperty(state,"meat",meat).label,"Advantage on a check for 60 minutes");
 assert.equal(materialPropertySummary(materialInfo("meat",meat,state)),"Advantage on a check for 60 minutes\n?");
 assert.equal(learnFirstMaterialProperty(state,"meat",meat),null);
 assert.equal(knowsMaterialProperties(state,"meat",meat),false);
 assert.equal(materialPropertySummary(materialInfo("meat",meat,{})),"?\n?");
 assert.equal(materialPropertySummary(materialInfo("meat",{...meat,rarity:"rare"},state)),"?\n?");
 assert.equal(learnMaterialProperties(state,"meat",meat),true);
 assert.equal(materialPropertySummary(materialInfo("meat",meat,state)),"Advantage on a check for 60 minutes\nFire resistance for 30 minutes");
});
test("non-edible raw materials cannot reveal properties by eating",()=>{
 for(const m of [{...herb,tags:["metal","ore"]},{...herb,tags:["gem"]},{...herb,tags:["hide"]},{...herb,tags:["reagent"]}]){
 const state={};assert.equal(isRawEdible(m),false);assert.equal(learnFirstMaterialProperty(state,"x",m),null);assert.equal(state.knownMaterialProperties,undefined);
 }
});
test("plain edible food has no secret property",()=>{const m={name:"Meat",rarity:"common",tags:["food"]};assert.equal(isRawEdible(m),true);assert.equal(learnFirstMaterialProperty({},"meat",m),null);});

test("GM can inspect rune properties without an actor or discovery; default remains hidden",()=>{
 const rune={name:"Ancient Rune of the Phoenix",rarity:"legendary",rune:"ancient-phoenix",description:"Regain 3d8+5 HP."};
 const state={};
 assert.equal(materialPropertySummary(materialInfo("phoenix",rune,null,[],{revealAll:true})),"Regain 3d8+5 HP.");
 assert.equal(materialPropertySummary(materialInfo("phoenix",rune,state)),"?");
 assert.equal(state.knownMaterialProperties,undefined);
 assert.match(materialInfoHTML(materialInfo("phoenix",rune,null,[],{revealAll:true})),/3d8\+5 HP/);
 assert.doesNotMatch(materialInfoHTML(materialInfo("phoenix",rune,null)),/3d8/);
});
