// Shared class tree derived from installed 2014 class advancements.
export const activeClass=a=>Object.values(a?.classes??{}).length===1?Object.values(a.classes)[0]:null;
const branchNames={
 Barbarian:["Ravager","Juggernaut","Brawler"],Bard:["Inspiration","Performance","Lore"],Cleric:["Restoration","Divine Wrath","Sanctuary"],Druid:["Primal Magic","Beast Mastery","Restoration"],Monk:["Striker","Body Mastery","Ki Mastery"],Paladin:["Crusader","Protector","Divine Healer"],Ranger:["Sharpshooter","Stalker","Survivalist"],Rogue:["Infiltrator","Skirmisher","Cutthroat"],Sorcerer:["Metamagic","Amplification","Efficiency"],Warlock:["Invocations","Pact Boons","Occult Knowledge"],Wizard:["Destruction","Control","Utility"],Artificer:["Infusions","Fabrication","Utility"]
};
const placeholders=/^(Primal Path|Bard College|Divine Domain|Druid Circle|Monastic Tradition|Sacred Oath|Ranger Archetype|Roguish Archetype|Sorcerous Origin|Otherworldly Patron|Arcane Tradition|Artificer Specialist)$/i;
// Preserve native grants that carry embedded advancements or are needed for baseline class operation.
const foundational=/^(Spellcasting|Pact Magic|Rage|Unarmored Defense|Martial Arts|Unarmed Strike|Sneak Attack|Expertise|Thieves. Cant|Druidic|Bardic Inspiration|Lay on Hands|Divine Sense|Favored Enemy|Natural Explorer|Ki|Font of Magic|Channel Divinity|Magical Secrets|Mystic Arcanum|Signature Spells|Spell Mastery|Fighting Style|Metamagic|Eldritch Invocations|Pact Boon)$/i;
const slug=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,"-");
const extras={
 Barbarian:[["Ferocious Swing","Ravager","When you hit with a melee weapon attack using Strength while raging, add 1d4 damage.","Rage"],["Iron Resolve","Juggernaut","When you take damage while raging, use your reaction to reduce it by 1d4.","Rage"],["Powerful Grip","Brawler","Add 1d4 to a Strength (Athletics) check made to grapple."]],
 Bard:[["Encouraging Verse","Inspiration","When an ally within 30 feet fails an ability check, use your reaction to add 1d4 to the roll."],["Captivating Performance","Performance","Add 1d4 to a Charisma (Performance) check."],["Quick Recall","Lore","Add 1d4 to an Intelligence ability check."]],
 Cleric:[["Restorative Touch","Restoration","When a spell you cast restores hit points to one creature, restore an additional 1d4 HP."],["Radiant Focus","Divine Wrath","When you deal radiant damage with a spell, add 1d4 damage to one target."],["Protective Prayer","Sanctuary","When an ally within 30 feet takes damage, use your reaction to reduce it by 1d4."]],
 Druid:[["Primal Focus","Primal Magic","When you damage a creature with a druid spell, add 1d4 damage to one target."],["Beast Instinct","Beast Mastery","Add 1d4 to a Wisdom (Animal Handling) or Perception check."],["Renewal","Restoration","When a spell you cast heals a creature, restore an additional 1d4 HP."]],
 Monk:[["Focused Strike","Striker","When you hit with an unarmed strike, add 1d4 damage."],["Balanced Stance","Body Mastery","Add 1d4 to a Dexterity (Acrobatics) check."],["Centered Mind","Ki Mastery","Add 1d4 to a Wisdom saving throw."]],
 Paladin:[["Resolute Strike","Crusader","When you hit with a melee weapon, add 1d4 damage."],["Interpose","Protector","When an ally within 5 feet is hit, use your reaction to reduce its damage by 1d4."],["Merciful Touch","Divine Healer","When you restore HP using Lay on Hands, restore an additional 1d4 HP.","Lay on Hands"]],
 Ranger:[["Patient Shot","Sharpshooter","When you miss a ranged weapon attack, add 1d4 to the attack roll."],["Silent Steps","Stalker","Add 1d4 to a Dexterity (Stealth) check."],["Trailcraft","Survivalist","Add 1d4 to a Wisdom (Survival) check."]],
 Rogue:[["Quiet Approach","Infiltrator","Add 1d4 to a Dexterity (Stealth) check."],["Nimble Escape","Skirmisher","Add 1d4 to a Dexterity (Acrobatics) check."],["Precise Strike","Cutthroat","When you deal Sneak Attack damage, add 1d4 damage.","Sneak Attack"]],
 Sorcerer:[["Arcane Intensity","Amplification","When you damage a creature with a spell, add 1d4 damage to one target."],["Steady Casting","Efficiency","Add 1d4 to a Constitution saving throw to maintain concentration."]],
 Warlock:[["Eldritch Focus","Occult Knowledge","When you damage a creature with a warlock spell, add 1d4 damage to one target."],["Forbidden Insight","Occult Knowledge","Add 1d4 to an Intelligence (Arcana) check."]],
 Wizard:[["Destructive Focus","Destruction","When you damage a creature with a wizard spell, add 1d4 damage to one target."],["Unbroken Focus","Control","Add 1d4 to a Constitution saving throw to maintain concentration."],["Studied Insight","Utility","Add 1d4 to an Intelligence (Arcana) check."]],
 Artificer:[["Workshop Insight","Fabrication","Add 1d4 to an ability check using a proficient tool."],["Careful Calibration","Utility","Add 1d4 to a Constitution saving throw to maintain concentration."]]
};
export async function classTree(actor,old=null){
 const cls=activeClass(actor);if(!cls)throw Error("Select a single-class character.");
 const source=actor.getFlag("the-system","class");const doc=source?await fromUuid(source):null;
 const data=(doc??cls).toObject(),name=cls.name, nodes=[],learned=[];
 const add=(n)=>{if(!nodes.some(x=>x.uuid===n.uuid))nodes.push(n);};
 for(const a of Object.values(data.system.advancement??{})){
 if(a.type==="ItemGrant")for(const e of a.configuration.items??[]){
 const d=await fromUuid(e.uuid);if(!d||d.type!=="feat"||placeholders.test(d.name))continue;
 const level=Number(a.level??1)||1;
 add({uuid:d.uuid,name:d.name,img:d.img,level,cost:level===1||foundational.test(d.name)||d.hasAdvancement?0:1,group:"core",line:"Base",prerequisites:[]});
 }
 if(a.type==="ItemChoice"&&a.configuration.type==="feat"){
 const title=a.name||a.title||"Class Options";
 const level=Math.min(...Object.keys(a.configuration.choices??{}).map(Number));
 if(!Number.isFinite(level))continue;
 for(const e of a.configuration.pool??[]){
 const d=await fromUuid(e.uuid);if(!d||d.type!=="feat")continue;
 // Keep native options and their native limits/selection effects; display as acquired or locked.
 const req=Number(d.system.prerequisites?.level??0)||0;
 add({uuid:d.uuid,name:d.name,img:d.img,level:Math.max(level,req),cost:0,group:"nativeChoice",line:title,prerequisites:[],nativeOnly:true});
 }
 }
 }
 for(const [title,line,description,requires] of extras[name]??[]){
 const parent=nodes.find(n=>n.name===requires);
 const uuid="fighter:"+slug(name)+"-"+slug(title);
 add({uuid,name:title,img:"icons/svg/sword.svg",level:2,cost:1,group:"branch",line,prerequisites:parent?[parent.uuid]:[],description:"Once per short or long rest: "+description,custom:true});
 const next=title+" Mastery";
 add({uuid:"fighter:"+slug(name)+"-"+slug(next),name:next,img:"icons/svg/upgrade.svg",level:8,cost:1,group:"branch",line,prerequisites:[uuid],description:"When using "+title+", roll 1d6 instead of 1d4.",custom:true,upgrade:true});
 }
 const pack=game.packs.get("dnd5e.classfeatures");
 if(pack){const feat=await pack.getDocuments();for(const d of feat.filter(d=>d.type==="feat"&&d.system.type?.value==="feat"&&d.system.source?.rules==="2014")){
 if(d.name!=="Grappler")continue;
 add({uuid:d.uuid,name:d.name,img:d.img,level:4,cost:1,group:"general",line:"Base",prerequisites:[],ability:{str:13}});
 }}
 // Small lines belong on the base canvas; preserve node IDs and prerequisite links.
 const counts=new Map();
 for(const n of nodes)if(n.line!=="Base")counts.set(n.line,(counts.get(n.line)??0)+1);
 for(const n of nodes)if(n.line!=="Base"&&(counts.get(n.line)??0)<=2){
 n.branch=n.line;n.line="Base";
 }
 for(const n of nodes)if(actor.items.some(i=>i.name===n.name||i.flags?.dnd5e?.sourceId===n.uuid||i.getFlag("the-system","talentId")===n.uuid)||old?.learned?.includes(n.uuid))learned.push(n.uuid);
 return {className:name,points:old?.points??Math.max(0,Number(cls.system.levels)-1),nodes,learned,economyVersion:2};
}
export function skipClassGrant(flow,cls,tree){
 if(flow.item.id!==cls.id||flow.advancement.toObject().type!=="ItemGrant")return false;
 const items=Array.from(flow.advancement.configuration.items??[]);
 return items.length>0&&items.every(e=>{const id=e.uuid.split(".").pop();return tree.nodes.some(n=>n.uuid.split(".").pop()===id&&n.cost>0&&n.group==="core");});
}
