import test from "node:test";
import assert from "node:assert/strict";
import {raceOptions,applySidePortraits,sidePortrait} from "../scripts/ancestries.mjs";
test("new ancestry art and excluded races",()=>{
 const names=["Cavis","Fairy","Githyanki","Harengon","Groak'Ar Groakii","Hadozee","Hexblood","Leonin","Hapigo Lottle","Loxodon","Minotaur","Owlin","Plasmoid","Lotorite Raccling","Satyr","Thri-kreen","Vedalken","Simic Hybrid","Reborn","Kender","Autognome","Centaur","Giff","Dhampir","Verdan","Dhampir (VRGR)","Verdan (AI)"];
 const c=applySidePortraits(raceOptions(names.map((name,i)=>({name,uuid:String(i),score:1,extraplanar:true}))));
 assert.equal(c.extra.length,17);
 for(const g of c.extra){assert.match(g.img,/race-portraits\/.*\.webp$/);for(const v of g.variants)assert.equal(v.img,g.img);}
 assert.match(sidePortrait("Veldalken"),/vedalken\.webp$/);
});

test("all uploaded variants and alternate imported names resolve to dedicated portraits",()=>{
 const cases={
  "chromatic dragonborn": "chromatic-dragonborn",
  "blue dragonborn": "blue-dragonborn",
  "black dragonborn": "black-dragonborn",
  "white dragonborn": "white-dragonborn",
  "green dragonborn": "green-dragonborn",
  "gem dragonborn": "gem-dragonborn",
  "emerald dragonborn": "emerald-dragonborn",
  "metallic dragonborn": "metallic-dragonborn",
  "silver dragonborn": "silver-dragonborn",
  "bronze dragonborn": "bronze-dragonborn",
  "high elf": "high-elf",
  "wood elf": "wood-elf",
  "drow": "drow",
  "eladrin": "eladrin",
  "shadar kai": "shadar-kai",
  "astral elf": "astral-elf",
  "sea elf": "sea-elf",
  "winter elf": "winter-elf",
  "sun elf": "sun-elf",
  "moon elf": "moon-elf",
  "air genasi": "air-genasi",
  "earth genasi": "earth-genasi",
  "fire genasi": "fire-genasi",
  "water genasi": "water-genasi",
  "high half elf": "high-half-elf",
  "wood half elf": "wood-half-elf",
  "drow half elf": "drow-half-elf",
  "eladrin half elf": "eladrin-half-elf",
  "shadar kai half elf": "shadar-kai-half-elf",
  "Dragonborn (Chromatic)": "chromatic-dragonborn",
  "Dragonborn (Gem)": "gem-dragonborn",
  "Dragonborn (Metallic)": "metallic-dragonborn",
  "Dragonborn (Blue)": "blue-dragonborn",
  "Dragonborn (Gold)": "metallic-dragonborn",
  "Dragonborn (Amethyst)": "gem-dragonborn",
  "Elf (High)": "high-elf",
  "Elf (Wood Elf)": "wood-elf",
  "Dark Elf (Drow)": "drow",
  "Elf (Drow)": "drow",
  "Elf (Sea)": "sea-elf",
  "Elf (Shadar-kai)": "shadar-kai",
  "Genasi (Fire)": "fire-genasi",
  "Genasi (Air Genasi)": "air-genasi",
  "Half-Elf (High Elf Descent)": "high-half-elf",
  "Half-Elf (Wood Elf Descent)": "wood-half-elf",
  "Half-Elf (Drow Descent)": "drow-half-elf",
  "Half-Elf (Eladrin)": "eladrin-half-elf",
  "Half-Elf (Shadar-kai)": "shadar-kai-half-elf",
  "High Elf (PHB)": "high-elf",
  "Fire Genasi (MPMM)": "fire-genasi",
  "Dragonborn": "dragonborn",
  "Elf": "elf",
  "Genasi": "genasi",
  "Half-Elf": "half-elf"
};
 for(const [name,file] of Object.entries(cases))assert.equal(sidePortrait(name),"modules/the-system/assets/race-portraits/"+file+".webp",name);
});
test("specific variant artwork overrides family artwork without changing compendium identities",()=>{
 const input=[{name:"High Elf",uuid:"high",score:10},{name:"Wood Elf",uuid:"wood",score:10},{name:"Half-Elf (Drow Descent)",uuid:"half",score:10},{name:"Genasi (Fire)",uuid:"fire",score:10},{name:"Genasi (Water)",uuid:"water",score:10}];
 const c=applySidePortraits(raceOptions(input));
 const all=c.extra.flatMap(g=>g.variants);assert.equal(all.length,input.length);
 for(const v of all)assert.equal(v.img,sidePortrait(v.name));
 assert.equal(c.extra.find(g=>g.name==="Elf").img,sidePortrait("Elf"));
 assert.deepEqual(all.map(v=>v.uuid).sort(),input.map(v=>v.uuid).sort());
});
