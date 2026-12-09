import {crystalIcon,bookIcon} from "./item-icons.mjs";
import {OPTIONS} from "./io-fishing.mjs";
import {crystalTier,nativeRarity} from "./progression-rarity.mjs";
const ID="the-system", PACK="world.ts-fishing-subclasses", CRYSTALS="world.ts-fishing-ascensions";
export const FISHING_SUBCLASSES={
 fighter:{name:"Harpooner",identifier:"harpooner",description:"A martial hunter who fights with tethered piercing weapons, restrains prey and hunts colossal creatures.",features:[
 [3,"Harpoon Mastery","You can attach a 30-foot tether to a spear, javelin or trident during a short or long rest. It retains its usual properties. After a thrown attack you may retrieve it as a bonus action if it is within 30 feet and not held or embedded. You can have one tethered weapon at a time."],
 [3,"Hook, Line and Sinker","When you hit a creature within 30 feet with your tethered weapon, you may force it to make a Strength saving throw (DC 8 + proficiency bonus + Strength modifier). On failure it is tethered until the end of your next turn; it cannot willingly move farther than 30 feet from you. It may use its action to make a Strength check against the same DC to escape. You may release the line at any time; the tether ends if you are incapacitated or the line is severed. You can use this feature a number of times equal to your proficiency bonus per long rest."],
 [7,"Reel In","As a bonus action, when a creature is tethered to you, force it to make a Strength saving throw against your Harpooner DC. On failure, pull a creature no more than one size larger than you up to 15 feet toward you; against a larger creature you may instead pull yourself up to 15 feet toward it without provoking opportunity attacks from it. You may use this feature once on each of your turns."],
 [10,"Big Game Hunter","Once on each of your turns when you hit a Large or larger creature tethered to you with a weapon attack, deal an extra 1d8 damage of the weapon's type."],
 [15,"Unbreakable Line","Your tether is magical and cannot be severed by nonmagical damage. A creature has disadvantage on its ability check to escape your tether. When you roll initiative and have no uses of Hook, Line and Sinker remaining, regain one use."],
 [18,"The Bigger They Are","Once per turn, when you use Reel In against a tethered creature, you may make one weapon attack against it as part of the same bonus action if it is in range after the movement. On a failed save against Reel In, you may also knock it prone if it is Huge or smaller."]]},
 warlock:{name:"The Worldfish",identifier:"the-worldfish",description:"Your patron is an ancient aquatic entity swimming between the threads of the multiverse. Its spectral hooks and impossible currents alter space and motion.",features:[
 [1,"Eldritch Angler","You can conjure or dismiss a spectral fishing rod as an action. It functions as your warlock spellcasting focus and as fishing tackle, but does not provide bait. You can breathe underwater and gain a swimming speed equal to your walking speed while holding the rod."],
 [1,"Otherworldly Catch","Once per turn when you damage a creature within 60 feet with a warlock spell, you may mark it with a spectral hook until the start of your next turn. As a bonus action before the mark expires, force it to make a Strength saving throw against your warlock spell save DC; on failure move it up to 10 feet directly toward or away from you. You can use the forced movement a number of times equal to your proficiency bonus per long rest."],
 [1,"Worldfish Expanded Spells","The following spells are added to the warlock spell list for you, not automatically known: 1st — Create or Destroy Water, Fog Cloud; 2nd — Misty Step, Silence; 3rd — Water Breathing, Tidal Wave; 4th — Control Water, Evard's Black Tentacles; 5th — Maelstrom, Bigby's Hand."],
 [6,"Beneath the Surface","When a creature you can see hits you with an attack, you may use your reaction to halve the damage from that attack and teleport up to 15 feet to an unoccupied space you can see. Once used, this feature cannot be used again until you finish a short or long rest."],
 [10,"Pressure of the Abyss","You gain resistance to cold damage, can breathe underwater without your rod, and have advantage on ability checks and saving throws made to resist forced movement."],
 [14,"Cast Beyond Reality","As an action, choose one creature within 60 feet you can see. It makes a Charisma saving throw against your warlock spell save DC. On failure it vanishes into the waters between universes until the end of your next turn, then returns to its previous space or the nearest unoccupied space and takes 8d10 psychic damage. On a success it takes half damage and does not vanish. Once used, you cannot use this feature again until you finish a long rest."]]}
};
export const WORLDFISH_SPELLS={1:["Create or Destroy Water","Fog Cloud"],2:["Misty Step","Silence"],3:["Water Breathing","Tidal Wave"],4:["Control Water","Evard's Black Tentacles"],5:["Maelstrom","Bigby's Hand"]};
export function crystalData(cls){const d=FISHING_SUBCLASSES[cls];if(!d)throw Error("Unknown fishing ascension.");const tier=crystalTier("fishing",cls);return {name:d.name+" Ascension Crystal",img:crystalIcon(cls,tier,d.name),type:"consumable",system:{type:{value:"other"},quantity:1,rarity:nativeRarity(tier),description:{value:"<p>"+d.description+"</p><p>Unlocks or replaces the "+cls+" specialization. A newly acquired skill line starts at rank 0. Subclass features require "+(cls==="fighter"?3:1)+" invested class ranks.</p>"},uses:{max:"1",spent:0,autoDestroy:false}},flags:{[ID]:{rewardTier:tier,consumable:{kind:"ascension",key:"ascension:"+cls+":"+d.identifier.replaceAll("-",""),cls,name:d.name,tier}}}};}
async function getPack(collection,label){let pack=game.packs.get(collection);if(!pack){pack=await foundry.documents.collections.CompendiumCollection.createCompendium({name:collection.split(".").at(-1),label,type:"Item",package:"world",ownership:{PLAYER:"OBSERVER",ASSISTANT:"OWNER"}});}if(!pack)throw Error("Could not create "+label);return pack;}
async function upsert(pack,data,flag,key){const docs=await pack.getDocuments(),old=docs.find(i=>i.getFlag(ID,flag)===key);if(old){await Item.updateDocuments([{...data,_id:old.id}],{pack:pack.collection});return pack.getDocument(old.id);}return (await Item.createDocuments([data],{pack:pack.collection}))[0];}
let busy=false;
export async function buildFishingAscensions(){if(!game.user.isGM)throw Error("GM only.");if(busy)return;busy=true;let pack,crystals;try{const purchased=await syncPurchasedFishingCrystals({force:true});pack=await getPack(PACK,"The System — Fishing Subclasses");crystals=await getPack(CRYSTALS,"The System — Fishing Ascension Crystals");if(pack.locked)await pack.configure({locked:false});if(crystals.locked)await crystals.configure({locked:false});
 for(const [cls,d] of Object.entries(FISHING_SUBCLASSES)){const groups=new Map();for(const [level,name,description] of d.features){const key=cls+":"+name;const feature=await upsert(pack,{name,type:"feat",img:bookIcon({name,cls}),system:{type:{value:"class",subtype:""},source:{rules:"2014"},description:{value:"<p>"+description+"</p>"}},flags:{[ID]:{fishingFeature:key}}},"fishingFeature",key);if(!groups.has(level))groups.set(level,[]);groups.get(level).push({uuid:feature.uuid,optional:false});}
 const old=(await pack.getDocuments()).find(i=>i.getFlag(ID,"fishingSubclass")===cls),existing=Object.values(old?.toObject().system?.advancement??{});
 const advancement=[...groups].map(([level,items])=>({_id:existing.find(x=>x.level===level&&x.type==="ItemGrant")?._id??foundry.utils.randomID(),type:"ItemGrant",level,title:"Subclass Features",configuration:{items,optional:false},value:{}}));
 await upsert(pack,{name:d.name,type:"subclass",img:crystalIcon(cls,crystalTier("fishing",cls),d.name),system:{identifier:d.identifier,classIdentifier:cls,source:{rules:"2014"},description:{value:"<p>"+d.description+"</p>"},advancement},flags:{[ID]:{fishingSubclass:cls}}},"fishingSubclass",cls);
 const c=crystalData(cls);c.flags[ID].fishingCrystal=cls;await upsert(crystals,c,"fishingCrystal",cls);}
 ui.notifications.info("Fishing subclass and ascension compendiums created or updated. "+purchased.count+" purchased crystals.");return {missing:purchased.missing??[]};
 }finally{if(pack)await pack.configure({locked:true});if(crystals)await crystals.configure({locked:true});busy=false;}}
export async function fishingSubclassDoc(cls,name){const external=(await purchasedSubclasses()).find(x=>x.cls===cls&&norm(x.doc.name)===norm(name));if(external){const doc=external.doc;if(doc.system.classIdentifier===cls)return doc;const data=doc.toObject();data.system.classIdentifier=cls;return new CONFIG.Item.documentClass(data,{pack:doc.pack});}const d=FISHING_SUBCLASSES[cls];if(!d||String(name).toLowerCase().replace(/[^a-z0-9]/g,"")!==d.name.toLowerCase().replace(/[^a-z0-9]/g,""))return null;const pack=game.packs.get(PACK);if(!pack)throw Error("Ask the GM to build the fishing subclass compendiums in Professions.");const row=(await pack.getIndex({fields:["type","system.identifier"]})).find(i=>i.type==="subclass"&&i.system.identifier===d.identifier);if(!row)throw Error("Fishing subclass missing. Rebuild the fishing compendiums.");return pack.getDocument(row._id);}

const norm=s=>String(s??"").toLowerCase().replace(/[^a-z0-9]/g,"");
async function purchasedSubclasses(){
 if(!game.modules.get("io-wsd-fishing")?.active)return [];
 const pack=game.packs.get(OPTIONS);if(!pack)return [];
 const docs=await pack.getDocuments();
 return docs.filter(doc=>doc.type==="subclass").map(doc=>{const source=doc.toObject().system??{};return {doc,cls:source.classIdentifier||(norm(doc.name)==="leviathanhunter"?"ranger":""),rules:source.source?.rules};}).filter(x=>x.cls&&x.rules!=="2024");
}
export async function ioFishingCrystals(){
 const ranks={barbarian:3,bard:3,cleric:1,druid:2,fighter:3,monk:3,paladin:3,ranger:3,rogue:3,sorcerer:1,warlock:1,wizard:2};
 return (await purchasedSubclasses()).map(({doc,cls})=>{
  const tier=crystalTier("fishing",cls),name=doc.name;
  return {name:name+" Ascension Crystal",img:crystalIcon(cls,tier,name),type:"consumable",system:{type:{value:"other"},quantity:1,rarities:[nativeRarity(tier)],description:{value:"<p>Unlocks the "+name+" specialization. A new skill line starts at rank 0. Specialization requires "+ranks[cls]+" invested ranks.</p><p>@UUID["+doc.uuid+"]</p>"},uses:{max:"1",spent:0,autoDestroy:false}},flags:{[ID]:{rewardTier:tier,consumable:{kind:"ascension",key:"ascension:"+cls+":"+norm(doc.system.identifier||name),cls,name,tier},purchasedFishingSource:doc.uuid}}};
 });
}

let syncing=null;
export async function syncPurchasedFishingCrystals({force=false}={}){
 if(!game.user.isGM)throw Error("GM only.");
 if(!game.modules.get("io-wsd-fishing")?.active)return {count:0,missing:[]};
 if(syncing)return syncing;
 syncing=(async()=>{
  const desired=await ioFishingCrystals();
  if(!desired.length)throw Error("No fishing subclasses found in the purchased character options compendium.");
  const pack=await getPack(CRYSTALS,"The System — Fishing Ascension Crystals");
  const existing=await pack.getDocuments(),byKey=new Map(existing.map(d=>[d.getFlag(ID,"consumable")?.key,d]));
  const missing=[],wasLocked=pack.locked;
  const writes=desired.filter(d=>force||!byKey.has(d.flags[ID].consumable.key));
  if(writes.length){
   try{if(wasLocked)await pack.configure({locked:false});
    for(const data of writes){
     const key=data.flags[ID].consumable.key,old=byKey.get(key);
     data.flags[ID].fishingCrystal="io:"+data.flags[ID].consumable.cls;
     try{if(old)await Item.updateDocuments([{...data,_id:old.id}],{pack:pack.collection});else await Item.createDocuments([data],{pack:pack.collection});}catch(e){console.error(ID,"Fishing crystal",data.name,e);}
    }
   }finally{if(wasLocked)await pack.configure({locked:true});}
  }
  const saved=new Set((await pack.getDocuments()).map(d=>d.getFlag(ID,"consumable")?.key));
  for(const data of desired)if(!saved.has(data.flags[ID].consumable.key))missing.push(data.name);
  const count=desired.length-missing.length;
  if(missing.length||desired.length!==12)ui.notifications.warn("Fishing crystals: "+count+"/12 available. "+(missing.length?"Missing: "+missing.join(", "):"Check the purchased module's subclass entries."));
  else if(force||writes.length)ui.notifications.info("Fishing crystals: 12/12 available in The System — Fishing Ascension Crystals.");
  return {count,missing};
 })();
 try{return await syncing;}finally{syncing=null;}
}
