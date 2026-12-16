import {searchQuality} from "./party-investigation.mjs";
import {creatureKey} from "./harvest-bestiary.mjs";
import {lootBand,lootOdds,lootProfile,lootTier,nativeMagic,rollLootPlan,themedRecipeDrops,LOOT_TIERS} from "./corpse-loot-tables.mjs";
const clone=x=>JSON.parse(JSON.stringify(x));
export const LOOT_KINDS=["currency","native","crafted","rune","material","recipe"];
export const NATIVE_TYPES=["weapon","equipment","consumable","loot","container","tool"];
export const CURRENCIES=["cp","sp","ep","gp","pp"];
const unique=a=>[...new Set(a)];
const group=(name,kind,chance,minimum,maximum,cap,entries)=>({name,kind,chance,minimum,maximum,cap,entries});
const ids=values=>values.map(id=>({id}));
export function automaticLootTable(info,{materials={},recipes={},runes={}}={}){
 const p=lootProfile(info),band=lootBand(info.cr),cr=Math.max(0,Number(info.cr)||0),{dc,odds}=lootOdds(info,10+band*2),cap=LOOT_TIERS[band],maxRank=[4,14,24,34,44,50][band];
 const multiplier=band===0?(cr>=1?2:1):band===1?1+Math.floor(cr/2):1+Math.floor(cr/4);
 const [lo,hi]=[[20,60],[2,10],[15,45],[40,100],[100,250],[150,350]][band];
 const craft=Object.entries(recipes).filter(([id,r])=>!id.startsWith("create-rune-")&&!r.output?.material&&NATIVE_TYPES.includes(r.output?.type)&&r.rank<=maxRank&&lootTier(r.output?.system?.rarity)<=band).map(([id])=>id);
 const native=rows=>[...new Map(rows.map(r=>[r.type+":"+r.name,{name:r.name,type:r.type}])).values()];
 return {dc,groups:[
  group("Currency","currency",odds.coins,lo*multiplier,hi*multiplier,cap,[{id:band===0?"sp":"gp"}]),
  group("Mundane items","native",odds.mundane,1,1,"common",native(p.items)),
  group("Crafted equipment & goods","crafted",odds.crafted,1,1,cap,ids(unique([...craft.filter(id=>p.recipes.includes(id)),...craft]))),
  group("Runes","rune",odds.runes,1,1,cap,ids(Object.entries(runes).filter(([,r])=>lootTier(r.tier)<=band&&(!r.ancient||band>=4)).map(([id])=>id))),
  group("Materials","material",odds.materials,1,band>=2?3:2,cap,ids(p.mats.filter(id=>materials[id]&&lootTier(materials[id].rarity)<=band))),
  group("Recipe books","recipe",odds.recipe,1,1,cap,ids(themedRecipeDrops(info,recipes))),
  group("Magic items","native",odds.magic,1,1,cap,native(nativeMagic.slice(0,band+1).flat()))
 ]};
}
export function resolveLootBestiary(info,c,stored={},runes={}){
 const saved=stored.lootOverrides?.[creatureKey(info)];
 return saved?{kind:"GM override",table:clone(saved)}:{kind:"Automatic fallback",table:automaticLootTable(info,{...c,runes})};
}
const integer=(v,min,max,label)=>{const n=Number(v);if(v===""||!Number.isInteger(n)||n<min||n>max)throw Error(label+" must be "+min+"–"+max+".");return n;};
export function validateLootTable(input,c,runes={}){
 if(!input||!Array.isArray(input.groups)||input.groups.length>100)throw Error("A loot table can contain up to 100 drop pools.");
 const dc=integer(input.dc,1,40,"Investigation DC");
 return {dc,groups:input.groups.map((g,i)=>{
  const label=String(g.name??"").trim().slice(0,100)||"Drop pool "+(i+1),kind=g.kind;
  if(!LOOT_KINDS.includes(kind)||!LOOT_TIERS.includes(g.cap))throw Error(label+": invalid loot type or rarity cap.");
  const chance=integer(g.chance,0,100,label+" chance"),limit=kind==="currency"?10000000:100;
  const minimum=integer(g.minimum,1,limit,label+" minimum"),maximum=integer(g.maximum,minimum,limit,label+" maximum");
  if(!Array.isArray(g.entries)||g.entries.length>500)throw Error(label+": invalid item pool.");
  const entries=g.entries.map(e=>{
   if(kind==="native"){
    const name=String(e.name??"").trim().slice(0,160);if(!name||!NATIVE_TYPES.includes(e.type))throw Error(label+": enter an item name and type.");
    return {name,type:e.type};
   }
   const id=String(e.id??"").trim();
   const source=kind==="currency"?Object.fromEntries(CURRENCIES.map(k=>[k,true])):kind==="rune"?runes:kind==="material"?c.materials:c.recipes;
   if(!Object.hasOwn(source??{},id))throw Error(label+": unknown "+kind+" "+id);
   if(kind==="crafted"&&(source[id].output?.material||!source[id].output?.type))throw Error(label+": choose a crafted item recipe.");
   return {id};
  });
  const distinct=[...new Map(entries.map(e=>[e.id??e.type+":"+e.name.toLowerCase(),e])).values()];
  return {name:label,kind,chance,minimum,maximum,cap:g.cap,entries:distinct};
 })};
}
const shuffle=(a,rng)=>{const out=[...a];for(let i=out.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[out[i],out[j]]=[out[j],out[i]];}return out;};
export function rollBestiaryLoot(info,total,c,stored={},rng=Math.random){
 const override=stored.lootOverrides?.[creatureKey(info)];
 if(!override)return rollLootPlan(info,total,c,rng);
 const dc=override.dc,factor=searchQuality(total,dc).factor,rows=[];
 for(const g of override.groups){
  if(!g.entries.length||rng()*100>=Math.min(100,g.chance*factor))continue;
  const quantity=g.minimum+Math.floor(rng()*(g.maximum-g.minimum+1)),cap=lootTier(g.cap),entries=shuffle(g.entries,rng);
  if(g.kind==="currency")rows.push({kind:"currency",currency:entries[0].id,quantity});
  else if(g.kind==="native")rows.push({kind:"native",candidates:entries,cap,quantity});
  else if(g.kind==="crafted")rows.push({kind:"crafted",candidates:entries.map(e=>e.id),cap,quantity});
  else rows.push({kind:g.kind,id:entries[0].id,cap,quantity});
 }
 return {dc,band:lootBand(info.cr),rows};
}
