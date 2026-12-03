// Fighter progression data. Tree prerequisites and level gates are campaign rules.
const feats=[
 ["Athlete","base","Conditioning",4,[],null,"Increase Strength or Dexterity by 1 (maximum 20). Standing from prone costs 5 feet of movement; climbing does not cost extra movement; a running jump needs only 5 feet of movement beforehand."],
 ["Grappler","base","Conditioning",4,[],{str:13},"Advantage on attacks against creatures you grapple. As an action, attempt another grapple check to pin a creature you grapple; success restrains both of you until the grapple ends."],
 ["Tavern Brawler","base","Conditioning",4,[],null,"Increase Strength or Constitution by 1 (maximum 20). Gain proficiency with improvised weapons; unarmed strikes deal 1d4 damage. After hitting with an unarmed strike or improvised weapon on your turn, you can attempt a grapple as a bonus action."],
 ["Tough","base","Endurance",4,[],null,"Your hit point maximum increases by twice your character level, and by 2 whenever you gain a level."],
 ["Durable","base","Endurance",4,[],null,"Increase Constitution by 1 (maximum 20). When rolling a Hit Die to regain HP, the minimum regained is twice your Constitution modifier (minimum 2)."],
 ["Alert","base","Awareness",4,[],null,"Gain +5 initiative. You cannot be surprised while conscious; unseen attackers do not gain advantage solely from being unseen by you."],
 ["Mobile","base","Awareness",4,[],null,"Increase speed by 10 feet. Difficult terrain costs no extra movement when you Dash. A creature you make a melee attack against cannot make opportunity attacks against you for the rest of that turn."],
 ["Lucky","base","Awareness",4,[],null,"Gain three luck points per long rest. Spend a point to roll an additional d20 for your attack, check or save, or for an attack against you, and choose the applicable result according to the 2014 Lucky rules."],
 ["Skilled","base","Training",4,[],null,"Gain proficiency in any combination of three skills or tools."],
 ["Resilient","base","Training",4,[],null,"Choose an ability. Increase it by 1 (maximum 20) and gain proficiency in its saving throws."],
 ["Martial Adept","base","Training",4,[],null,"Learn two Battle Master maneuvers and gain one d6 superiority die, recovered on a short or long rest. Save DC is 8 + proficiency bonus + Strength or Dexterity modifier."],
 ["Sharpshooter","Archery","Marksman",4,[],null,"Long range does not impose disadvantage on ranged weapon attacks; ignore half and three-quarters cover. Before a proficient ranged weapon attack, you may take −5 to hit for +10 damage."],
 ["Crossbow Expert","Archery","Marksman",4,[],null,"Ignore loading on proficient crossbows. Nearby hostile creatures do not impose disadvantage on ranged attacks. After using the Attack action with a one-handed weapon, you may attack with a held hand crossbow as a bonus action."],
 ["Great Weapon Master","Great Weapon Fighting","Slayer",4,[],null,"After a melee weapon critical hit or reducing a creature to 0 HP on your turn, you can make a melee weapon attack as a bonus action. Before a proficient heavy melee weapon attack, you may take −5 to hit for +10 damage."],
 ["Polearm Master","Great Weapon Fighting","Slayer",4,[],null,"After attacking only with a glaive, halberd, quarterstaff or spear using the Attack action, you can make a bonus-action attack with its opposite end (d4 bludgeoning). The listed polearms and pike also allow opportunity attacks when creatures enter their reach."],
 ["Savage Attacker","Great Weapon Fighting","Slayer",4,[],null,"Once per turn when rolling damage for a melee weapon attack, reroll the weapon's damage dice and use either total."],
 ["Defensive Duelist","Dueling","Duelist",4,[],{dex:13},"While wielding a proficient finesse weapon, use your reaction when hit by a melee attack to add your proficiency bonus to AC against that attack."],
 ["Dual Wielder","Two-Weapon Fighting","Blademaster",4,[],null,"Gain +1 AC while wielding a separate melee weapon in each hand. You can use two-weapon fighting with non-light one-handed melee weapons and draw or stow two such weapons together."],
 ["Heavy Armor Master","Defense","Vanguard",4,[],null,"Increase Strength by 1 (maximum 20). While wearing heavy armor, reduce bludgeoning, piercing and slashing damage from nonmagical weapons by 3."],
 ["Medium Armor Master","Defense","Vanguard",4,[],null,"Medium armor no longer imposes disadvantage on Stealth checks; its maximum Dexterity contribution to AC becomes +3 instead of +2."],
 ["Shield Master","Protection","Guardian",4,[],null,"When taking the Attack action, you can use a bonus action to shove a creature within 5 feet with your shield. Add the shield's AC bonus to Dexterity saves against effects targeting only you; use a reaction to take no damage on a successful Dexterity save against an effect that normally deals half."],
 ["Sentinel","Protection","Guardian",4,[],null,"A creature hit by your opportunity attack has speed 0 for the rest of the turn. Disengage does not prevent your opportunity attacks. When a creature within 5 feet attacks someone other than you who lacks this feat, you can use your reaction to make a melee weapon attack against it."]
];
// These are original Tower Saga follow-up talents, not published feats.
const advanced=[
 ["Battlefield Awareness","base","Awareness",2,[],"Once per short or long rest, when you roll initiative, you may add 1d4 to the result."],
 ["Steady Resolve","base","Endurance",2,[],"Once per short or long rest, when you fail a saving throw against being frightened, you may add 1d4 to the result."],
 ["Steady Aim","Archery","Marksman",2,[],"Once per short or long rest, when you miss with a ranged weapon attack, add 1d4 to the roll."],
 ["Heavy Impact","Great Weapon Fighting","Slayer",2,[],"Once per short or long rest, when you hit with a heavy melee weapon, you may add 1d4 to the damage."],
 ["Measured Strike","Dueling","Duelist",2,[],"Once per short or long rest, when you hit with a melee weapon held in one hand while holding no other weapon, add 1d4 to its damage."],
 ["Twin Precision","Two-Weapon Fighting","Blademaster",2,[],"Once per short or long rest, when you miss with your two-weapon fighting bonus-action attack, add 1d4 to the attack roll."],
 ["Brace","Defense","Vanguard",2,[],"Once per short or long rest, when you take damage while wearing armor, use your reaction to reduce that damage by 1d4."],
 ["Shield Interpose","Protection","Guardian",2,[],"Once per short or long rest, when an ally within 5 feet is hit by an attack, use your reaction while wielding a shield to reduce the damage by 1d4."],
 ["Precision Follow-up","Archery","Marksman",8,["Sharpshooter"],"Once per short or long rest, after missing with a ranged weapon attack, add 1d6 to the attack roll, potentially turning it into a hit."],
 ["Devastating Follow-up","Great Weapon Fighting","Slayer",8,["Great Weapon Master"],"Once per short or long rest, when you hit with a heavy melee weapon, add one weapon damage die to the damage."],
 ["Riposte","Dueling","Duelist",8,["Defensive Duelist"],"Once per short or long rest, when a creature misses you with a melee attack, use your reaction to make a melee weapon attack against it."],
 ["Twin Assault","Two-Weapon Fighting","Blademaster",8,["Dual Wielder"],"Once per short or long rest, when you hit with your two-weapon fighting bonus-action attack, add one weapon damage die."],
 ["Unyielding Guard","Defense","Vanguard",8,["Heavy Armor Master"],"Once per short or long rest, when you take damage while wearing armor, use your reaction to reduce that damage by 1d10 + your Constitution modifier (minimum 1)."],
 ["Interception","Protection","Guardian",8,["Shield Master"],"Once per short or long rest, when an ally within 5 feet is hit by an attack, use your reaction while wielding a shield to reduce the damage by 1d10 + your proficiency bonus."]
];
const slug=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,"-");
export async function buildFeats(actor,tree){
 const imported=new Map();
 for(const pack of game.packs.filter(p=>p.documentName==="Item"&&(p.collection==="dnd5e.classfeatures"||/ddb-feats$/.test(p.collection)))){
 try{for(const d of await pack.getDocuments()){if(d.type==="feat"&&d.system.source?.rules==="2014"&&d.system.type?.value==="feat")imported.set(d.name.toLowerCase(),d);}}catch(e){console.warn("The System | feat catalog",e);}
 }
 for(const [name,style,branch,level,requires,ability,description] of [...feats,...advanced.map(([n,s,b,l,r,d])=>[n,s,b,l,r,null,d])]){
 const custom=advanced.some(x=>x[0]===name);
 const source=!custom?imported.get(name.toLowerCase()):null;
 const id="fighter:"+slug(name);
 const styleNode=tree.nodes.find(n=>n.group==="style"&&n.name.replace(/^Fighting Style\s*[:–-]\s*/i,"")===style);
 if(style!=="base"&&!styleNode)throw Error("Missing fighting style: "+style);
 const prerequisites=[...(styleNode?[styleNode.uuid]:[]),...requires.map(n=>"fighter:"+slug(n))];
 const node={uuid:id,sourceUuid:source?.uuid,name,img:source?.img??"icons/svg/sword.svg",branch,level,cost:1,group:style==="base"?"general":"branch",line:style==="base"?"Base":style,prerequisites,ability,description,custom,manual:!source};
 const index=tree.nodes.findIndex(n=>n.uuid===id);
 if(index>=0)tree.nodes[index]=node;else tree.nodes.push(node);
 if(actor.items.some(i=>i.getFlag("the-system","talentId")===id||i.name===name)&&!tree.learned.includes(id))tree.learned.push(id);
 }
 return tree;
}
export async function talentData(node){
 if(node.sourceUuid){const d=await fromUuid(node.sourceUuid);if(d)return d.toObject();}
 return {name:node.name,type:"feat",img:node.img,system:{identifier:slug(node.name),description:{value:"<p>"+node.description+"</p>"},source:{rules:"2014",custom:node.custom?"The Tower Saga":"2014 feat reference"},type:{value:"feat",subtype:""},...(node.custom?{uses:{max:"1",spent:0,recovery:[{period:"sr",type:"recoverAll"}]}}:{})},flags:{"the-system":{talentId:node.uuid}}};
}
