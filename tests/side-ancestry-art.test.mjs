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


test("dwarf, gnome and halfling variants select their dedicated artwork",()=>{
 const root="modules/the-system/assets/race-portraits/";
 const cases={"Hill Dwarf":"hill-dwarf","Dwarf (Hill)":"hill-dwarf","Dwarf (Hill Dwarf)":"hill-dwarf","Mountain Dwarf":"mountain-dwarf","Dwarf (Mountain)":"mountain-dwarf","Duergar":"duergar","Gray Dwarf":"duergar","Dwarf (Duergar)":"duergar","Mark of Warding Dwarf":"mark-of-warding-dwarf","Dwarf (Mark of Warding)":"mark-of-warding-dwarf","Mark of Warding":"mark-of-warding-dwarf","Forest Gnome":"forest-gnome","Gnome (Forest)":"forest-gnome","Rock Gnome":"rock-gnome","Gnome (Rock Gnome)":"rock-gnome","Deep Gnome":"deep-gnome","Gnome (Deep)":"deep-gnome","Svirfneblin":"deep-gnome","Deep Gnome (Svirfneblin)":"deep-gnome","Mark of Scribing Gnome":"mark-of-scribing-gnome","Gnome (Mark of Scribing)":"mark-of-scribing-gnome","Mark of Scribing":"mark-of-scribing-gnome","Lightfoot Halfling":"lightfoot-halfling","Halfling (Lightfoot)":"lightfoot-halfling","Stout Halfling":"stout-halfling","Halfling (Stout Halfling)":"stout-halfling"};
 for(const [name,file] of Object.entries(cases))assert.equal(sidePortrait(name),root+file+".webp",name);
});
test("new portrait mappings preserve native and immigrant rules and compendium identities",()=>{
 const input=[{name:"Hill Dwarf",uuid:"hill",score:10},{name:"Mountain Dwarf",uuid:"mountain",score:10},{name:"Duergar",uuid:"duergar",score:10},{name:"Mark of Warding Dwarf",uuid:"warding",score:10},{name:"Forest Gnome",uuid:"forest",score:10},{name:"Rock Gnome",uuid:"rock",score:10},{name:"Mark of Scribing Gnome",uuid:"scribe",score:10},{name:"Lightfoot Halfling",uuid:"lightfoot",score:10},{name:"Stout Halfling",uuid:"stout",score:10}];
 const c=applySidePortraits(raceOptions(input));assert.deepEqual(c.native.flatMap(g=>g.variants.map(v=>v.uuid)).sort(),["hill","mountain","forest","rock","lightfoot","stout"].sort());assert.deepEqual(c.extra.flatMap(g=>g.variants.map(v=>v.uuid)).sort(),["duergar","warding","scribe"].sort());
 for(const v of [...c.native,...c.extra].flatMap(g=>g.variants))assert.equal(v.img,sidePortrait(v.name));
});


test("remaining halfling portraits resolve exact and imported variant names",()=>{
 const cases={"Ghostwise Halfling":"ghostwise-halfling","Halfling (Ghostwise)":"ghostwise-halfling","Halfling (Ghostwise Halfling)":"ghostwise-halfling","Ghostwise Halfling (SCAG)":"ghostwise-halfling","Mark of Healing Halfling":"mark-of-healing-halfling","Halfling (Mark of Healing)":"mark-of-healing-halfling","Mark of Healing":"mark-of-healing-halfling","Mark of Hospitality Halfling":"mark-of-hospitality-halfling","Halfling (Mark of Hospitality)":"mark-of-hospitality-halfling","Mark of Hospitality":"mark-of-hospitality-halfling"};
 for(const [name,file] of Object.entries(cases))assert.equal(sidePortrait(name),"modules/the-system/assets/race-portraits/"+file+".webp",name);
 const c=applySidePortraits(raceOptions([{name:"Ghostwise Halfling",uuid:"ghostwise",score:10},{name:"Mark of Healing Halfling",uuid:"healing",score:10},{name:"Mark of Hospitality Halfling",uuid:"hospitality",score:10}]));
 assert.deepEqual(c.native.flatMap(g=>g.variants.map(v=>v.uuid)),["ghostwise"]);
 assert.deepEqual(c.extra.flatMap(g=>g.variants.map(v=>v.uuid)).sort(),["healing","hospitality"]);
 for(const v of [...c.native,...c.extra].flatMap(g=>g.variants))assert.equal(v.img,sidePortrait(v.name));
});
