export function migrateHarvesting(s){
 const p=s.learned?.harvesting;if(!p||p.harvestingRevision===1)return s;
 const old=p.talents??{},next={};
 for(const [from,to] of [[1,0],[4,1],[3,2]])for(let i=0;i<4;i++)if(old[from+"-"+i])next[to+"-"+i]=true;
 if(old.capstone&&[0,1,2].some(b=>[0,1,2,3].every(i=>next[b+"-"+i])))next.capstone=true;
 p.talents=next;p.harvestingRevision=1;return s;
}
export function legacyBotanyTalent(key){return /^3-[0-3]$/.test(key??"")?"2-"+key.slice(2):undefined;}
export const MATERIAL_LEVELS={common:0,uncommon:3,rare:6,epic:10,legendary:16,mythic:24};
export const MATERIAL_RANKS={common:1,uncommon:2,rare:4,epic:6,legendary:8,mythic:10};
export function rarityForMaterialLevel(level){return Object.keys(MATERIAL_LEVELS).reverse().find(k=>Number(level)>=MATERIAL_LEVELS[k])??"common";}
export function parseMaterialLevel(value){
 const raw=String(value??"").trim(),fraction=raw.match(/^(\d+)\s*\/\s*(\d+)$/),level=fraction?Number(fraction[1])/Number(fraction[2]):Number(raw);
 if(!raw||!Number.isFinite(level)||level<0||level>100||(!Number.isInteger(level)&&![.125,.25,.5,.75].includes(level)))throw Error("Choose a material level from 0 to 100, including 1/8, 1/4, 1/2 and 3/4.");
 return level;
}
export function materialLevelLabel(level){return ({0.125:"1/8",0.25:"1/4",0.5:"1/2",0.75:"3/4"})[level]??String(level);}
export function materialLevel(m){const n=m?.materialLevel??m?.cr;if(n!=null&&n!==""&&Number.isFinite(Number(n)))return Math.max(0,Number(n));return MATERIAL_LEVELS[m?.rarity]??0;}
export function recipeMinimum(r){return Math.max(0,Number(r?.rank??1)-1);}
export function qualityEligible(r,key,m){return !!m&&((m.tags??[]).includes("container")||key==="solvent"||key==="coal"||materialLevel(m)>=recipeMinimum(r));}
