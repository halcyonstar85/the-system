import test from "node:test";
import assert from "node:assert/strict";
import {normalizeRarity,itemRarity,rarityAttribute} from "../scripts/item-rarity-frame.mjs";
test("native rarities match System tiers",()=>{assert.deepEqual(["common","uncommon","rare","veryRare","legendary","artifact"].map(normalizeRarity),["common","uncommon","rare","epic","legendary","mythic"]);});
test("frames reflect actual item rarity and do not expose unidentified tiers",()=>{const item={type:"loot",system:{rarity:"veryRare"},flags:{"the-system":{materialDefinition:{rarity:"rare"}}}};assert.equal(itemRarity(item),"epic");item.system.identified=false;assert.equal(itemRarity(item),"common");assert.equal(itemRarity(item,true),"epic");});
test("ordinary gear is common and unranked spells are not framed",()=>{assert.equal(itemRarity({type:"weapon"}),"common");assert.equal(itemRarity({type:"spell"}),"");assert.equal(rarityAttribute("artifact"),' data-ts-rarity="mythic"');assert.equal(rarityAttribute('"><script>'),"");});
