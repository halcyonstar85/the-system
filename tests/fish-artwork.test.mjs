import test from "node:test";
import assert from "node:assert/strict";
import {fishArtwork} from "../scripts/fish-artwork.mjs";
const generic="systems/dnd5e/icons/svg/items/loot.svg";
const fish={type:"loot",img:generic,system:{description:{value:'<td class="weight">2 lb</td><td class="level">Level 1</td><td class="fish-description">Fish</td>'}}};
test("unillustrated fish use the existing fish icon",()=>{assert.equal(fishArtwork(fish),"modules/the-system/assets/illustrated/material-fish.svg");});
test("custom artwork and ordinary loot remain unchanged",()=>{assert.equal(fishArtwork({...fish,img:"modules/io-wsd-fishing/assets/art/fish.webp"}),"modules/io-wsd-fishing/assets/art/fish.webp");assert.equal(fishArtwork({type:"loot",img:generic}),generic);assert.equal(fishArtwork({...fish,flags:{"the-system":{material:"fish"}}}),"modules/the-system/assets/illustrated/fish/river-trout.webp");});
