import {lootIdentity} from "./loot-identity.mjs";
import {BOSS_VISION_KEY,bossVisionBook} from "./hunting-rules.mjs";
import {normalizeRarity} from "./item-rarity-frame.mjs";
const ID="the-system";
export const ROLE_FLAG="encounterRole";
export const ROLES=["normal","boss","minion"];
export const ROLE_MODES=["auto","boss","minion","normal"];
export function hasLegendaryActions(actor){
 if(!actor||actor.type!=="npc")return false;
 // Use capacity rather than remaining actions: spent actions never demote a boss.
 if(Number(actor.system?.resources?.legact?.max)>0)return true;
 // Imported/custom NPCs may have legendary activities but no populated counter.
 for(const item of actor.items??[]){
  if(item.system?.activation?.type==="legendary")return true;
  const activities=item.system?.activities;
  const rows=activities?.values?activities.values():Object.values(activities??{});
  for(const activity of rows)if(activity?.activation?.type==="legendary")return true;
 }
 return false;
}
export function encounterRoleMode(token){
 const role=token?.getFlag?.(ID,ROLE_FLAG);
 return ROLES.includes(role)?role:"auto";
}
export function encounterRole(token){
 const mode=encounterRoleMode(token);
 return mode==="auto"?(hasLegendaryActions(token?.actor)?"boss":"normal"):mode;
}
const tiers=["common","uncommon","rare","epic","legendary","mythic"];
const band=cr=>cr>=23?4:cr>=15?3:cr>=7?2:cr>=2?1:0;
export function progressionOdds(info,role="normal"){
 const cr=Math.max(0,Number(info?.cr)||0),boss=role==="boss";
 if(role==="minion"||!boss&&cr<1)return {any:0,book:0,crystal:0,bookCap:0,crystalCap:1};
 const any=boss?Math.min(45,15+cr):Math.min(1.65,.2+Math.max(0,cr-1)*.05),share=boss?.35:.15;
 return {any,book:any*(1-share),crystal:any*share,bookCap:Math.min(4,band(cr)+Number(boss)),crystalCap:Math.max(1,Math.min(4,band(cr)+Number(boss)))};
}
// Separate from corpse treasure: a single crystal opportunity on the first harvest.
export function bossHarvestCrystalChance(info,role){
 if(role!=="boss")return 0;
 const cr=Math.max(0,Number(info?.cr)||0);
 return Math.min(5,2+cr*.1);
}
export function rollHarvestCrystal(info,role,claims=[],rng=Math.random){
 if(claims.length)return false;
 const odds=bossHarvestCrystalChance(info,role);
 return odds>0&&rng()*100<odds;
}
export function rollProgressionKind(info,role,rng=Math.random){
 const odds=progressionOdds(info,role);
 if(!odds.any||rng()*100>=odds.any)return null;
 return rng()<odds.crystal/odds.any?"ascension":"book";
}
// Curated thematic class associations and name patterns. General books often
// have no class flag; explicit names keep those rewards in the appropriate pools.
const theme=(label,classes,books,crystals)=>({label,classes:classes.split(" ").filter(Boolean),books:new RegExp(books,"i"),crystals:new RegExp(crystals,"i")});
const themes={
 dragon:theme("Draconic","", "dragon|drake|draconic|chromatic|metallic|gem dragon|transmuted spell|wind speaker","draconic bloodline|ascendant dragon|drakewarden"),
 fiend:theme("Infernal","warlock","infernal|flames of phlegethos|hex warrior|form of dread|grave touched|hounds? of ill omen|words of terror|fanatical focus|touch of death|conquering presence","^fiend$|fiend patron|shadow magic|oathbreaker|conquest"),
 celestial:theme("Celestial","cleric paladin","healing light|favored by the gods|otherworldly wings|searing vengeance|warrior of the gods|divine|blessed|protective spirit|glorious defense|healing","celestial|divine soul|zealot|devotion|redemption|life|light|peace"),
 undead:theme("Undead","", "grave|death|undying|dread|shadow|specter|whispers of the dead|searing vengeance|umbral sight|eyes of the grave","necromancy|undead|undying|grave|death|long death|phantom|shadow magic|oathbreaker"),
 fey:theme("Fey","bard druid","fey|glamour|hidden paths|walker in dreams|enchanted|mantle of inspiration|otherworldly glamour|speech of the woods|unsettling words|silver tongue|wild magic","archfey|fey wanderer|glamour|dreams|ancients|wild magic|illusion|enchantment"),
 beast:theme("Primal hunter","ranger barbarian","primal|animal|beast|skirmisher|survivalist|instinctive pounce|deft explorer|favored foe|mobile|charger|piercer|slasher|crusher|savage|tough","beast master|^beast$|hunter|totem warrior|moon|shepherd|monster slayer"),
 plant:theme("Nature","druid ranger","fungal|spores|speech of the woods|wild companion|nature.s veil|wood elf magic|primal awareness|gathered swarm","spores|land|shepherd|nature|ancients|swarmkeeper"),
 ooze:theme("Corrosive / alchemical","", "alchem|experimental elixir|restorative reagents|chemical mastery|transmuted spell|poisoner|adjust density|elemental adept","alchemist|transmutation|spores|graviturgy"),
 construct:theme("Construct / artificer","artificer","forge|runic shield|restore balance|adjust density|battle ready|armor modifications|steel defender|arcane jolt","armorer|battle smith|artillerist|forge|clockwork soul|rune knight"),
 elemental:theme("Elemental","", "elemental|tempest|wind speaker|transmuted spell|wildfire|enhanced bond|gift of the sea|oceanic soul|flames of phlegethos|elemental adept","four elements|storm herald|storm sorcery|tempest|wildfire|genie|evocation"),
 aberration:theme("Aberrant / psionic","", "aberrant|psychic|psionic|telepath|telekin|astral|gravity well|event horizon|planar warrior|otherworldly|chronal shift","aberrant mind|great old one|psi warrior|soulknife|astral self|graviturgy|horizon walker"),
 giant:theme("Giant / martial","barbarian fighter","giant|runic shield|crusher|tough|primal|unwavering mark|thrown weapon fighting|fighting spirit","giant|rune knight|berserker|battle master|champion"),
 martial:theme("Martial","fighter barbarian","fighting|interception|unarmed|giant.s might|unwavering mark|crusher|piercer|slasher|orcish fury|primal|martial|fighting spirit|dedicated weapon|squire|knight","champion|battle master|berserker|samurai|cavalier|banneret|totem warrior|ancestral guardian|giant|rune knight"),
 rogue:theme("Stealth / cunning","rogue","stealth|ambush|skirmisher|deceit|fancy footwork|panache|rakish|steady aim|eye for detail|master of tactics|insightful|skulker|poisoner|dread ambusher|umbral sight","assassin|thief|swashbuckler|scout|mastermind|inquisitive|gloom stalker|arcane trickster"),
 wizard:theme("Arcane caster","wizard sorcerer","arcane|spellbook|spell|chronal|temporal|gravity|bladesong|tactical wit|magic awareness|metamagic|wind speaker","abjuration|conjuration|divination|enchantment|evocation|illusion|necromancy|transmutation|bladesing|war magic|chronurgy|graviturgy|order of scribes|wild magic|shadow magic|lunar sorcery"),
 priest:theme("Divine caster","cleric paladin","divine|blessed|grave|healing|channel|voice of authority|emboldening|sentinel at death|watcher.s will","knowledge|life|light|nature|tempest|trickery|war|arcana|forge|grave|order|peace|twilight|devotion|redemption|watchers|conquest"),
 monk:theme("Martial arts","monk","ki.fueled|ki|unarmed|dedicated weapon|focused aim|hands of healing|hands of harm|touch of death|astral self","open hand|four elements|shadow|kensei|mercy|drunken master|sun soul|long death|astral self"),
 aquatic:theme("Aquatic","", "gift of the sea|oceanic soul|planar warrior|piercer|thrown weapon fighting|favored foe|deft explorer","fathomless|harpooner|worldfish|storm sorcery|tempest"),
 spider:theme("Spider / ambusher","", "gathered swarm|drow high magic|poisoner|ambush|skirmisher|umbral sight|dread ambusher|nature.s veil","swarmkeeper|gloom stalker|assassin|shadow"),
 bard:theme("Performance / manipulation","bard","inspiration|performance|silver tongue|words of terror|guiding whispers|blade flourish|psychic blades|panache","lore|valor|glamour|swords|whispers|creation|eloquence|spirits"),
 hunter:theme("Hunter","ranger","favored foe|deft explorer|primal awareness|primal companion|dread ambusher|skirmisher|survivalist|drake companion|piercer|steady aim","hunter|beast master|monster slayer|gloom stalker|horizon walker|scout"),
 general:theme("Martial adventurer","fighter rogue","fighting|interception|crusher|piercer|slasher|skill expert|steady aim|fancy footwork|master of tactics|squire|knight","champion|battle master|thief|scout")
};
export function creatureProgressionTheme(info){
 const type=String(info?.type??"").trim().toLowerCase(),name=lootIdentity(info);
 // Specific creature types win. Refine broad families before falling back to roles.
 if(type==="dragon")return themes.dragon;
 if(/\b(?:drider|spider|ettercap|scorpion)\b/.test(name))return themes.spider;
 if(type==="undead"||type==="fiend"||type==="celestial"||type==="construct"||type==="aberration"||type==="plant"||type==="ooze"||type==="fey"||type==="elemental"||type==="giant")return themes[type];
 if(/\b(?:shark|kraken|merfolk|sahuagin|merrow|sea serpent|aboleth|water weird|sea hag|water elemental|octopus|aquatic)\b/.test(name))return themes.aquatic;
 if(type==="beast"||type==="monstrosity")return themes.beast;
 if(/\b(?:assassin|thief|spy|rogue|cutpurse|bandit|pirate|ninja)\b/.test(name))return themes.rogue;
 if(/\b(?:wizard|mage|archmage|sorcerer|spellcaster|arcanist|warlock|witch|cult fanatic)\b/.test(name))return themes.wizard;
 if(/\b(?:priest|cleric|paladin|acolyte|healer|templar)\b/.test(name))return themes.priest;
 if(/\b(?:monk|martial artist|pugilist)\b/.test(name))return themes.monk;
 if(/\b(?:bard|minstrel|performer)\b/.test(name))return themes.bard;
 if(/\b(?:ranger|scout|hunter|archer|tracker)\b/.test(name))return themes.hunter;
 if(/\b(?:knight|soldier|warrior|guard|gladiator|veteran|berserker|orc|hobgoblin|fighter)\b/.test(name))return themes.martial;
 return themes.general;
}
const canonicalName=s=>String(s??"").replace(/\s*\((?:PHB|SRD|2014|XGtE|TCoE|SCAG|MPMM|DMG|Legacy)\)\s*$/i,"").replace(/^(?:the |path of the |path of |college of |circle of the |circle of |way of the |way of |oath of the |oath of |school of )/i,"").replace(/ (?:domain|patron|origin)$/i,"").trim();
const retired=new Set(["book:bardicversatility","book:martialversatility","book:sorcerousversatility","book:primalcompanion"]);
export function progressionRewardEligible(info,role,kind,item){
 const payload=item?.flags?.[ID]?.consumable;
 if(item?.type!=="consumable"||payload?.kind!==kind||!payload.key||retired.has(payload.key)||kind==="book"&&!payload.feature||kind==="ascension"&&!payload.cls)return false;
 const odds=progressionOdds(info,role);if(!odds.any)return false;
 const tier=normalizeRarity(payload.tier??item.flags?.[ID]?.rewardTier??item.system?.rarity),rank=tiers.indexOf(tier);
 if(rank<0||rank>(kind==="book"?odds.bookCap:odds.crystalCap))return false;
 if(kind==="book"&&payload.key===BOSS_VISION_KEY)return true;
 const t=creatureProgressionTheme(info),name=canonicalName(payload.name??item.name);
 return kind==="book"?t.classes.includes(String(payload.cls??"").toLowerCase())||t.books.test(name):t.crystals.test(name);
}
const PACKS={book:["world.ts-general-books","world.ts-class-books"],ascension:["world.ts-standard-ascensions","world.ts-extended-ascensions","world.ts-fishing-ascensions"]};
export async function chooseProgressionReward(info,role,kind,{packs,rng=Math.random,report=()=>{}}){
 if(!kind||!PACKS[kind])return null;
 const found=new Map();let readable=0;
 // Read only generated System reward packs, and only after the rare roll succeeds.
 for(const id of PACKS[kind]){
  const pack=packs.get(id);if(!pack)continue;
  try{const docs=await pack.getDocuments();readable++;for(const doc of docs){const item=doc.toObject();if(!progressionRewardEligible(info,role,kind,item))continue;const key=item.flags[ID].consumable.key;if(!found.has(key))found.set(key,item);}}
  catch(e){report("Cannot read "+id+": "+e.message);}
 }
 if(kind==="book"&&!found.has(BOSS_VISION_KEY)){const item=bossVisionBook();if(progressionRewardEligible(info,role,kind,item))found.set(BOSS_VISION_KEY,item);}
 const pool=[...found.values()];if(!pool.length){report((readable?"No matching thematic reward":"Reward compendiums unavailable")+" for "+info.name+" ("+kind+").");return null;}
 // Lower rarity items stay more common within the eligible thematic pool.
 const weight=item=>1/Math.pow(2,Math.max(0,tiers.indexOf(normalizeRarity(item.flags[ID].consumable.tier??item.system?.rarity))));
 let roll=rng()*pool.reduce((sum,item)=>sum+weight(item),0);
 for(const item of pool){roll-=weight(item);if(roll<0)return item;}
 return pool.at(-1);
}
