import {dragonDamage} from "./material-families.mjs";
// Edible material profiles are deterministic and portable; they do not depend on a live actor.
const TIERS=["common","uncommon","rare","epic","legendary","mythic"];
const abilityNames={str:"Strength",dex:"Dexterity",con:"Constitution",int:"Intelligence",wis:"Wisdom",cha:"Charisma"};
const primary={aberration:"int",beast:"str",celestial:"cha",dragon:"con",fey:"wis",fiend:"cha",giant:"str",humanoid:"con",monstrosity:"dex",ooze:"con",plant:"wis",undead:"con",elemental:"dex",construct:"con"};
const resistance={aberration:"psychic",celestial:"radiant",fiend:"fire",ooze:"acid",plant:"poison",undead:"necrotic"};
const edibleNames={plant:"Edible Tissue",ooze:"Edible Gel"};
export function edibleProfile(info,profile={}){
 const p={...profile},type=info.type,name=String(info.name??"");
 const inorganic=["construct","elemental"].includes(type)||/\b(?:ghost|specter|wraith|will-o'-wisp|shadow|banshee|flameskull|skeleton|demilich|poltergeist|helmed horror|animated armor|flying sword)\b/i.test(name);
 if(inorganic){for(const k of ["meat","liver","organ","blood"])delete p[k];return p;}
 if(type&&primary[type]&&!Object.prototype.hasOwnProperty.call(p,"meat"))p.meat={quantity:type==="giant"||type==="dragon"?4:type==="beast"?2:1};
 if(["beast","dragon","giant","monstrosity","fiend","humanoid","celestial"].includes(type)&&!/\b(spider|drider|scorpion|centipede|insect|beetle|swarm)\b/i.test(name)&&!Object.hasOwn(p,"liver"))p.liver={quantity:1,chance:45};
 return p;
}
export function edibleMaterial(material){
 if(!material?.origin||!(material.tags??[]).some(t=>t==="meat"||t==="edible"||t==="food"))return material;
 const type=material.creatureType,name=material.origin,tier=Math.max(0,TIERS.indexOf(material.rarity),Number(material.potencyTier)||0);
 const m={...material,tags:[...new Set([...material.tags,"food","organic","edible"])]};
 if(edibleNames[type]&&(m.baseId==="meat"||!m.baseId)){m.name=name+" "+edibleNames[type];if(type==="plant")m.tags=[...new Set([...m.tags,"botanical","plant"])];if(type==="ooze")m.tags=[...new Set([...m.tags,"gel","reagent"])];}
 if(m.customProperties)return m;
 if(!tier){delete m.foodBonuses;return m;}
 let stat=primary[type]??"con",damage=resistance[type],secondary="speed";
 if(type==="dragon"){
  damage=dragonDamage(name);
 }else if(/\b(spider|drider|scorpion|centipede|wyvern|snake|serpent|basilisk)\b/i.test(name)){stat="dex";damage="poison";}
 else if(/\b(troll|hydra|ogre|bear|boar|minotaur)\b/i.test(name)){stat="con";secondary="hp";}
 else if(/\b(wolf|cat|panther|tiger|lion|displacer beast|raptor)\b/i.test(name)){stat="dex";secondary="speed";}
 else if(/\b(mind flayer|beholder|intellect devourer)\b/i.test(name)){stat="int";damage="psychic";}
 else if(/\b(frost|ice|winter)\b/i.test(name))damage="cold";
 else if(/\b(fire|flame|magma|hell)\b/i.test(name))damage="fire";
 else if(type==="giant"||type==="humanoid")secondary="hp";
 else if(type==="fey")secondary="wis";
 const bonuses=[type==="dragon"&&tier>=3?{kind:"advantage:con",value:1,label:"Advantage on Constitution saving throws",source:name,minutes:60}:{kind:"save:"+stat,value:tier,label:"+"+tier+" to "+abilityNames[stat]+" saving throws",source:name,minutes:60}];
 if(tier>=3){
  if(damage)bonuses.push({kind:"resist:"+damage,value:1,label:"Resistance to "+damage+" damage",source:name,minutes:10*(tier-2)});
  else if(secondary==="hp")bonuses.push({kind:"hp",value:2*tier,label:"+"+2*tier+" temporary HP",source:name});
  else if(secondary==="wis")bonuses.push({kind:"check:wis",value:tier-2,label:"+"+(tier-2)+" to Wisdom ability checks",source:name,minutes:60});
  else bonuses.push({kind:"speed",value:5*(tier-2),label:"+"+5*(tier-2)+" ft walking speed",source:name,minutes:60});
 }
 m.foodBonuses=bonuses;return m;
}
export function ingredientBonusText(material){return (edibleMaterial(material)?.foodBonuses??[]).map(b=>b.label+(b.minutes?" for "+b.minutes+" minutes":"")).join("; ");}
export function mealIngredientBonuses(inputs=[],durationScale=1,fortify=false){
 const strongest=new Map();
 for(const material of inputs)for(const b of edibleMaterial(material)?.foodBonuses??[]){
  const old=strongest.get(b.kind);if(!old||b.value>old.value||b.value===old.value&&(b.minutes??0)>(old.minutes??0))strongest.set(b.kind,b);
 }
 return [...strongest.values()].sort((a,b)=>a.kind.localeCompare(b.kind)).map(b=>{
  const value=fortify&&b.kind!=="hp"&&!b.kind.startsWith("resist:")&&!b.kind.startsWith("advantage:")?b.value*2:b.value;
  let label=b.label;if(value!==b.value)label=label.replace(/^\+\d+/,"+"+value);
  return {...b,value,label,...(b.minutes?{minutes:Math.round(b.minutes*durationScale*(fortify?2:1)*100)/100}:{})};
 });
}
export function ingredientEffect(b){
 if(b.kind.startsWith("advantage:"))return {key:"system.abilities."+b.kind.split(":")[1]+".save.roll.mode",mode:2,value:"1",priority:20};
 if(b.kind.startsWith("save:"))return {key:"system.abilities."+b.kind.split(":")[1]+".save.roll.bonus",mode:2,value:String(b.value),priority:20};
 if(b.kind.startsWith("check:"))return {key:"system.abilities."+b.kind.split(":")[1]+".check.roll.bonus",mode:2,value:String(b.value),priority:20};
 if(b.kind.startsWith("resist:"))return {key:"system.traits.dr.value",mode:2,value:b.kind.split(":")[1],priority:20};
 if(b.kind==="speed")return {key:"system.attributes.movement.walk",mode:2,value:String(b.value),priority:20};
 return null;
}
