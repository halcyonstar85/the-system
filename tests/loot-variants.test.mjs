import assert from "node:assert/strict";
import {scrollLevel,scrollRarity,variantNames,needsLootVariant,resolveNativeLoot} from "../scripts/loot-variants.mjs";
assert.equal(scrollLevel("Spell Scroll Cantrip"),0);assert.equal(scrollLevel("Spell Scroll (1st Level)"),1);assert.equal(scrollLevel("Spell Scroll Level 1"),1);assert.equal(scrollLevel("Spell Scroll: Fire Bolt"),null);
assert.equal(scrollRarity(1),"common");assert.equal(scrollRarity(3),"uncommon");assert.equal(scrollRarity(5),"rare");assert.equal(scrollRarity(8),"veryRare");assert.equal(scrollRarity(9),"legendary");
assert.equal(variantNames("Flame Tongue").length,5);assert.ok(variantNames("Vorpal Sword").includes("Vorpal Longsword"));assert.equal(needsLootVariant({type:"weapon",name:"Flame Tongue Longsword"}),false);
const spell={type:"spell",name:"Fire Bolt",uuid:"Compendium.test.Item.firebolt",system:{level:0,description:{value:"Fire damage"},source:{rules:"2014"}},toObject(){return {name:this.name,type:this.type,system:this.system};}};
const pack={collection:"test.spells",documentName:"Item",getIndex:async()=>[{type:"spell",name:"Fire Bolt",_id:"firebolt",system:{level:0}}],getDocument:async()=>spell};
const scroll=await resolveNativeLoot("Spell Scroll (Cantrip)","consumable",{packs:[pack],lookup:async()=>{throw Error("Blank scroll lookup forbidden");},createScroll:async()=>({type:"consumable",name:"Scroll",system:{activities:{a:{type:"cast",spell:{uuid:spell.uuid}}},source:{rules:"2014"}}}),normalize:x=>x,rng:()=>0});
assert.equal(scroll.name,"Spell Scroll: Fire Bolt");assert.equal(scroll.system.rarity,"common");assert.equal(scroll.flags["the-system"].lootSpell.level,0);

assert.equal(scroll.system.description.value,"Fire damage");assert.equal(scroll.system.activities.a.spell.spellbook,false);assert.equal(scroll.system.activities.a.consumption.targets[0].type,"itemUses");assert.equal(scroll.system.uses.autoDestroy,true);
