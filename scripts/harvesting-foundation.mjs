import {professionRecipeRank} from "./profession-rank-band.mjs";
export function migrateHarvesting(s){
 const p=s.learned?.harvesting;if(!p||p.harvestingRevision===2)return s;
 // Old boolean talents do not map one-to-one to the new forked tree. Refund all points.
 if(Object.values(p.talents??{}).some(Boolean))p.legacyHarvestingTalents={...p.talents};
 p.talents={};p.harvestingRevision=2;return s;
}
export function legacyBotanyTalent(key){return /^3-[0-3]$/.test(key??"")?"2-"+key.slice(2):undefined;}
export const MATERIAL_LEVELS={common:0,uncommon:3,rare:6,epic:10,legendary:16,mythic:24};
export const MATERIAL_TIERS=Object.freeze(Object.keys(MATERIAL_LEVELS));
const rarityThresholds=Object.entries(MATERIAL_LEVELS).reverse();
export function rarityForMaterialLevel(level){const n=Number(level);return rarityThresholds.find(([,min])=>n>=min)?.[0]??"common";}
// Material-level bands use the full fifty-rank profession curve.
const RANK_THRESHOLDS=[0,3,5,6,8,10,13,16,20,24];
export function rankForMaterialLevel(level){const n=Number(level);for(let i=RANK_THRESHOLDS.length-1;i>0;i--)if(n>=RANK_THRESHOLDS[i])return professionRecipeRank(i+1);return 1;}
const legacyRanks={common:1,uncommon:2,rare:4,epic:6,legendary:8,mythic:10};
// Migrate on read: do not replace tile IDs, material definitions or harvest claims.
export function normalizeBotanicalRank(node){
 if(!node?.definition)return node;
 const level=materialLevel(node.definition),oldDefault=legacyRanks[node.definition.rarity]??1,stored=Number(node.rank),explicit=node.version>=2?node.settings?.rankOverride:(Number.isInteger(stored)&&stored!==oldDefault?stored:null);
 const override=explicit!=null&&Number.isInteger(Number(explicit))&&Number(explicit)>=1&&Number(explicit)<=50?(node.version>=3||Number(explicit)>10?Number(explicit):professionRecipeRank(explicit)):null;
 const rank=override??rankForMaterialLevel(level);
 if(node.version>=3&&node.rank===rank&&node.settings?.rankOverride===override)return node;
 return {...node,version:3,rank,settings:{...node.settings,rankOverride:override}};
}
export function parseMaterialLevel(value){
 const raw=String(value??"").trim(),fraction=raw.match(/^(\d+)\s*\/\s*(\d+)$/),level=fraction?Number(fraction[1])/Number(fraction[2]):Number(raw);
 if(!raw||!Number.isFinite(level)||level<0||level>100||(!Number.isInteger(level)&&![.125,.25,.5,.75].includes(level)))throw Error("Choose a material level from 0 to 100, including 1/8, 1/4, 1/2 and 3/4.");
 return level;
}
export function materialLevelLabel(level){return ({0.125:"1/8",0.25:"1/4",0.5:"1/2",0.75:"3/4"})[level]??String(level);}
export function materialLevel(m){const n=m?.materialLevel??m?.cr;if(n!=null&&n!==""&&Number.isFinite(Number(n)))return Math.max(0,Number(n));return MATERIAL_LEVELS[m?.rarity]??0;}
export function recipeMinimum(r){return Math.max(0,Number(r?.minimumMaterialLevel??0)||0);}
export function qualityEligible(r,key,m){return !!m&&((m.tags??[]).includes("container")||key==="solvent"||key==="coal"||materialLevel(m)>=recipeMinimum(r));}
