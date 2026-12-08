import test from "node:test";
import assert from "node:assert/strict";
import {learnMaterialProperties,knowsMaterialProperties,materialInfo,materialInfoHTML} from "../scripts/material-knowledge.mjs";
const herb={name:"Medicinal Herb",rarity:"uncommon",tags:["herb","reagent"],craftProperties:[{use:"alchemy",label:"+1d4 healing (manual)"}]};
test("unknown materials conceal bonuses but always show professions and family",()=>{const html=materialInfoHTML(materialInfo("herb",herb,{},["Alchemy","Cooking"]));assert.match(html,/Unknown/);assert.match(html,/Alchemy/);assert.match(html,/Cooking/);assert.match(html,/Botanical Materials/);assert.doesNotMatch(html,/1d4/);});
test("learning is per character, identity and rarity; no special bonuses before use",()=>{const a={},b={};assert.equal(learnMaterialProperties(a,"herb",herb),true);assert.equal(learnMaterialProperties(a,"herb",herb),false);assert.equal(knowsMaterialProperties(a,"herb",herb),true);assert.equal(knowsMaterialProperties(b,"herb",herb),false);assert.equal(knowsMaterialProperties(a,"herb",{...herb,rarity:"rare"}),false);assert.match(materialInfoHTML(materialInfo("herb",herb,a,["Alchemy"])),/1d4 healing/);});
