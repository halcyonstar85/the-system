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
 if(!f.craftedRecipe&&!f.appliedRunes?.length&&!f.craftedBy&&!f.masterwork&&!f.inheritedProperties?.length)return null;
 const stats=[],bonuses=[],add=(list,label,value)=>{if(value!==undefined&&value!==null&&String(value).trim())list.push({label,value:String(value)});};
 if(item.type==="weapon"){
  add(stats,"Base damage",damageFormula(s.damage?.base));
  add(stats,"Versatile damage",damageFormula(s.damage?.versatile));
  const attacks=arr(s.activities).filter(a=>a?.type==="attack");
  const damageRows=new Map();
  for(const attack of attacks)for(const part of arr(attack.damage?.parts)){
   const formula=damageFormula(part);if(!formula)continue;if(attack.damage?.includeBase===false&&formula===damageFormula(s.damage?.base))continue;
   if(!damageRows.has(formula))damageRows.set(formula,new Set());
   damageRows.get(formula).add(attack.name??"Attack");
  }
  for(const [formula,names] of damageRows)add(stats,attacks.length>1?"Additional damage ("+[...names].join(", ")+")":"Additional damage",formula);
  if(nonzero(s.magicalBonus))add(bonuses,"Attack & damage",signed(s.magicalBonus));
 }
 if(item.type==="equipment"&&Number(s.armor?.value)>0){
  add(stats,"Base AC",s.armor.value);
  if(s.armor.dex!==null&&s.armor.dex!==undefined)add(stats,"Dexterity modifier",s.armor.dex===0?"None":"Up to +"+s.armor.dex);
  if(nonzero(s.armor.magicalBonus))add(bonuses,"AC bonus",signed(s.armor.magicalBonus));
 }
 const range=s.range??{},dist=[range.value,range.long].filter(v=>Number(v)>0).join("/");
 if(dist)add(stats,"Range",dist+" "+(range.units??"ft"));
 const properties=arr(s.properties).filter(p=>propNames[p]).map(p=>propNames[p]);if(properties.length)add(stats,"Properties",properties.join(", "));
 if(s.attunement==="required")add(stats,"Attunement","Required");
 if(Number(s.uses?.max)>0)add(stats,"Uses",Math.max(0,Number(s.uses.max)-Number(s.uses.spent??0))+"/"+s.uses.max);
 const weight=typeof s.weight==="object"?s.weight?.value:s.weight;
 if(Number(weight)>0)add(stats,"Weight",weight+" "+(s.weight?.units??"lb"));
 const runes=arr(f.appliedRunes).map(id=>{const r=RUNES[id];return r?{id,name:r.name,description:r.description,img:runeIcon(r.category),tier:r.tier}:null;}).filter(Boolean);
 for(const p of arr(f.inheritedProperties))if(p?.label)add(bonuses,"Material property",p.label);
 if(f.masterwork||f.masterworkPerk||f.refinedRuneMasterwork)add(bonuses,"Craftsmanship","Masterwork");
 return {rarity:itemRarity(item,isGM),stats,bonuses,runes,signature:typeof f.craftedBy==="string"?f.craftedBy:f.craftedBy?.name??""};
}
