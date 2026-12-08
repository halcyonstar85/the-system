import {MATERIAL_FAMILIES,materialFamilies} from "./material-families.mjs";
import {ingredientBonusText} from "./edible-materials.mjs";
import {materialLevel,materialLevelLabel} from "./harvesting-foundation.mjs";
import {normalizeRarity,RARITY_COLORS} from "./item-rarity-frame.mjs";
const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const title=x=>String(x??"").replace(/^./,c=>c.toUpperCase());
export function materialKnowledgeKey(id,m){return id?JSON.stringify([String(id),normalizeRarity(m?.rarity)||"common"]):"";}
export function knowsMaterialProperties(state,id,m){const key=materialKnowledgeKey(id,m);return !!key&&Array.isArray(state?.knownMaterialProperties)&&state.knownMaterialProperties.includes(key);}
export function learnMaterialProperties(state,id,m){const key=materialKnowledgeKey(id,m);if(!key)return false;const keys=Array.isArray(state.knownMaterialProperties)?state.knownMaterialProperties:[];if(keys.includes(key))return false;state.knownMaterialProperties=[...keys,key];return true;}
const useNames={weapon:"Weapons",armor:"Armor",alchemy:"Alchemy",enchanting:"Enchanting",crafting:"Crafting",cooking:"Cooking",accessory:"Accessories"};
export function materialInfo(id,m,state,professions=[]){
 const known=knowsMaterialProperties(state,id,m),rarity=normalizeRarity(m?.rarity)||"common",bonuses=[];
 if(known){for(const p of m?.craftProperties??[])if(p.label)bonuses.push({use:useNames[p.use]??title(p.use),label:p.label});
 const food=ingredientBonusText(m);if(food)for(const label of food.split("; "))bonuses.push({use:"Cooking",label});
 if(m?.rune&&m.description)bonuses.push({use:"Enchanting",label:m.description});}
 return {name:m?.name??"Material",rarity,color:RARITY_COLORS[rarity],level:materialLevelLabel(materialLevel(m)),families:materialFamilies(m).map(k=>MATERIAL_FAMILIES[k]),professions:[...new Set(professions)].sort(),known,bonuses};
}
export function materialInfoHTML(info,{heading=true}={}){
 const row=(label,value)=>'<div class="ts-material-tip-row"><span>'+esc(label)+'</span><div>'+value+'</div></div>';
 return '<div class="ts-material-tip" style="--material-rarity:'+info.color+'">'+(heading?'<strong class="ts-material-tip-name">'+esc(info.name)+'</strong>':"")+'<div class="ts-material-tip-meta"><b>'+esc(title(info.rarity))+'</b><span>Material Level '+esc(info.level)+'</span></div>'+row("Family",esc(info.families.join(" · ")||"Other Materials"))+row("Professions",esc(info.professions.join(" · ")||"No registered crafting uses"))+'<div class="ts-material-tip-properties"><span>Properties</span>'+(!info.known?'<div class="ts-material-tip-unknown">? Unknown</div><small>Use this material in crafting to discover its properties.</small>':info.bonuses.length?info.bonuses.map(b=>'<div class="ts-material-tip-bonus"><b>'+esc(b.use)+'</b><div>'+esc(b.label)+'</div></div>').join(""):'<div>No special bonuses</div>')+'</div></div>';
}
