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
