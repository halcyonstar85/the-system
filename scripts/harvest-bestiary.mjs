import {lootIdentity} from "./loot-identity.mjs";
import {readCreature,sourceMaterial} from "./material-origins.mjs";
import {MATERIAL_TIERS,rarityForMaterialLevel} from "./harvesting-foundation.mjs";
import {edibleProfile} from "./edible-materials.mjs";
import {compileProperties} from "./inherent-properties.mjs";
import {materialFamilies} from "./material-families.mjs";
export const BESTIARY_SETTING="harvestingBestiary";
const slug=s=>String(s??"").normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
export const creatureKey=info=>[slug(info.type)||"unknown",slug(info.name)||"unnamed",String(info.cr??"unknown").replace(".","_")].join("~");
const row=(rarity,minimum,quantity,chance,extra={})=>({rarity,minimum,quantity,chance,...extra});
const one=(rarity,chance,extra={})=>row(rarity,1,1,chance,{unique:true,...extra});
const ordinary=(quantity,chance=85)=>row("common",1,quantity,chance);
const profiles=[
 [/\b(?:giant |phase |swarm of )?spiders?\b/i,{chitin:row("common",1,3,85),silk:row("uncommon",1,3,65),tooth:ordinary(2,75),venom:one("uncommon",40),silkgland:one("rare",10),meat:ordinary(2,80)}],
 [/\bbasilisk\b/i,{meat:row("common",1,4,90),scale:row("uncommon",1,3,65),tooth:row("uncommon",1,2,60),gullet:one("rare",30),eye:row("epic",1,2,10,{unique:true,name:"Basilisk Eye"})}],
 [/\b(?:wolf|worg|winter wolf|dire wolf|jackal|hyena)\b/i,{meat:ordinary(3,90),hide:ordinary(2),fur:ordinary(2),bone:ordinary(2),tooth:ordinary(2,75),claw:ordinary(2,65),liver:one("common",45)}],
 [/\b(?:bear|owlbear|polar bear)\b/i,{meat:ordinary(4,90),hide:ordinary(3),fur:ordinary(2),bone:ordinary(3),claw:ordinary(3),tooth:ordinary(2,65),liver:one("common",45)}],
 [/\b(?:auroch|aurochs|bull|cow|goat|ram|elk|deer|stag|bison|ox|minotaur)\b/i,{meat:ordinary(4,90),hide:ordinary(3),bone:ordinary(2),horn:ordinary(2,75),liver:one("common",45)}],
 [/\b(?:boar|elephant|mammoth|warthog)\b/i,{meat:ordinary(4,90),hide:ordinary(3),bone:ordinary(3),tusk:ordinary(2,75),liver:one("common",45)}],
 [/\b(?:panther|lion|tiger|cat|saber-toothed tiger|leopard)\b/i,{meat:ordinary(3,90),hide:ordinary(2),fur:ordinary(2),bone:ordinary(2),claw:ordinary(3,80),tooth:ordinary(2,75)}],
 [/\b(?:eagle|hawk|raven|owl|roc|vulture|griffon|hippogriff)\b/i,{meat:ordinary(3,90),feather:ordinary(4,85),bone:ordinary(2),claw:ordinary(2,75),hide:ordinary(1,70)}],
 [/\b(?:snake|serpent|constrictor|viper|cobra|naga)\b/i,{meat:ordinary(2,85),scale:ordinary(3,80),tooth:ordinary(2,70),venom:one("uncommon",40),gland:one("rare",15)}],
 [/\b(?:crab|lobster|scorpion|centipede|beetle|ankheg|insect)\b/i,{meat:ordinary(2,85),chitin:ordinary(3,80),claw:ordinary(2,70)}],
 [/\b(?:crocodile|alligator|lizard|dinosaur|raptor|tyrannosaurus|allosaurus)\b/i,{meat:ordinary(4,90),scale:ordinary(3,80),hide:ordinary(2),bone:ordinary(3),tooth:ordinary(2,75),claw:ordinary(2,75)}],
 [/\b(?:shark|quipper|fish|eel|salmon|trout|piranha)\b/i,{meat:ordinary(2,90),scale:ordinary(2,70),bone:ordinary(1,65)}],
 [/\btroll\b/i,{meat:row("uncommon",1,4,85),hide:row("uncommon",1,3,75),bone:ordinary(3),blood:row("rare",1,3,60),heart:one("rare",25),liver:one("uncommon",45)}],
 [/\bhydra\b/i,{meat:row("uncommon",2,6,90),scale:row("rare",1,4,65),tooth:row("uncommon",1,5,80),blood:row("rare",1,3,50),heart:one("epic",15)}],
 [/\b(?:wyvern|drake)\b/i,{meat:row("uncommon",1,4,90),scale:row("rare",1,4,65),tooth:row("uncommon",1,3,75),claw:row("uncommon",1,2,75),venom:one("rare",45),gland:one("epic",15)}],
 [/\b(?:gorgon|rust monster)\b/i,{hide:row("uncommon",1,3,70),horn:row("rare",1,2,50),gland:one("rare",30)}],
 [/\b(?:displacer beast|blink dog)\b/i,{meat:row("uncommon",1,3,85),hide:row("rare",1,2,65),tooth:row("uncommon",1,2,70),gland:one("rare",30)}],
 [/\b(?:beholder|spectator|gazer)\b/i,{eye:row("rare",1,4,55),psychic:row("rare",1,2,55),centraleye:one("epic",15),hide:row("uncommon",1,2,65)}],
 [/\b(?:medusa|cockatrice)\b/i,{tooth:row("uncommon",1,2,65),gland:one("rare",30),eye:row("epic",1,2,10,{unique:true}),hide:ordinary(2)}],
 [/\b(?:phoenix)\b/i,{feather:row("epic",1,4,60),radiant:row("epic",1,2,45),heart:one("legendary",15)}],
 [/\b(?:tarrasque)\b/i,{meat:row("rare",4,12,95),scale:row("legendary",2,8,55),bone:row("epic",2,6,75),tooth:row("legendary",1,4,60),heart:one("mythic",10)}],
 [/\b(?:ghost|specter|wraith|banshee|shadow|poltergeist|will-o'-wisp)\b/i,{spectral:row("rare",1,3,65),essencecore:one("epic",15)}],
 [/\b(?:skeleton|demilich|flameskull)\b/i,{bone:ordinary(3,80),spectral:row("uncommon",1,2,55)}],
 [/\b(?:golem|animated armor|flying sword|helmed horror)\b/i,{scrap:ordinary(3,85),gear:row("uncommon",1,2,65),core:one("rare",25)}],
 [/\b(?:elemental|mephit|salamander|azer)\b/i,{elemental:row("rare",1,3,75),essencecore:one("epic",25)}],
 [/\b(?:ooze|gelatinous cube|black pudding|gray ooze|ochre jelly)\b/i,{gel:row("uncommon",1,4,85),essencecore:one("rare",20)}],
 [/\b(?:treant|shambling mound|awakened tree|twig blight|vine blight|needle blight)\b/i,{sap:row("uncommon",1,3,75),spore:row("uncommon",1,2,50),wood:ordinary(3,85)}]
];
const clone=v=>JSON.parse(JSON.stringify(v));
function dragonProfile(info){
 const age=info.dragonAge||"adult",rank=({wyrmling:0,young:1,adult:2,ancient:3,greatwyrm:4})[age]??2;
 const tiers=["common","uncommon","rare","epic","legendary","mythic"],tier=i=>tiers[Math.min(5,Math.max(0,i))],q=[2,4,8,12,16][rank];
 const common={meat:row(tier(rank>=2?rank-1:0),[1,3,5,8,12][rank],[2,6,10,16,24][rank],95),bone:row(tier(rank),[1,2,3,5,7][rank],[2,4,6,10,14][rank],80),tooth:row(tier(rank),1,Math.max(2,Math.floor(q/2)),70),blood:row(tier(rank),1,Math.max(2,Math.floor(q/2)),75),hide:row(tier(rank),[1,2,4,6,8][rank],q,75),scale:row(tier(rank+1),[1,2,4,6,8][rank],q,60),horn:row(tier(rank),1,2,65),claw:row(tier(rank),1,4,70),gland:one(tier(rank+1),30),heart:one(tier(rank+2),15)};
 if(rank>=1)common.elemental=row(tier(rank+1),[0,1,1,2,3][rank],[0,1,3,4,6][rank],45);
 return common;
}
export function builtinProfile(info){
 const identity=lootIdentity(info);
 if(info.type==="dragon")return {kind:"Family",profile:dragonProfile(info)};
 if(/\bdrider\b/i.test(identity))return {kind:"Individual",profile:{driderchitin:row("rare",1,6,65),silkgland:one("rare",30),dridervenom:row("rare",1,2,45),umbral:one("epic",15)}};
 // Name matches are restricted to compatible creature types, to avoid e.g. humanoid Wolf cultists.
 if(!["humanoid","celestial","fiend","fey","aberration","undead","construct","elemental","ooze","plant"].includes(info.type)){
  const match=profiles.slice(0,21).find(([re])=>re.test(identity));if(match){const profile=clone(match[1]);if(/\bowlbear\b/i.test(identity))profile.feather=ordinary(2);if(/\bscorpion\b/i.test(identity))profile.venom=one("uncommon",45);return {kind:"Individual / family",profile};}
 }
 const match=profiles.slice(21).find(([re])=>re.test(identity));
 if(match)return {kind:"Family",profile:clone(match[1])};
 if(info.type==="aberration"){const m=profiles[17];if(m[0].test(identity))return {kind:"Individual",profile:clone(m[1])};}
 return null;
}
// Upgrade ordinary anatomy to the creature's material band, preserving named
// anatomy, unique drops, and explicit GM overrides. Quantity remains bounded.
export function alignHarvestProfile(info,profile,materials={}){
 const tier=MATERIAL_TIERS.indexOf(rarityForMaterialLevel(info.cr)),out={};
 const chances=[90,85,80,78,73,68];
 const structural=new Set(["bone","tooth","horn","claw","tusk","hide","scale","chitin","fur","feather","silk","wood","scrap","gear"]);
 for(const [key,raw] of Object.entries(profile??{})){
  const r=typeof raw==="number"?{quantity:raw}:raw;if(!r)continue;
  const old=Math.max(0,MATERIAL_TIERS.indexOf(r.rarity??materials[key]?.rarity));
  if(r.unique){out[key]={...r,rarity:MATERIAL_TIERS[Math.min(old,Math.min(5,tier+1))]};continue;}
  const ordinary=structural.has(key),food=key==="meat",essence=(materials[key]?.tags??[]).includes("essence"),grade=ordinary||food||essence?tier:Math.max(Math.max(0,tier-1),Math.min(old,tier));
  const max=Math.max(1,Number(r.quantity)||1),min=Math.min(max,Math.max(1,Number(r.minimum)||1));
  out[key]={...r,rarity:MATERIAL_TIERS[grade],quantity:max,minimum:min,chance:ordinary?Math.max(chances[tier],Number(r.chance)||0):food?Math.max(80,Number(r.chance)||0):essence?Math.max([70,65,60,55,50,45][tier],Number(r.chance)||0):r.chance};
 }
 return out;
}
export function resolveBestiary(info,c,stored={},legacyProfile=null){
 const saved=stored.overrides?.[creatureKey(info)];
 if(saved)return {kind:"GM override",profile:clone(saved)};
 const builtin=builtinProfile(info);if(builtin)return {...builtin,profile:alignHarvestProfile(info,builtin.profile,c.materials)};
 const profile=edibleProfile(info,legacyProfile??c.profiles?.[info.type]??{});
 const scaled={};for(const [k,raw] of Object.entries(profile)){const r=typeof raw==="number"?{quantity:raw}:raw;if(!r||!c.materials[k])continue;scaled[k]={...r,rarity:r.rarity??c.materials[k].rarity??"common"};}
 if(!Object.keys(scaled).length)scaled.relic=one("common",55);
 return {kind:"Automatic fallback",profile:alignHarvestProfile(info,scaled,c.materials)};
}
export function bestiaryRows(info,c,profile){
 return Object.entries(profile).flatMap(([k,raw])=>{const rule=typeof raw==="number"?{quantity:raw}:raw;if(!c.materials[k]||!rule||Number(rule.quantity??0)<=0)return [];const {id,material}=sourceMaterial(k,c.materials[k],info,rule);return [{key:k,id,material,rule}];});
}
export function validateBestiaryProfile(input,c,info){
 if(!input||typeof input!=="object"||Array.isArray(input))throw Error("Expected a material profile object.");
 const out={};for(const [key,raw] of Object.entries(input)){
  if(!Object.hasOwn(c.materials,key))throw Error("Unknown material: "+key);
  const r=typeof raw==="number"?{quantity:raw}:raw;if(!r||typeof r!=="object"||Array.isArray(r))throw Error("Invalid material: "+key);
  const integer=(v,min,max,label)=>{const n=Number(v);if(!Number.isInteger(n)||n<min||n>max)throw Error(key+": "+label+" must be "+min+"–"+max);return n;};
  const quantity=integer(r.quantity,1,100,"Maximum"),minimum=integer(r.minimum??1,1,quantity,"Minimum"),chance=integer(r.chance??75,0,100,"Chance"),rarity=r.rarity??c.materials[key].rarity??"common";
  if(!MATERIAL_TIERS.includes(rarity))throw Error("Invalid rarity for "+key);
  const name=String(r.name??"").trim().slice(0,120);
  const value={quantity,minimum,chance,rarity,unique:!!r.unique,...(name?{name}:{}),...(r.origin===false?{origin:false}:{})};
  if(r.properties!==undefined){if(!Array.isArray(r.properties))throw Error("Properties must be an array.");const families=materialFamilies(c.materials[key]);value.properties=compileProperties(rarity,families,r.properties).properties;}
  out[key]=value;
 }return out;
}
export async function scanBestiary(packs,actors,onProgress=()=>{}){
 const records={},failures=[];
 const add=(doc,source)=>{if(doc?.type!=="npc")return;const info=readCreature(doc);if(!info.name)return;const key=creatureKey(info),prev=records[key];records[key]={info,sources:[...new Set([...(prev?.sources??[]),source])]};};
 for(const actor of actors??[])add(actor,"World actors");
 for(const pack of packs){if(pack.documentName!=="Actor")continue;onProgress(pack.title??pack.collection);
  try{const index=await pack.getIndex({fields:["name","type","system.details.type","system.details.cr","system.traits.size"]});
   for(const item of index){if(item.type!=="npc")continue;try{const info=readCreature(item);const doc=info.type&&info.cr!==null&&item.system?.traits?.size?item:await pack.getDocument(item._id??item.id);if(doc)add(doc,pack.title??pack.collection);}catch(e){failures.push((pack.title??pack.collection)+" / "+item.name+": "+e.message);}}
  }catch(e){failures.push((pack.title??pack.collection)+": "+e.message);}
 }return {records,failures};
}
