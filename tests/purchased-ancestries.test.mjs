import test from "node:test";
import assert from "node:assert/strict";
import {raceOptions,loadPurchasedAncestries} from "../scripts/ancestries.mjs";
const groups={Cavis:["Capya Cavis","Starborn Cavis","Tundrafoot Cavis"],Groakii:["Groak'Ar Groakii","Groak'Ma Groakii"],Lottle:["Brackilottle","Hapigo Lottle"],Raccling:["Embertail Raccling","Lotorite Raccling","Tanookins Raccling"]};
const names=Object.values(groups).flat();
const packId="io-wsd-fishing.io-wsd-fishing-character-options";
test("all ten fishing races are grouped as four extraplanar ancestries",()=>{
 const records=names.map((name,i)=>({name,uuid:"race"+i,img:"modules/io-wsd-fishing/assets/art/art-folk.webp",score:30,extraplanar:true}));
 records.push({name:"Human",uuid:"human",score:10});
 const result=raceOptions(records);
 assert.deepEqual(result.extra.map(g=>g.name),Object.keys(groups));
 for(const g of result.extra){assert.deepEqual(g.variants.map(v=>v.name),groups[g.name]);assert.equal(g.img,"modules/io-wsd-fishing/assets/art/art-folk.webp");}
 assert.equal(result.native[0].variants[0].name,"Human");
});
test("optional source loads race documents only and preserves UUID and portrait",async()=>{
 const docs=names.map((name,i)=>({id:String(i),uuid:"Compendium."+packId+".Item."+i,name,img:"modules/io-wsd-fishing/assets/art/art-folk.webp",toObject:()=>({name,system:{source:{rules:"2014"}}})}));
 docs.push({id:"future",name:"Future race",toObject:()=>({name:"Future race",system:{source:{rules:"2024"}}})});
 const calls=[];
 const pack={collection:packId,getIndex:async()=>[...docs.map(d=>({_id:d.id,type:"race"})),{_id:"feat",type:"feat"}],getDocument:async id=>{calls.push(id);return docs.find(d=>d.id===id);}};
 globalThis.game={modules:new Map([["io-wsd-fishing",{active:true}]]),packs:new Map([[packId,pack]])};
 try{const records=await loadPurchasedAncestries();assert.equal(records.length,10);assert.equal(calls.includes("feat"),false);assert.equal(records[0].uuid,docs[0].uuid);game.modules.get("io-wsd-fishing").active=false;assert.deepEqual(await loadPurchasedAncestries(),[]);}finally{delete globalThis.game;}
});
