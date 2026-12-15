import {GIZZARD_BAIT_ID,GIZZARD_BAIT_DESCRIPTION} from "./gizzard-bait.mjs";
import {MATERIAL_FAMILIES,materialFamilies} from "./material-families.mjs";
import {ingredientBonusText} from "./edible-materials.mjs";
import {materialLevel,materialLevelLabel} from "./harvesting-foundation.mjs";
import {normalizeRarity,RARITY_COLORS} from "./item-rarity-frame.mjs";
const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const title=x=>String(x??"").replace(/^./,c=>c.toUpperCase());
export function materialKnowledgeKey(id,m){return id?JSON.stringify([String(id),normalizeRarity(m?.rarity)||"common"]):"";}
const keysOf=state=>Array.isArray(state?.knownMaterialProperties)?state.knownMaterialProperties:[];
const propertyKey=(id,m,b)=>JSON.stringify([String(id),normalizeRarity(m?.rarity)||"common","property",b.use,b.label]);
function propertyKnown(state,id,m,b){return !!id&&(keysOf(state).includes(materialKnowledgeKey(id,m))||keysOf(state).includes(propertyKey(id,m,b)));}
export function knowsMaterialProperties(state,id,m){const bonuses=materialBonuses(m);return !!id&&bonuses.length>0&&bonuses.every(b=>propertyKnown(state,id,m,b));}
export function isRawEdible(m){return !!m&&materialFamilies(m).includes("edible")&&!m.rune&&!(m.tags??[]).includes("bait");}
export function learnFirstMaterialProperty(state,id,m){
 if(!isRawEdible(m))return null;
 const b=materialBonuses(m)[0];if(!id||!b||propertyKnown(state,id,m,b))return null;
 state.knownMaterialProperties=[...keysOf(state),propertyKey(id,m,b)];return b;
}
export function learnMaterialProperties(state,id,m){const key=materialKnowledgeKey(id,m);if(!key||!materialBonuses(m).length)return false;const keys=Array.isArray(state.knownMaterialProperties)?state.knownMaterialProperties:[];if(keys.includes(key))return false;state.knownMaterialProperties=[...keys,key];return true;}
const useNames={weapon:"Weapons",armor:"Armor",alchemy:"Alchemy",enchanting:"Enchanting",crafting:"Crafting",cooking:"Cooking",accessory:"Accessories"};
// Determine whether a secret exists before testing character knowledge.
export function materialBonuses(m){
 const bonuses=[];
 const food=ingredientBonusText(m);if(food)for(const label of food.split("; ").filter(x=>x.trim()))bonuses.push({use:"Cooking",label});
 for(const p of m?.craftProperties??[])if(p.label?.trim())bonuses.push({use:useNames[p.use]??title(p.use),label:p.label});
 if(m?.rune&&m.description?.trim())bonuses.push({use:"Enchanting",label:m.description});
 return bonuses;
}
export function componentDescription(rarity){
 const r=normalizeRarity(rarity)||"common";
 return (/^[aeiou]/i.test(r)?"An ":"A ")+r+" component.";
}
export function materialInfo(id,m,state,professions=[],{revealAll=false}={}){
 const properties=materialBonuses(m),hasProperties=properties.length>0,known=hasProperties&&(revealAll||knowsMaterialProperties(state,id,m)),rarity=normalizeRarity(m?.rarity)||"common";
 const propertyRows=properties.map(b=>(revealAll||propertyKnown(state,id,m,b))?{known:true,...b}:{known:false});
 return {name:m?.name??"Material",rarity,color:RARITY_COLORS[rarity],level:materialLevelLabel(materialLevel(m)),families:materialFamilies(m).map(k=>MATERIAL_FAMILIES[k]),professions:[...new Set(professions)].sort(),hasProperties,known,propertyRows,bonuses:propertyRows.filter(b=>b.known).map(({use,label})=>({use,label})),description:hasProperties?"":id===GIZZARD_BAIT_ID?GIZZARD_BAIT_DESCRIPTION:componentDescription(rarity)};
}
export function materialPropertySummary(info){
 return !info.hasProperties?info.description:info.propertyRows.map(b=>b.known?b.label:"?").join("\n");
}
export function materialInfoHTML(info,{heading=true}={}){
 const row=(label,value)=>'<div class="ts-material-tip-row"><span>'+esc(label)+'</span><div>'+value+'</div></div>';
 return '<div class="ts-material-tip" style="--material-rarity:'+info.color+'">'+(heading?'<strong class="ts-material-tip-name">'+esc(info.name)+'</strong>':"")+'<div class="ts-material-tip-meta"><b>'+esc(title(info.rarity))+'</b><span>Material Level '+esc(info.level)+'</span></div>'+row("Family",esc(info.families.join(" · ")||"Other Materials"))+row("Professions",esc(info.professions.join(" · ")||"No registered crafting uses"))+(info.hasProperties?'<div class="ts-material-tip-properties"><span>Properties</span>'+info.propertyRows.map(b=>b.known?'<div class="ts-material-tip-bonus ts-material-property-line">'+esc(b.label)+'</div>':'<div class="ts-material-tip-unknown ts-material-property-line">?</div>').join("")+'</div>':'<div class="ts-material-tip-properties">'+esc(info.description??componentDescription(info.rarity))+'</div>')+'</div>';
}
