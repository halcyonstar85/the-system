import test from "node:test";
import assert from "node:assert/strict";
import {existsSync,readFileSync} from "node:fs";
import {FISH_SPECIES,lookupFishIcon,fishMaterialArtwork,GENERIC_FISH_ICON} from "../scripts/fish-species-icons.mjs";
import {fishArtwork,repairFishArtwork} from "../scripts/fish-artwork.mjs";
import {materialIcon} from "../scripts/item-icons.mjs";
import {fishMaterialReward} from "../scripts/fish-preparation.mjs";
import {storageItemArtwork} from "../scripts/inventory-storage.mjs";
const prefix="modules/the-system/assets/illustrated/fish/";
const raw="systems/dnd5e/icons/svg/items/loot.svg";
const sturgeon=FISH_SPECIES.find(r=>r[1]==="Coinscale Sturgeon");
const fresh={name:sturgeon[1],type:"loot",img:raw,flags:{"the-system":{fishingCatch:{source:"Compendium.io-wsd-fishing.io-wsd-fishing-equipment.Item."+sturgeon[0]}}}};
test("all audited species resolve, exactly 174 unique local assets and 59 source assets",()=>{
 assert.equal(FISH_SPECIES.length,233);
 const local=FISH_SPECIES.filter(r=>r[2].startsWith(prefix));
 assert.equal(local.length,174);
 assert.equal(new Set(local.map(r=>r[2])).size,174);
 assert.equal(FISH_SPECIES.filter(r=>r[2].startsWith("modules/io-wsd-fishing/")).length,59);
 for(const [id,name,art] of FISH_SPECIES){
  assert.equal(lookupFishIcon(name,id),art);
  assert.equal(lookupFishIcon(name),art);
  if(art.startsWith(prefix)){
   const file=new URL("../"+art.replace("modules/the-system/",""),import.meta.url);
   assert.ok(existsSync(file),art);
   const b=readFileSync(file);assert.equal(b.subarray(0,4).toString(),"RIFF");assert.equal(b.subarray(8,12).toString(),"WEBP");
  }
 }
});
test("catch art survives preparation, legacy materials and old placeholder inventories",()=>{
 const art=prefix+"coinscale-sturgeon.webp";
 assert.equal(fishArtwork(fresh),art);
 assert.equal(fishArtwork({...fresh,img:GENERIC_FISH_ICON}),art);
 assert.equal(fishArtwork({...fresh,img:"custom.webp"}),"custom.webp");
 const reward=fishMaterialReward(fresh,{id:"io-fish-"+sturgeon[0],weight:10},true);
 assert.equal(reward.definition.img,art);
 assert.equal(materialIcon(reward.id,reward.definition),art);
 assert.equal(materialIcon("fish"),prefix+"river-trout.webp");
 const meat={name:sturgeon[1]+" Meat",type:"loot",img:GENERIC_FISH_ICON,flags:{"the-system":{material:reward.id,materialDefinition:{...reward.definition,img:GENERIC_FISH_ICON}}}};
 assert.equal(fishArtwork(meat),art);assert.equal(storageItemArtwork(meat),art);
 assert.equal(materialIcon("io-fish-"+sturgeon[0],{name:meat.name,tags:["fish","food","meat"],img:"modules/the-system/assets/illustrated/material-ore.svg"}),art);
 assert.equal(fishArtwork({name:"Love",type:"loot",img:raw}),raw);
});
test("existing unique species retain their source artwork even for generic prepared meat",()=>{
 const r=FISH_SPECIES.find(x=>x[1]==="Anvil Ironfish");
 assert.equal(fishArtwork({type:"loot",name:r[1],img:r[2],flags:{"the-system":{fishingCatch:{}}}}),r[2]);
 assert.equal(fishMaterialArtwork("io-fish-"+r[0],{name:r[1]+" Meat",tags:["fish","meat"],img:GENERIC_FISH_ICON}),r[2]);
 assert.equal(fishMaterialArtwork("io-fish-"+r[0],{name:r[1]+" Meat",tags:["fish","meat"],img:"custom.webp"}),"custom.webp");
});
test("GM repair updates image and material definition for existing actors",async()=>{
 const meat={id:"one",name:sturgeon[1]+" Meat",type:"loot",img:GENERIC_FISH_ICON,flags:{"the-system":{material:"io-fish-"+sturgeon[0],materialDefinition:{name:sturgeon[1]+" Meat",tags:["fish","meat"],img:GENERIC_FISH_ICON}}}};
 const writes=[];const actor={uuid:"Actor.test",items:[meat],updateEmbeddedDocuments:async(t,p)=>writes.push([t,p])};
 globalThis.game={user:{isGM:true,id:"gm"},users:{activeGM:{id:"gm"}},actors:[actor],scenes:[],items:[]};
 try{assert.equal(await repairFishArtwork(),1);assert.equal(writes[0][1][0].img,prefix+"coinscale-sturgeon.webp");assert.equal(writes[0][1][0]["flags.the-system.materialDefinition.img"],prefix+"coinscale-sturgeon.webp");}finally{delete globalThis.game;}
});
