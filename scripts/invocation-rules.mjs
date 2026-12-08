// Legacy invocation prerequisites must use Warlock rank, never total character level.
const clean=name=>String(name??"").toLowerCase().replace(/[’‘]/g,"'").replace(/^eldritch invocation\s*[:–—-]\s*/,"").replace(/\s*\([^)]*\)\s*$/,"").replace(/[^a-z0-9]/g,"");
const rules=new Map();
function add(names,rank=2,pact="",cantrip=""){for(const name of names.split("|"))rules.set(clean(name),{rank,pact,cantrip});}
add("Armor of Shadows|Beast Speech|Beguiling Influence|Devil's Sight|Eldritch Sight|Eyes of the Rune Keeper|Fiendish Vigor|Gaze of Two Minds|Mask of Many Faces|Misty Visions|Thief of Five Fates|Eldritch Mind");
add("Agonizing Blast|Repelling Blast|Eldritch Spear|Grasp of Hadar|Lance of Lethargy",2,"","Eldritch Blast");
add("Mire the Mind|One with Shadows|Sign of Ill Omen|Cloak of Flies|Maddening Hex|Tomb of Levistus|Undying Servitude|Gift of the Depths",5);
add("Bewitching Whispers|Dreadful Word|Sculptor of Flesh|Trickster's Escape|Relentless Hex|Ghostly Gaze",7);
add("Ascendant Step|Otherworldly Leap|Whispers of the Grave",9);
add("Shroud of Shadow|Master of Myriad Forms|Visions of Distant Realms|Witch Sight",15);
add("Chains of Carceri",15,"Pact of the Chain");
add("Lifedrinker",12,"Pact of the Blade");
add("Thirsting Blade|Eldritch Smite",5,"Pact of the Blade");
add("Improved Pact Weapon",3,"Pact of the Blade");
add("Voice of the Chain Master|Gift of the Ever-Living Ones|Investment of the Chain Master",3,"Pact of the Chain");
add("Book of Ancient Secrets|Aspect of the Moon",3,"Pact of the Tome");
add("Far Scribe",5,"Pact of the Tome");add("Gift of the Protectors",9,"Pact of the Tome");
add("Rebuke of the Talisman",3,"Pact of the Talisman");add("Protection of the Talisman",7,"Pact of the Talisman");add("Bond of the Talisman",12,"Pact of the Talisman");
export function isInvocation(doc){return doc?.type==="feat"&&(/eldritch.?invocation/i.test(String(doc.system?.type?.subtype??""))||rules.has(clean(doc.name))||/^eldritch invocation\s*[:–—-]/i.test(doc.name));}
export function invocationEligible(doc,actor,rank){
 if(!isInvocation(doc)||doc.system?.source?.rules==="2024"||!Number.isFinite(rank)||rank<2)return false;
 const rule=rules.get(clean(doc.name)),sys=doc.system??{};
 const description=String(sys.description?.value??"").replace(/<\/(?:p|div|li)>/gi,"\n").replace(/<[^>]*>/g," ").replace(/&nbsp;/gi," ").replace(/&rsquo;/gi,"'");
 const prereq=String(sys.requirements??"")+" "+(description.match(/prerequisites?\s*:?\s*([^\n]*)/i)?.[1]??"");
 const levels=[...prereq.matchAll(/\b(\d+)(?:st|nd|rd|th)?[-\s]+level\b|\b(?:warlock|level)\s+(\d+)\b/gi)].map(m=>Number(m[1]??m[2]));
 if(rank<Math.max(2,rule?.rank??0,Number(sys.prerequisites?.level)||0,...levels))return false;
 if(!rule&&!sys.prerequisites?.level&&!prereq.trim())return false;
 const owned=new Set(Array.from(actor?.items??[]).map(i=>clean(i.name)));
 const pact=rule?.pact||prereq.match(/pact of the (?:blade|chain|tome|talisman)/i)?.[0];
 if(pact&&(rank<3||!owned.has(clean(pact))))return false;
 const cantrip=rule?.cantrip||(/eldritch blast cantrip/i.test(prereq)?"Eldritch Blast":"");
 if(cantrip&&!owned.has(clean(cantrip)))return false;
 if(/hex spell/i.test(prereq)||["maddeninghex","relentlesshex"].includes(clean(doc.name))){if(!owned.has("hex")&&!owned.has("hexbladescurse")&&!owned.has("signofillomen"))return false;}
 return !owned.has(clean(doc.name));
}
export function invocationChoice(flow,title){return /eldritch.?invocation/i.test(String(flow?.advancement?.configuration?.restriction?.subtype??"")+" "+String(title??"")+" "+String(flow?.item?.name??""));}
export function advancementRank(context,flowLevel){const n=Number(flowLevel);return context?Math.min(context.rank,n>0?n:context.rank):n;}
export function spellChoiceWithinRank({level,rank,max,restriction="",title="",parent="",classKey=""}){
 if(!Number.isInteger(level)||level<0||level>9)return false;
 const name=title+" "+parent;
 if(/mystic arcanum/i.test(name)&&classKey==="warlock")return [11,13,15,17].includes(rank)&&level===6+(rank-11)/2;
 if(/eldritch invocation|book of ancient secrets|pact of the tome|ritual|signature spells|spell mastery|domain spell|circle spell|expanded spell|always.prepared|bonus spell/i.test(name))return true;
 if(/cantrip/i.test(title)||restriction==="0")return level===0;
 if(restriction==="availableNoCantrips"&&level===0)return false;
 return level<=max;
}
