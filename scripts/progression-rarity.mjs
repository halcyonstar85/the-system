// Original acquisition levels affect loot rarity only, not eligibility.
const norm=s=>String(s??"").toLowerCase().replace(/[^a-z0-9]/g,"");
const groups={
1:"Favored Foe|Deft Explorer|Favored by the Gods|Strength of the Grave|Wind Speaker|Tempestuous Magic|Telepathic Speech|Restore Balance|Hex Warrior|Healing Light|Gift of the Sea|Bottled Respite|Form of Dread|Eyes of the Grave|Voice of Authority|Blessing of the Forge|Emboldening Bond|Vigilant Blessing",
2:"Dedicated Weapon|Blind Fighting|Interception|Unarmed Fighting|Thrown Weapon Fighting|Blessed Warrior|Arcane Deflection|Tactical Wit|Chronal Shift|Temporal Awareness|Adjust Density|Wizardly Quill|Awakened Spellbook|Bladesong|Twilight Sanctuary|Path to the Grave|Artisan's Blessing|Conquering Presence|Watcher's Will|Rebuke the Violent|Harness Divine Power|Inspiring Smite|Balm of the Summer Court|Wild Companion|Symbiotic Entity|Starry Form|Summon Wildfire Spirit|Speech of the Woods|Touch of Death|Fighting Style: Blind Fighting",
3:"Primal Knowledge|Ancestral Protectors|Warrior of the Gods|Divine Fury|Magic Awareness|Silver Tongue|Words of Terror|Mantle of Inspiration|Blade Flourish|Psychic Blades|Mote of Potential|Performance of Creation|Unsettling Words|Guiding Whispers|Fighting Spirit|Unwavering Mark|Giant's Might|Draconic Disciple|Ki-Fueled Attack|Hands of Healing|Hands of Harm|Arms of the Astral Self|Dread Ambusher|Umbral Sight|Planar Warrior|Detect Portal|Otherworldly Glamour|Primal Awareness|Primal Companion|Gathered Swarm|Drake Companion|Ear for Deceit|Eye for Detail|Master of Tactics|Fancy Footwork|Skirmisher|Survivalist|Whispers of the Dead|Steady Aim|Rakish Audacity|Insightful Fighting|Wails from the Grave|Pact of the Talisman|Experimental Elixir|Battle Ready|Eldritch Cannon|Steel Defender|Seeking Spell|Transmuted Spell",
4:"Martial Versatility|Sorcerous Versatility|Bardic Versatility",
5:"Magical Inspiration|Focused Aim|Magical Guidance|Alchemical Savant|Arcane Firearm",
6:"Spirit Shield|Fanatical Focus|Bolstering Magic|Enthralling Performance|Universal Speech|Animating Performance|Unfailing Inspiration|Sentinel at Death's Door|Steps of Night|Hearth of Moonlight and Shadow|Enhanced Bond|Hour of Reaping|Physician's Touch|Empowered Healing|Hound of Ill Omen|Bastion of Law|Psionic Sorcery|Accursed Specter|Grave Touched|Gravity Well|Manifest Mind|Cantrip Formulas|Quickened Healing",
7:"Instinctive Pounce|Elegant Courtier|Shadow Martyr|Runic Shield|Divine Allegiance|Aura of the Sentinel|Iron Mind|Ethereal Step",
8:"Blessed Strikes",
9:"Insightful Manipulator|Steady Eye|Panache|Superior Mobility|Homing Strikes|Psychic Teleportation|Restorative Reagents|Explosive Cannon|Arcane Jolt|Armor Modifications",
10:"Zealous Presence|Mantle of Whispers|Hidden Paths|Twinkling Constellations|Mastery of Death|Nature's Veil|Armor of Hexes|Oceanic Soul|Undying Nature|Song of Defense|Durable Magic|Momentary Stasis|Violent Attraction|Master Scrivener|Bardic Versatility",
11:"Drunkard's Luck|Sharpen the Blade|Protective Spirit|Glorious Defense|Distant Strike|Tireless Spirit",
13:"Ambush Master",
14:"Rage Beyond Death|Master's Flourish|Creative Crescendo|Infectious Inspiration|Walker in Dreams|Fungal Body|Otherworldly Wings|Trance of Order|Shadow Walk|Master of Hexes|Searing Vengeance|Song of Victory|Deflecting Shroud|Convergent Future|Event Horizon|One with the Word",
15:"Scornful Rebuke|Chemical Mastery|Fortified Position|Improved Defender",
17:"Soul of Deceit"
};
const levels=new Map();for(const [level,names] of Object.entries(groups))for(const name of names.split("|"))levels.set(norm(name),Number(level));
// Corrections for optional features and subclasses whose feature timing differs from most of their class.
for(const [name,level] of Object.entries({"Magical Inspiration":2,"Quickened Healing":4,"Focused Aim":5,"Primal Knowledge":3,"Cantrip Formulas":3,"Bardic Versatility":4,"Blessed Warrior":2,"Inspiring Smite":3,"Conquering Presence":3,"Watcher's Will":3,"Rebuke the Violent":3,"Enthralling Performance":3,"Unfailing Inspiration":6,"Song of Defense":10,"Mastery of Death":11,"Protective Spirit":15,"Glorious Defense":15,"Hour of Reaping":6,"Otherworldly Wings":14,"Soul of Deceit":17,"Tireless Spirit":10,"Divine Allegiance":7,"Homing Strikes":9,"Psychic Teleportation":9,"Momentary Stasis":6,"Shadow Walk":14,"Undying Nature":10,"Twilight Sanctuary":2,"Mantle of Whispers":6,"Master of Tactics":3,"Superior Mobility":9,"Keeper of Souls":17,"Steady Eye":9,"Guiding Whispers":3,"Primal Awareness":3,"Glorious Defense":15,"Inspiring Smite":3,"Magic Awareness":3,"Runic Shield":7,"Shadow Martyr":10,"Rage Beyond Death":14,"Fungal Body":14,"Bastion of Law":6,"Superior Mobility":9,"Tactical Wit":2,"Starry Form":2,"Master Scrivener":10,"Gift of the Sea":1,"Wind Speaker":1,"Seeking Spell":3,"Transmuted Spell":3,"Blind Fighting":1,"Interception":1,"Unarmed Fighting":1,"Thrown Weapon Fighting":1,"Squire of Solamnia":1,"Initiate of High Sorcery":1}))levels.set(norm(name),level);
export function rarityForLevel(level){const n=Number(level);return n>=20?"mythic":n>=16?"legendary":n>=11?"epic":n>=7?"rare":n>=4?"uncommon":"common";}
export const nativeRarity=t=>({epic:"veryRare",mythic:"artifact"}[t]??t);
export function originalLevel(name,feature){
 const sys=feature?.system??{},raw=Number(sys.prerequisites?.level??sys.requirements?.level??0);
 if(Number.isInteger(raw)&&raw>=1&&raw<=20)return raw;
 const known=levels.get(norm(name))??(/^Initiate of High Sorcery\s*\((?:Nuitari|Lunitari|Solinari)\)$/i.test(name)?1:undefined);if(known)return known;
 const text=String(sys.description?.value??"").replace(/<[^>]*>/g," ").replace(/&nbsp;/g," ");
 const match=text.match(/(?:^|[.!?]\s+|\s{2,})(?:starting\s+|beginning\s+)?at\s+(\d+)(?:st|nd|rd|th)\s+level\b/i)||text.match(/\b(?:starting|beginning)\s+at\s+(\d+)(?:st|nd|rd|th)\s+level\b/i);
 const n=Number(match?.[1]);return n>=1&&n<=20?n:4;
}
export function stripUnlockText(html,level){
 if(!html)return html;
 const container=document.createElement("div");container.innerHTML=html;
 const number=String(Number(level));if(!/^(?:[1-9]|1[0-9]|20)$/.test(number))return html;
 // Remove only the acquisition-level lead-in, not independent later scaling.
 const ordinal=number+"(?:st|nd|rd|th)?";
 const lead=new RegExp("^(?:\\s|\\u00a0)*(?:(?:starting|beginning)\\s+at|at|when you reach|once you reach|upon reaching|from)\\s+(?:the\\s+)?"+ordinal+"(?:\\s+class)?\\s+level\\s*[,;:]?\\s*","i");
 const header=new RegExp("^\\s*"+ordinal+"[- ]level\\s+(?:[^.!,;:]+\\s+)?feature\\s*[:.]?\\s*$","i");
 const alternative=new RegExp("^(?:\\s|\\u00a0)*(?:at|starting at|beginning at)\\s+level\\s+"+number+"\\s*[,;:]?\\s*","i");
 for(const block of [container,...container.querySelectorAll("p,li,div")]){
  if([...block.children].some(x=>["P","LI","DIV","UL","OL","TABLE"].includes(x.tagName)))continue;
  const walker=document.createTreeWalker(block,NodeFilter.SHOW_TEXT),nodes=[];while(walker.nextNode())nodes.push(walker.currentNode);
  const combined=nodes.map(n=>n.nodeValue).join("");const match=combined.match(lead)||combined.match(alternative)||combined.match(header);if(!match)continue;
  let count=match[0].length;for(const node of nodes){if(count<=0)break;const cut=Math.min(count,node.nodeValue.length);node.nodeValue=node.nodeValue.slice(cut);count-=cut;}
  const first=nodes.find(n=>n.nodeValue.trim());if(first)first.nodeValue=first.nodeValue.replace(/^(\s*)([a-z])/,(m,a,b)=>a+b.toUpperCase());
 }
 return container.innerHTML;
}
export function cleanBookFeature(feature,level){
 const data=foundry.utils.deepClone(feature);if(!data?.system)return data;
 const sys=data.system;delete sys.prerequisites;
 if(typeof sys.requirements==="string"&&/\b(?:\d+(?:st|nd|rd|th)\s+level|level\s+\d+)\b/i.test(sys.requirements))delete sys.requirements;
 if(sys.description){for(const key of ["value","chat","unidentified"])if(typeof sys.description[key]==="string")sys.description[key]=stripUnlockText(sys.description[key],level);}
 return data;
}
export function bookTier(name,feature,level){const sourceLevel=Number(level)||originalLevel(name,feature);const tier=rarityForLevel(sourceLevel);return {sourceLevel,tier,rarity:nativeRarity(tier)};}
export function crystalTier(group,cls){return group==="fishing"?(cls==="fighter"?"legendary":"epic"):group==="standard"?"uncommon":"rare";}
