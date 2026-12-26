import test from "node:test";
import assert from "node:assert/strict";
const hooks={},settings={};
globalThis.Hooks={once:(k,f)=>(hooks[k]??=[]).push(f),on:(k,f)=>hooks[k]=f};
const actor={name:"Swarm of Spiders (Legacy)",type:"npc",flags:{ddbimporter:{}},img:"beast.svg",prototypeToken:{texture:{src:"beast.svg"}}};
const row={name:"Swarm of Spiders",img:"spiders.webp",prototypeToken:{texture:{src:"top-down.webp"}}};
globalThis.game={user:{isGM:true,id:"gm"},actors:new Map([["a",actor]]),settings:{register:(_,k,v)=>settings[k]=v.default,get:(_,k)=>settings[k]},packs:new Map([
 ["dnd5e.monsters",{index:[row,{name:"Wolf",img:"wolf.webp"}]}],
 ["dnd5e.actors24",{index:[{name:"Swarm of Spiders",img:"modern.webp"},{name:"Rat",img:"rat.webp"}]}]
])};
const {useCreatureAvatar,creatureArtPatch,updateSelectedCreatureArtwork}=await import("../scripts/creature-art.mjs");
hooks.init.forEach(f=>f());
const make=()=>({actorId:"a",texture:{src:actor.img},updateSource(p){this.texture.src=p["texture.src"];}});
test("DDB placement and repeated import prefer classic SRD token",()=>{
 const token=make();
 useCreatureAvatar(token,actor);
 hooks.preCreateToken(token,{},{},"gm");
 assert.equal(token.texture.src,"top-down.webp");
 assert.equal(actor.img,"beast.svg");
});
test("embedded scene and bulk repair",async()=>{
 const token=make();
 hooks.preCreateScene({tokens:[token]}, {},{},"gm");
 assert.equal(token.texture.src,"top-down.webp");
 globalThis.canvas={scene:{updateEmbeddedDocuments:(_,updates)=>{assert.equal(updates[0]["texture.src"],"top-down.webp");return updates;}},tokens:{controlled:[{document:make(),id:"t"}]}};
 globalThis.ui={notifications:{info(){}}};
 await updateSelectedCreatureArtwork();
});
test("other names, missing art, opt out, custom art and PCs",()=>{
 const art=a=>creatureArtPatch({...actor,...a})?.["texture.src"];
 assert.equal(art({name:"Wolf"}),"wolf.webp");
 assert.equal(art({name:"Rat"}),"rat.webp");
 assert.equal(art({name:"Dire Wolf"}),"beast.svg");
 assert.equal(art({type:"character"}),undefined);
 assert.equal(art({flags:{},prototypeToken:null,img:"icons/svg/mystery-man.svg",name:"Wolf"}),"wolf.webp");
 assert.equal(creatureArtPatch(actor,{texture:{src:"custom.webp"}}),null);
 settings.preferSrdMonsterArt=false;
 assert.equal(art({}),"beast.svg");
});
