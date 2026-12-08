import {subclassKey} from "./progression-source-model.mjs";
// The System: reviewed 2014-era catalogue. Mechanical documents are resolved locally.
import {fishingSubclassDoc} from "./fishing-ascensions.mjs";
export const ID="the-system";
export const CLASSES={
 barbarian:["Berserker","Totem Warrior"],bard:["Lore","Valor"],cleric:["Knowledge","Life","Light","Nature","Tempest","Trickery","War"],druid:["Land","Moon"],fighter:["Champion","Battle Master","Eldritch Knight"],monk:["Open Hand","Shadow","Four Elements"],paladin:["Devotion","Ancients","Vengeance"],ranger:["Hunter","Beast Master"],rogue:["Thief","Assassin","Arcane Trickster"],sorcerer:["Draconic Bloodline","Wild Magic"],warlock:["Archfey","Fiend","Great Old One"],wizard:["Abjuration","Conjuration","Divination","Enchantment","Evocation","Illusion","Necromancy","Transmutation"],artificer:["Alchemist","Armorer","Artillerist","Battle Smith"]
};
export const EXTENDED={barbarian:["Ancestral Guardian","Storm Herald","Zealot","Beast","Wild Magic","Battlerager","Giant"],bard:["Glamour","Swords","Whispers","Creation","Eloquence","Spirits"],cleric:["Death","Arcana","Forge","Grave","Order","Peace","Twilight"],druid:["Dreams","Shepherd","Spores","Stars","Wildfire"],fighter:["Banneret","Purple Dragon Knight","Arcane Archer","Cavalier","Samurai","Echo Knight","Psi Warrior","Rune Knight"],monk:["Long Death","Sun Soul","Drunken Master","Kensei","Mercy","Astral Self","Ascendant Dragon"],paladin:["Crown","Conquest","Redemption","Glory","Watchers","Oathbreaker"],ranger:["Gloom Stalker","Horizon Walker","Monster Slayer","Fey Wanderer","Swarmkeeper","Drakewarden"],rogue:["Inquisitive","Mastermind","Scout","Swashbuckler","Phantom","Soulknife"],sorcerer:["Divine Soul","Shadow Magic","Storm Sorcery","Aberrant Mind","Clockwork Soul","Lunar Sorcery"],warlock:["Undying","Celestial","Hexblade","Fathomless","Genie","Undead"],wizard:["Bladesinging","Bladesinger","War Magic","Chronurgy Magic","Graviturgy Magic","Order of Scribes"],artificer:[]};
export const ASC_RANK={barbarian:3,bard:3,cleric:1,druid:2,fighter:3,monk:3,paladin:3,ranger:3,rogue:3,sorcerer:1,warlock:1,wizard:2,artificer:3};
export const EARLY=["cleric","sorcerer","warlock"];
// Rank is AP actually invested in this class, never total character level.
export function ascensionReady(key,rank){return Object.hasOwn(ASC_RANK,key)&&Number(rank)>=ASC_RANK[key];}
export const PHB_FEATS="Alert|Athlete|Actor|Charger|Crossbow Expert|Defensive Duelist|Dual Wielder|Dungeon Delver|Durable|Elemental Adept|Grappler|Great Weapon Master|Healer|Heavily Armored|Heavy Armor Master|Inspiring Leader|Keen Mind|Lightly Armored|Linguist|Mage Slayer|Magic Initiate|Martial Adept|Medium Armor Master|Mobile|Moderately Armored|Mounted Combatant|Observant|Polearm Master|Resilient|Ritual Caster|Savage Attacker|Sentinel|Sharpshooter|Shield Master|Skilled|Skulker|Spell Sniper|Tavern Brawler|Tough|War Caster|Weapon Master".split("|");
export const norm=s=>String(s??"").toLowerCase().replace(/[^a-z0-9]/g,"");
export const title=s=>s.charAt(0).toUpperCase()+s.slice(1);
export function specialization(name){return String(name).replace(/\s*\((?:PHB|SRD|2014|XGtE|TCoE|SCAG|MPMM|DMG|Legacy)\)\s*$/i,"").replace(/^(the |path of the |path of |college of |circle of the |circle of |way of the |way of |oath of the |oath of |oath of |school of |school of the |the school of )/i,"").replace(/ (domain|patron|origin)$/i,"").trim();}
export function standard(key,name){const n=norm(specialization(name));return (CLASSES[key]??[]).some(v=>norm(v)===n);}
export function permitted(doc){const rules=String(doc.system?.source?.rules??"");return rules==="2014"||(!rules&&(game.settings.get(ID,"untagged")||/^dnd5e\.(classes|subclasses|classfeatures|feats|races|spells)$/.test(doc.pack??"")));}
// Tower Saga campaign restrictions: ordinary advancement must not grant
// these rewards. Source documents are retained for GM loot and Skill Books.
function rewardName(doc){return norm(String(doc?.name??"").replace(/\s*\((?:PHB|SRD|2014|2024|SCC|Strixhaven|XGtE|TCoE|SCAG|MPMM|DMG|Legacy)\)\s*$/i,"").trim());}
export function isLuckyFeat(doc){
 if(doc?.type!=="feat"||rewardName(doc)!=="lucky")return false;
 const category=doc.system?.type?.value;
 return !category||category==="feat";
}
export function normalProgressionOption(doc){
 if(!doc)return false;
 if(doc.type==="spell"&&["silverybarbs","counterspell"].includes(rewardName(doc)))return false;
 return !isLuckyFeat(doc);
}

const caches=new Map();
export async function content(force=false,{classesOnly=false}={}){
 const mode=classesOnly?"classes":"all";
 if(caches.has(mode)&&!force)return caches.get(mode);
 if(classesOnly&&caches.has("all")&&!force)return caches.get("all");
 const out={class:[],subclass:[],feat:[],spell:[]},seen=new Set();
 const packs=[...game.packs].filter(p=>p.documentName==="Item"&&!p.collection.startsWith("world.ts-")&&!p.collection.startsWith("the-system."));
 // Prefer imported complete class records, then SRD fallback.
 packs.sort((a,b)=>Number(a.collection.startsWith("dnd5e."))-Number(b.collection.startsWith("dnd5e.")));
 for(const p of packs){try{
 const index=await p.getIndex({fields:["type","system.source","system.classIdentifier","system.identifier"]});
 const rows=index.filter(i=>i.type==="class"||i.type==="subclass"||!classesOnly&&i.type==="feat"&&(PHB_FEATS.some(n=>norm(n)===norm(i.name))||BOOKS.some(b=>[norm(b.name),norm("Fighting Style: "+b.name),norm("Metamagic: "+b.name)].includes(norm(specialization(i.name))))||i.type==="feat"&&rewardName(i)==="lucky"));
 for(const row of rows){
 const d=await p.getDocument(row._id);if(!d||!permitted(d))continue;
 // Do not let a racial Lucky trait shadow the actual Lucky feat in the book catalogue.
 if(d.type==="feat"&&rewardName(d)==="lucky"&&!isLuckyFeat(d))continue;
 const key=d.type+":"+norm(d.system.classIdentifier)+":"+norm(d.name);
 if(seen.has(key))continue;seen.add(key);out[d.type].push(d);
 }
 }catch(e){console.warn(ID,"Unable to read",p.collection,e);}}
 caches.set(mode,out);if(!classesOnly)caches.set("classes",out);return out;
}
export function classKey(doc){const n=norm(doc.system?.identifier||doc.name);if(Object.hasOwn(CLASSES,n))return n;return norm(specialization(doc.name));}

const descriptions={
 artificer:"An inventive magical engineer who channels spells through tools, infuses equipment, and creates extraordinary devices. Intelligence guides your craft.",
 barbarian:"A fierce warrior who draws on primal fury to withstand punishment and unleash devastating melee attacks. Strength and Constitution are your greatest assets.",
 bard:"A versatile performer and spellcaster who inspires allies, manipulates enemies, and masters a wide range of skills. Charisma fuels your magic.",
 cleric:"A divine spellcaster called by a higher power. You wield restorative magic, protective blessings, and holy or destructive forces shaped by your domain.",
 druid:"A guardian of the natural world who commands elemental magic, restores life, and transforms into beasts. Wisdom connects you to nature.",
 fighter:"A trained martial combatant who excels with weapons and armor, adapts to different fighting styles, and overwhelms enemies through skill and endurance.",
 monk:"A disciplined martial artist who channels Ki through precise strikes, agility, and extraordinary physical control. Dexterity and Wisdom guide your techniques.",
 paladin:"A devoted warrior whose convictions empower divine magic, protective auras, healing, and devastating smites. Strength and Charisma support your oath.",
 ranger:"A skilled hunter and explorer who combines martial expertise, tracking, survival, and nature magic to overcome threats in unfamiliar terrain.",
 rogue:"A resourceful specialist who exploits openings with precise attacks, stealth, cunning, and exceptional skill. Dexterity supports your evasive fighting style.",
 sorcerer:"A spellcaster whose attunement to the Tower awakens raw magic within them. You channel that power instinctively through force of will, shaping spells with Charisma and, as your mastery grows, bending them through Metamagic.",
 warlock:"A wielder of otherworldly magic granted through a pact with a powerful entity. Pact Magic and later Eldritch Invocations shape your unique powers.",
 wizard:"A scholar of arcane magic who learns spells through study and records them in a spellbook. Intelligence enables a broad and adaptable repertoire."
};
let creatorIndex=null;
export async function initialClassCatalog(){
 if(creatorIndex)return creatorIndex;
 const packs=[...game.packs].filter(p=>p.documentName==="Item"&&(/(?:^|[.-])ddb-classes$/.test(p.collection)||p.collection==="dnd5e.classes"));
 const groups=await Promise.allSettled(packs.map(async p=>({pack:p.collection,index:await p.getIndex({fields:["type","system.source","system.identifier"]})})));
 const chosen=new Map();
 for(const g of groups){
 if(g.status!=="fulfilled"){console.warn(ID,g.reason);continue;}
 const {pack,index}=g.value;
 for(const d of index){
 if(d.type!=="class")continue;const k=classKey(d),rules=String(d.system?.source?.rules??"");
 if(!Object.hasOwn(CLASSES,k)||rules==="2024"||/\b2024\b/.test(d.name))continue;
 if(!(rules==="2014"||(!rules&&(pack==="dnd5e.classes"||game.settings.get(ID,"untagged")))))continue;
 const score=(rules==="2014"?10:0)+(pack==="dnd5e.classes"?0:2)+(/\bPHB\b|player.s handbook/i.test(d.name+" "+JSON.stringify(d.system.source??{}))?3:0);
 if(!chosen.has(k)||chosen.get(k).score<score)chosen.set(k,{name:title(k),img:d.img,uuid:d.uuid??"Compendium."+pack+".Item."+d._id,key:k,description:descriptions[k],score});
 }
 }
 creatorIndex=[...chosen.values()].sort((a,b)=>a.name.localeCompare(b.name));return creatorIndex;
}
export async function coreFeatOptions(){
 const packs=[...game.packs].filter(p=>p.documentName==="Item"&&(/(?:^|[.-])ddb-feats$/.test(p.collection)||p.collection==="dnd5e.feats"||p.collection==="dnd5e.classfeatures"));
 const results=await Promise.allSettled(packs.map(async p=>({p,index:await p.getIndex({fields:["type","system.source"]})})));
 const chosen=new Map();
 for(const result of results){if(result.status!=="fulfilled")continue;const {p,index}=result.value;
 for(const row of index){const key=norm(specialization(row.name));if(row.type!=="feat"||!PHB_FEATS.some(n=>norm(n)===key))continue;
 const rules=String(row.system?.source?.rules??"");if(rules==="2024"||/\b2024\b/.test(row.name)||!(rules==="2014"||(!rules&&(p.collection.startsWith("dnd5e.")||game.settings.get(ID,"untagged")))))continue;
 const score=(rules==="2014"?10:0)+(p.collection.startsWith("dnd5e.")?0:2);
 if(!chosen.has(key)||chosen.get(key).score<score)chosen.set(key,{uuid:row.uuid??"Compendium."+p.collection+".Item."+row._id,score});
 }}
 return (await Promise.all([...chosen.values()].map(x=>fromUuid(x.uuid)))).filter(Boolean);
}

export async function classDoc(key){const row=(await initialClassCatalog()).find(d=>d.key===key);return row?fromUuid(row.uuid):undefined;}
const subclassCache=new Map();
export async function subclasses(key){
 if(subclassCache.has(key))return subclassCache.get(key);
 const packs=[...game.packs].filter(p=>p.documentName==="Item"&&(/ddb-(?:classes|subclasses)$/.test(p.collection)||["dnd5e.classes","dnd5e.subclasses"].includes(p.collection)));
 const results=await Promise.allSettled(packs.map(async p=>({p,index:await p.getIndex({fields:["type","system.source","system.classIdentifier"]})})));
 const selected=new Map();
 for(const result of results){if(result.status!=="fulfilled")continue;const {p,index}=result.value;
 for(const d of index){
 if(d.type!=="subclass"||norm(d.system.classIdentifier)!==key)continue;
 const rules=String(d.system.source?.rules??"");if(rules==="2024"||/\b2024\b/.test(d.name)||!(rules==="2014"||(!rules&&(p.collection.startsWith("dnd5e.")||game.settings.get(ID,"untagged")))))continue;
 const n=norm(specialization(d.name)),score=(rules==="2014"?10:0)+(p.collection.startsWith("dnd5e.")?0:2);
 if(!selected.has(n)||selected.get(n).score<score)selected.set(n,{uuid:d.uuid??"Compendium."+p.collection+".Item."+d._id,score});
 }}
 const docs=(await Promise.all([...selected.values()].map(v=>fromUuid(v.uuid)))).filter(Boolean);subclassCache.set(key,docs);return docs;
}
export async function subclassDoc(key,name){const custom=await fishingSubclassDoc(key,name);if(custom)return custom;const n=subclassKey(key,name);return (await subclasses(key)).find(d=>subclassKey(key,d.name)===n||norm(d.name)===norm(name));}
export function cloneData(doc){const d=doc.toObject();delete d._id;delete d.folder;delete d.ownership;return d;}
export function classData(doc){const d=cloneData(doc);d.system.levels=1;const a=d.system.advancement??{};const kept=Object.entries(a).filter(([,v])=>v.type!=="Subclass");d.system.advancement=Array.isArray(a)?kept.map(([,v])=>v):Object.fromEntries(kept);return d;}
// [name, required class for scaling, required feature(s), replaced feature, rarity].
// Only explicitly reviewed records are generated; additional content requires dependency review.
const B=(name,cls="",requires=[],replace="",rarity="rare")=>({name,cls,requires:Array.isArray(requires)?requires:[],replace,rarity});
export const BOOKS=[
 B("Lucky"),
 B("Crusher"),B("Piercer"),B("Slasher"),B("Fey Touched"),B("Shadow Touched"),B("Telekinetic"),B("Telepathic"),B("Chef"),B("Skill Expert"),B("Poisoner"),B("Gunner"),B("Fighting Initiate"),B("Artificer Initiate"),B("Eldritch Adept","",["Spellcasting|Pact Magic"]),B("Metamagic Adept","",["Spellcasting|Pact Magic"]),B("Elven Accuracy"),B("Bountiful Luck"),B("Dragon Fear"),B("Dragon Hide"),B("Drow High Magic"),B("Dwarven Fortitude"),B("Fade Away"),B("Fey Teleportation"),B("Flames of Phlegethos"),B("Infernal Constitution"),B("Orcish Fury"),B("Prodigy"),B("Second Chance"),B("Squat Nimbleness"),B("Wood Elf Magic"),B("Gift of the Chromatic Dragon"),B("Gift of the Gem Dragon"),B("Gift of the Metallic Dragon"),B("Aberrant Dragonmark"),B("Squire of Solamnia"),B("Knight of the Crown"),B("Knight of the Rose"),B("Knight of the Sword"),B("Initiate of High Sorcery"),B("Adept of the Black Robes"),B("Adept of the Red Robes"),B("Adept of the White Robes"),
 B("Primal Knowledge","barbarian"),B("Instinctive Pounce","",["Rage"]),B("Ancestral Protectors","",["Rage"]),B("Spirit Shield","barbarian",["Rage"]),B("Warrior of the Gods"),B("Divine Fury","barbarian",["Rage"]),B("Fanatical Focus","",["Rage"]),B("Zealous Presence"),B("Magic Awareness"),B("Bolstering Magic"),B("Rage Beyond Death","",["Rage"],"","legendary"),
 B("Silver Tongue"),B("Universal Speech"),B("Enthralling Performance","",["Spellcasting|Pact Magic"]),B("Words of Terror","",["Spellcasting|Pact Magic"]),B("Mantle of Whispers"),B("Magical Inspiration","",["Bardic Inspiration"]),B("Bardic Versatility","bard"),B("Mantle of Inspiration","bard",["Bardic Inspiration"]),B("Blade Flourish","",["Bardic Inspiration"]),B("Master's Flourish","",["Blade Flourish"]),B("Psychic Blades","bard",["Bardic Inspiration"]),B("Mote of Potential","",["Bardic Inspiration"]),B("Performance of Creation","bard"),B("Animating Performance","bard",["Spellcasting|Pact Magic"]),B("Creative Crescendo","",["Performance of Creation"]),B("Unsettling Words","",["Bardic Inspiration"]),B("Unfailing Inspiration","",["Bardic Inspiration"]),B("Infectious Inspiration","",["Bardic Inspiration"]),B("Guiding Whispers"),
 B("Eyes of the Grave"),B("Voice of Authority","",["Spellcasting|Pact Magic"]),B("Sentinel at Death's Door"),B("Keeper of Souls"),B("Blessing of the Forge"),B("Emboldening Bond"),B("Vigilant Blessing"),B("Steps of Night"),B("Harness Divine Power","",["Channel Divinity"]),B("Blessed Strikes","",["Divine Strike|Potent Spellcasting"],"Divine Strike|Potent Spellcasting"),B("Twilight Sanctuary","cleric",["Channel Divinity"],"","legendary"),B("Path to the Grave","",["Channel Divinity"]),B("Artisan's Blessing","",["Channel Divinity"]),
 B("Speech of the Woods"),B("Hearth of Moonlight and Shadow"),B("Hidden Paths"),B("Walker in Dreams"),B("Fungal Body"),B("Balm of the Summer Court","druid"),B("Wild Companion","druid",["Wild Shape"]),B("Symbiotic Entity","druid",["Wild Shape","Halo of Spores"]),B("Starry Form","",["Wild Shape"]),B("Twinkling Constellations","",["Starry Form"]),B("Summon Wildfire Spirit","druid",["Wild Shape"]),B("Enhanced Bond","",["Summon Wildfire Spirit"]),
 B("Blind Fighting"),B("Interception"),B("Unarmed Fighting"),B("Thrown Weapon Fighting"),B("Fighting Spirit","fighter"),B("Elegant Courtier"),B("Tireless Spirit","",["Fighting Spirit"]),B("Unwavering Mark","fighter"),B("Shadow Martyr","",["Manifest Echo"]),B("Runic Shield"),B("Giant's Might","fighter"),B("Martial Versatility","fighter"),
 B("Hour of Reaping"),B("Physician's Touch","",["Hand of Healing|Hand of Harm|Hands of Healing|Hands of Harm"]),B("Draconic Disciple"),B("Dedicated Weapon","",["Martial Arts"]),B("Ki-Fueled Attack","",["Ki"]),B("Focused Aim","",["Ki"]),B("Quickened Healing","",["Ki","Martial Arts"]),B("Touch of Death","monk"),B("Hands of Healing","",["Ki","Martial Arts"]),B("Hands of Harm","",["Ki","Martial Arts"]),B("Mastery of Death","",["Ki"],"","legendary"),B("Arms of the Astral Self","",["Ki","Martial Arts"]),B("Sharpen the Blade","",["Ki","Kensei Weapons"]),B("Drunkard's Luck","",["Ki"]),
 B("Divine Allegiance"),B("Protective Spirit","paladin"),B("Aura of the Sentinel","paladin"),B("Scornful Rebuke"),B("Blessed Warrior"),B("Conquering Presence","",["Channel Divinity"]),B("Inspiring Smite","paladin",["Channel Divinity","Divine Smite"]),B("Watcher's Will","",["Channel Divinity"]),B("Rebuke the Violent","",["Channel Divinity"]),B("Glorious Defense"),
 B("Dread Ambusher"),B("Umbral Sight"),B("Iron Mind"),B("Planar Warrior","ranger"),B("Detect Portal"),B("Ethereal Step"),B("Otherworldly Glamour"),B("Distant Strike"),B("Nature's Veil","ranger",["Hide in Plain Sight"],"Hide in Plain Sight"),B("Favored Foe","ranger",["Favored Enemy"],"Favored Enemy"),B("Deft Explorer","ranger",["Natural Explorer"],"Natural Explorer"),B("Primal Awareness","ranger",["Primeval Awareness"],"Primeval Awareness"),B("Primal Companion","ranger",["Ranger's Companion"],"Ranger's Companion"),B("Gathered Swarm","ranger"),B("Drake Companion","ranger"),
 B("Ear for Deceit"),B("Eye for Detail"),B("Steady Eye"),B("Master of Tactics"),B("Insightful Manipulator"),B("Soul of Deceit"),B("Fancy Footwork"),B("Panache"),B("Skirmisher"),B("Survivalist"),B("Superior Mobility"),B("Ambush Master"),B("Whispers of the Dead"),B("Steady Aim"),B("Rakish Audacity","",["Sneak Attack"]),B("Insightful Fighting","",["Sneak Attack"]),B("Wails from the Grave","",["Sneak Attack"]),B("Homing Strikes","",["Psionic Power|Psionic Energy","Psychic Blades"]),B("Psychic Teleportation","",["Psionic Power|Psionic Energy","Psychic Blades"]),
 B("Favored by the Gods"),B("Otherworldly Wings"),B("Strength of the Grave"),B("Wind Speaker"),B("Tempestuous Magic","",["Spellcasting|Pact Magic"]),B("Telepathic Speech","sorcerer"),B("Restore Balance"),B("Trance of Order"),B("Seeking Spell","",["Sorcery Points|Font of Magic"]),B("Transmuted Spell","",["Sorcery Points|Font of Magic"]),B("Magical Guidance","",["Sorcery Points|Font of Magic"]),B("Sorcerous Versatility","sorcerer"),B("Empowered Healing","",["Sorcery Points|Font of Magic"]),B("Hound of Ill Omen","sorcerer",["Sorcery Points|Font of Magic"]),B("Shadow Walk"),B("Bastion of Law","",["Sorcery Points|Font of Magic"]),B("Psionic Sorcery","",["Sorcery Points|Font of Magic","Psionic Spells"]),
 B("Hex Warrior"),B("Accursed Specter","warlock"),B("Armor of Hexes","",["Hexblade's Curse"]),B("Master of Hexes","",["Hexblade's Curse"]),B("Healing Light","warlock"),B("Searing Vengeance"),B("Gift of the Sea"),B("Oceanic Soul"),B("Bottled Respite","warlock",["Genie's Vessel"]),B("Undying Nature"),B("Form of Dread","warlock"),B("Grave Touched","",["Form of Dread"]),B("Pact of the Talisman","warlock",["Pact of the Blade|Pact of the Chain|Pact of the Tome"],"Pact of the Blade|Pact of the Chain|Pact of the Tome"),
 B("Bladesong"),B("Song of Defense","",["Bladesong","Spellcasting|Pact Magic"]),B("Song of Victory","",["Bladesong"]),B("Arcane Deflection"),B("Tactical Wit"),B("Durable Magic","",["Spellcasting|Pact Magic"]),B("Deflecting Shroud","wizard",["Arcane Deflection"]),B("Chronal Shift"),B("Temporal Awareness"),B("Momentary Stasis","",["Spellcasting|Pact Magic"]),B("Convergent Future","",[],"","legendary"),B("Adjust Density"),B("Gravity Well","",["Spellcasting|Pact Magic"]),B("Violent Attraction"),B("Event Horizon","",["Spellcasting|Pact Magic"]),B("Wizardly Quill"),B("Awakened Spellbook","wizard"),B("Manifest Mind","",["Awakened Spellbook"]),B("Master Scrivener","",["Awakened Spellbook"]),B("One with the Word","",["Awakened Spellbook"]),B("Cantrip Formulas","wizard"),
 B("Chemical Mastery"),B("Alchemical Savant","",["Spellcasting|Pact Magic"]),B("Battle Ready"),B("Experimental Elixir","artificer"),B("Restorative Reagents","",["Experimental Elixir","Spellcasting|Pact Magic"]),B("Eldritch Cannon","artificer"),B("Arcane Firearm","artificer",["Spellcasting"]),B("Explosive Cannon","",["Eldritch Cannon"]),B("Fortified Position","",["Eldritch Cannon"]),B("Steel Defender","artificer"),B("Arcane Jolt","artificer",["Steel Defender|Battle Ready"]),B("Improved Defender","",["Steel Defender","Arcane Jolt"]),B("Armor Modifications","",["Arcane Armor","Infuse Item"])
];
