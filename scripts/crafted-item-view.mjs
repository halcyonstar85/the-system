import {itemRarity} from "./item-rarity-frame.mjs";
import {RUNES} from "./runes.mjs";
import {runeIcon} from "./item-icons.mjs";
const ID="the-system";
const cap=v=>String(v??"").replace(/^./,c=>c.toUpperCase());
const arr=v=>typeof v==="string"?[v]:Array.isArray(v)?v:v?.values?[...v.values()]:Object.values(v??{});
const signed=v=>String(v).startsWith("-")?String(v):"+"+String(v).replace(/^\+/,"");
const nonzero=v=>String(v??"").trim()&&!/^0(?:\.0+)?$/.test(String(v).trim());
const propNames={amm:"Ammunition",fin:"Finesse",hvy:"Heavy",lgt:"Light",lod:"Loading",rch:"Reach",ret:"Returning",thr:"Thrown",two:"Two-handed",ver:"Versatile",mgc:"Magical",spc:"Special",sil:"Silvered",ada:"Adamantine",foc:"Focus"};
export function craftSignature(data,actor){
 if(!actor?.name)return data;
 data.flags??={};data.flags[ID]??={};
 data.flags[ID].craftedBy??={id:actor.id??actor.uuid??"",name:actor.name};
 return data;
}
export function damageFormula(part){
 if(!part)return "";
 let formula=part.custom?.enabled?String(part.custom.formula??""):part.number&& (part.denomination??part.denom)?part.number+"d"+(part.denomination??part.denom):"";
 if(!part.custom?.enabled&&nonzero(part.bonus)){const b=String(part.bonus).trim();formula+=(formula?(b.startsWith("-")?" - ":" + "):"")+ (formula?b.replace(/^[-+]/,"").trim():b);}
 if(!formula)return "";
 const types=arr(part.types).filter(Boolean).map(cap);
 return formula+(types.length?" "+types.join(" / "):"");
}
export function craftedItemView(item,isGM=false){
 const s=item?.system??{},f=item?.flags?.[ID]??{};
 if(!item||(!isGM&&s.identified===false))return null;
 if(!["weapon","equipment"].includes(item.type)&&!f.craftedRecipe&&!f.appliedRunes?.length&&!f.craftedBy&&!f.masterwork&&!f.inheritedProperties?.length)return null;
 const stats=[],bonuses=[],add=(list,label,value)=>{if(value!==undefined&&value!==null&&String(value).trim())list.push({label,value:String(value)});};
 if(f.craftBaseName)add(stats,"Original item",f.craftBaseName);
 if(item.type==="weapon"){
  add(stats,"Base damage",damageFormula(s.damage?.base));
  add(stats,"Versatile damage",damageFormula(s.damage?.versatile));
  const attacks=arr(s.activities).filter(a=>a?.type==="attack");
  const damageRows=new Map();
  for(const attack of attacks)for(const part of arr(attack.damage?.parts)){
   // dnd5e prepares an extra copy of the weapon's base damage for every attack
   // that includes it. The native marker, not matching dice or damage type,
   // distinguishes this copy from real bonus damage (including identical dice).
   if(part?.base===true)continue;
   const formula=damageFormula(part);if(!formula)continue;
   const replacement=attack.damage?.includeBase===false;
   const key=JSON.stringify([formula,replacement]);
   if(!damageRows.has(key))damageRows.set(key,{formula,replacement,names:new Set()});
   damageRows.get(key).names.add(attack.name??"Attack");
  }
  for(const {formula,replacement,names} of damageRows.values())add(stats,replacement?"Attack damage ("+[...names].join(", ")+")":attacks.length>1?"Additional damage ("+[...names].join(", ")+")":"Additional damage",formula);
  if(nonzero(s.magicalBonus))add(bonuses,"Attack & damage",signed(s.magicalBonus));
 }
 if(item.type==="equipment"){
  const armor=s.armor??{},shield=s.type?.value==="shield";
  if(Number(armor.value)>0){add(stats,shield?"Shield AC":"Base AC",shield?signed(armor.value):armor.value);
   if(!shield&&["light","medium","heavy"].includes(s.type?.value))add(stats,"Dexterity modifier",s.type.value==="heavy"||armor.dex===0?"None":armor.dex==null||s.type.value==="light"?"Full modifier":"Up to +"+armor.dex);
  }
  if(nonzero(armor.magicalBonus))add(bonuses,"AC bonus",signed(armor.magicalBonus));
  if(Number(s.strength)>0)add(stats,"Strength required",s.strength);
  if(s.stealth===true)add(stats,"Stealth","Disadvantage");
 }
 // Recognizable native passive modifiers; descriptions remain the authority for conditional effects.
 const effectKeys={"system.attributes.ac.bonus":"AC","system.rolls.ability.save.bonus":"Saving throws","system.bonuses.abilities.save":"Saving throws","system.rolls.ability.check.bonus":"Ability checks","system.bonuses.abilities.check":"Ability checks","system.bonuses.spell.dc":"Spell save DC","system.attributes.movement.speeds.walk":"Walking speed"};
 for(const effect of arr(item.effects)){
  if(effect?.disabled||effect?.transfer===false)continue;
  for(const change of arr(effect?.changes)){
   const key=change?.key,value=change?.value;
   if(Number(change?.mode)!==2||!nonzero(value))continue;
   if(effectKeys[key]){const label=effectKeys[key],formatted=signed(value);if(!bonuses.some(b=>b.label===label&&b.value===formatted))add(bonuses,label,formatted);}
   else if(key==="system.traits.dr.value"&&typeof value==="string")add(bonuses,"Resistance",cap(value));
  }
 }
 const range=s.range??{},dist=[range.value,range.long].filter(v=>Number(v)>0).join("/");
 if(dist)add(stats,"Range",dist+" "+(range.units??"ft"));
 const properties=arr(s.properties).filter(p=>propNames[p]).map(p=>propNames[p]);if(properties.length)add(stats,"Properties",properties.join(", "));
 if(s.attunement==="required")add(stats,"Attunement",s.attuned?"Attuned":"Required");
 else if(s.attunement==="optional")add(stats,"Attunement","Optional");
 if(Number(s.uses?.max)>0)add(stats,"Uses",Math.max(0,Number(s.uses.max)-Number(s.uses.spent??0))+"/"+s.uses.max);
 const weight=typeof s.weight==="object"?s.weight?.value:s.weight;
 if(Number(weight)>0)add(stats,"Weight",weight+" "+(s.weight?.units??"lb"));
 const runes=arr(f.appliedRunes).map(id=>{const r=RUNES[id];return r?{id,name:r.name,description:r.description,img:runeIcon(r.category),tier:r.tier}:null;}).filter(Boolean);
 for(const p of arr(f.inheritedProperties))if(p?.label)add(bonuses,"Material property",p.label);
 if(f.masterwork||f.masterworkPerk||f.refinedRuneMasterwork)add(bonuses,"Craftsmanship","Masterwork");
 return {rarity:itemRarity(item,isGM),stats,bonuses,runes,signature:typeof f.craftedBy==="string"?f.craftedBy:f.craftedBy?.name??""};
}
