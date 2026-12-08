import {sourceRecord} from "./profession-pack-compat.mjs";
const ID="the-system";
const swordTypes=["Greatsword","Longsword","Rapier","Scimitar","Shortsword"];
const weaponTypes=["Battleaxe","Greataxe","Greatsword","Handaxe","Longsword","Shortsword"];
const scrollRarities=["common","common","uncommon","uncommon","rare","rare","veryRare","veryRare","veryRare","legendary"];
export const scrollRarity=level=>scrollRarities[level];
export function scrollLevel(name){
 const n=String(name??"").trim().replace(/\s*\((?:2014|PHB|SRD)\)$/i,"");
 if(/^spell scroll\s*\(?cantrip\)?$/i.test(n))return 0;
 const match=n.match(/^spell scroll\s*\(?\s*(?:level\s*)?([0-9])(?:st|nd|rd|th)?(?:\s+level)?\s*\)?$/i);
 return match?Number(match[1]):null;
}
export function variantNames(name){
 const n=String(name??"").trim(),bonus=n.match(/^weapon,?\s*\+([123])$/i);
 if(bonus)return weaponTypes.map(w=>w+" +"+bonus[1]);
 if(/^flame tongue$/i.test(n))return swordTypes.map(w=>"Flame Tongue "+w);
 if(/^holy avenger$/i.test(n))return swordTypes.map(w=>"Holy Avenger "+w);
 if(/^defender$/i.test(n))return swordTypes.map(w=>"Defender "+w);
 if(/^vorpal sword$/i.test(n))return ["Greatsword","Longsword","Scimitar"].map(w=>"Vorpal "+w);
 return null;
}
export function shuffled(values,rng=Math.random){const a=[...values];for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
export function needsLootVariant(item){
 return item?.type==="consumable"&&scrollLevel(item.name)!==null||item?.type==="weapon"&&!!variantNames(item.name);
}
// Request only a level field, not nested source fields which can be malformed in imported packs.
// Validate the real document, so the selected spell always has the requested level and 2014 rules.
const spellIndexes=new Map();
export async function spellCandidates(packs,level=null){
 const candidates=[];
 for(const pack of packs){
  if(pack.documentName!=="Item"||pack.collection.startsWith("world.ts-")||/(?:^|[.-])(?:spells|equipment|items)24(?:$|[.-])/i.test(pack.collection))continue;
  try{
   let index=spellIndexes.get(pack.collection);
   if(!index){index=await pack.getIndex({fields:["system.level"]});spellIndexes.set(pack.collection,index);}
   for(const row of index??[]){if(row.type==="spell"&&(level===null||row.system?.level===undefined||Number(row.system.level)===level))candidates.push({pack,row});}
  }catch(e){console.debug(ID,"Skipped unreadable spell compendium",pack.collection,e.message);}
 }
 return candidates;
}
export async function resolveNativeLoot(name,type,{packs,lookup,createScroll,normalize,rng=Math.random}){
 const level=type==="consumable"?scrollLevel(name):null;
 if(level!==null){
  const candidates=await spellCandidates(packs,level),seen=new Set();
  // Deduplicate actual spell names so overlapping sourcebooks don't bias the roll.
  for(const {pack,row} of shuffled(candidates,rng)){
   try{
    const spell=await pack.getDocument(row._id??row.id);
    if(!spell||spell.type!=="spell"||Number(spell.system.level)!==level||sourceRecord(spell.toObject().system.source).rules!=="2014")continue;
    const key=String(spell.name).trim().toLowerCase();if(seen.has(key))continue;seen.add(key);
    const scroll=await createScroll(spell);if(!scroll)continue;
    const data=normalize(scroll.toObject?.()??scroll);
    if(data.type!=="consumable"||!Object.values(data.system.activities??{}).some(a=>a.type==="cast"&&a.spell?.uuid||a.type!=="utility"&&a.consumption?.targets?.some(t=>t.type==="itemUses")))continue;
    return prepareSpellScrollData(data,spell);
   }catch(e){console.debug(ID,"Skipped unusable scroll spell",row.name,e.message);}
  }
  throw Error("No usable installed 2014 spell at level "+level);
 }
 const variants=type==="weapon"?variantNames(name):null;
 if(variants){
  for(const variant of shuffled(variants,rng)){try{const item=await lookup(variant,type);if(!needsLootVariant(item))return normalize(item.toObject());}catch{}}
  throw Error("No concrete 2014 variant available for "+name);
 }
 const item=await lookup(name,type);if(needsLootVariant(item))throw Error("Unresolved loot template: "+name);return normalize(item.toObject());
}

// Preserve the real native Cast activity, while making the spell description
// available to custom inventory tooltips without an unresolved @Embed.
export function prepareSpellScrollData(data,spell){
 const level=Number(spell.system.level);
 data.name="Spell Scroll: "+spell.name;data.system.rarity=scrollRarity(level);
 data.system.source={...sourceRecord(data.system.source),rules:"2014"};
 data.system.type={...data.system.type,value:"scroll"};
 data.system.description={...data.system.description,value:spell.system.description?.value??""};
 data.system.uses={...data.system.uses,max:"1",spent:0,autoDestroy:true};
 for(const activity of Object.values(data.system.activities??{}))if(activity.type==="cast"&&activity.spell?.uuid){activity.spell.spellbook=false;activity.consumption??={};activity.consumption.targets=[{type:"itemUses",value:"1"}];}
 data.flags??={};data.flags[ID]??={};data.flags[ID].lootSpell={name:spell.name,level,description:spell.system.description?.value??"",uuid:spell.uuid,revision:2};
 return data;
}
