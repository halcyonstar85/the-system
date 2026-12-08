import {MATERIAL_FAMILIES,materialFamilies} from "./material-families.mjs";
import {ingredientBonusText} from "./edible-materials.mjs";
import {materialLevel,materialLevelLabel} from "./harvesting-foundation.mjs";
import {normalizeRarity,RARITY_COLORS} from "./item-rarity-frame.mjs";
const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const title=x=>String(x??"").replace(/^./,c=>c.toUpperCase());
export function materialKnowledgeKey(id,m){return id?JSON.stringify([String(id),normalizeRarity(m?.rarity)||"common"]):"";}
export function knowsMaterialProperties(state,id,m){const key=materialKnowledgeKey(id,m);return !!key&&Array.isArray(state?.knownMaterialProperties)&&state.knownMaterialProperties.includes(key);}
export function learnMaterialProperties(state,id,m){const key=materialKnowledgeKey(id,m);if(!key||!materialBonuses(m).length)return false;const keys=Array.isArray(state.knownMaterialProperties)?state.knownMaterialProperties:[];if(keys.includes(key))return false;state.knownMaterialProperties=[...keys,key];return true;}
const useNames={weapon:"Weapons",armor:"Armor",alchemy:"Alchemy",enchanting:"Enchanting",crafting:"Crafting",cooking:"Cooking",accessory:"Accessories"};
// Determine whether a secret exists before testing character knowledge.
export function materialBonuses(m){
 const bonuses=[];
 for(const p of m?.craftProperties??[])if(p.label?.trim())bonuses.push({use:useNames[p.use]??title(p.use),label:p.label});
 const food=ingredientBonusText(m);if(food)for(const label of food.split("; ").filter(x=>x.trim()))bonuses.push({use:"Cooking",label});
 if(m?.rune&&m.description?.trim())bonuses.push({use:"Enchanting",label:m.description});
 return bonuses;
}
export function componentDescription(rarity){
 const r=normalizeRarity(rarity)||"common";
 return (/^[aeiou]/i.test(r)?"An ":"A ")+r+" component.";
}
export function materialInfo(id,m,state,professions=[]){
 const properties=materialBonuses(m),hasProperties=properties.length>0,known=hasProperties&&knowsMaterialProperties(state,id,m),rarity=normalizeRarity(m?.rarity)||"common";
 return {name:m?.name??"Material",rarity,color:RARITY_COLORS[rarity],level:materialLevelLabel(materialLevel(m)),families:materialFamilies(m).map(k=>MATERIAL_FAMILIES[k]),professions:[...new Set(professions)].sort(),hasProperties,known,bonuses:known?properties:[],description:hasProperties?"":componentDescription(rarity)};
}
export function materialPropertySummary(info){
 return !info.hasProperties?info.description:!info.known?"Properties unknown":info.bonuses.map(b=>b.label).join("; ");
}
export function materialInfoHTML(info,{heading=true}={}){
 const row=(label,value)=>'<div class="ts-material-tip-row"><span>'+esc(label)+'</span><div>'+value+'</div></div>';
 return '<div class="ts-material-tip" style="--material-rarity:'+info.color+'">'+(heading?'<strong class="ts-material-tip-name">'+esc(info.name)+'</strong>':"")+'<div class="ts-material-tip-meta"><b>'+esc(title(info.rarity))+'</b><span>Material Level '+esc(info.level)+'</span></div>'+row("Family",esc(info.families.join(" · ")||"Other Materials"))+row("Professions",esc(info.professions.join(" · ")||"No registered crafting uses"))+(info.hasProperties?'<div class="ts-material-tip-properties"><span>Properties</span>'+(!info.known?'<div class="ts-material-tip-unknown">? Unknown</div><small>Use this material in crafting to discover its properties.</small>':info.bonuses.map(b=>'<div class="ts-material-tip-bonus"><b>'+esc(b.use)+'</b><div>'+esc(b.label)+'</div></div>').join(""))+'</div>':'<div class="ts-material-tip-properties">'+esc(info.description??componentDescription(info.rarity))+'</div>')+'</div>';
}
