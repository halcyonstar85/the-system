import test from "node:test";
import assert from "node:assert/strict";
import {isSpellScroll,castingCheck,wizardSpellLimit,spellClassIds,canOfferCopy} from "../scripts/spell-scrolls.mjs";
test("ordinary scroll casting checks follow the class-list rule; off-list uses Arcana",()=>{
 assert.equal(castingCheck(3,true,3),null);
 assert.deepEqual(castingCheck(5,true,3,"wis"),{ability:"wis",dc:15});
 assert.deepEqual(castingCheck(9,false,9,"cha"),{skill:"arc",ability:"int",dc:19});
 assert.deepEqual(castingCheck(0,false,0),{skill:"arc",ability:"int",dc:10});
});
test("wizard capacity uses wizard levels rather than total character level",()=>{
 assert.equal(wizardSpellLimit({system:{levels:3}}),2);
 assert.equal(wizardSpellLimit({system:{levels:20}}),9);
 assert.equal(wizardSpellLimit(null),0);
});
test("named scrolls are recognized; blank templates and progression crystals are not",()=>{
 assert.equal(isSpellScroll({type:"consumable",name:"Spell Scroll: Scatter",system:{type:{value:"scroll"}}}),true);
 assert.equal(isSpellScroll({type:"consumable",name:"Spell Scroll 1st Level",system:{type:{value:"scroll"}}}),false);
 assert.equal(isSpellScroll({type:"consumable",name:"Ascension Crystal",system:{}}),false);
});
test("wizard copy requires a wizard class and class spell-list membership",()=>{
 const scroll={type:"consumable",name:"Spell Scroll: Scatter",system:{},actor:{items:[{type:"class",system:{identifier:"wizard",levels:1}}]}};
 assert.equal(canOfferCopy(scroll),true);assert.equal(canOfferCopy({...scroll,actor:{items:[]}}),false);
 assert.deepEqual([...spellClassIds({system:{spellLists:new Set(["class:wizard","class:sorcerer","subclass:foo"])}})],["wizard","sorcerer"]);
});
