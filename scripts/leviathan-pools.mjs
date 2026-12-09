// Leviathan Pools are finite shared fishing nodes. Use the installed bestiary
// and table entries; never copy purchased stat blocks into this module.
export const LEVIATHAN_ART="modules/the-system/assets/professions/leviathan-pool.svg";
export const NORMAL_FISH_ART="modules/the-system/assets/professions/fishing-marker.webp";
export const bossCRTarget=levels=>{const n=Number(String(levels).match(/\d+$/)?.[0]);return n>=20?18:n>=16?12:n>=10?7:3;};
export function rankPoolBosses(actors,localUuids,target){
 return [...actors].filter(a=>Number.isFinite(a.cr)&&a.cr>0).sort((a,b)=>{
  const score=x=>Math.abs(x.cr-target)+(localUuids.has(x.uuid)?0:2);
  return score(a)-score(b)||b.cr-a.cr||a.name.localeCompare(b.name);
 });
}
export function poolCombatChance(spot){return spot?.leviathan===true?Math.max(0,Math.min(100,Number(spot.combatChance??25)||0)):0;}
export function pickCombatRow(entries,total){
 let n=Number(total);for(const entry of entries){n-=entry.weight;if(n<=0)return entry.row;}return entries.at(-1)?.row??null;
}
export const bossSpawnKey=(sceneId,nodeId)=>"leviathan-"+sceneId+"-"+nodeId;
export async function poolBossOptions(localUuids,target){
 const pack=game.packs.get("io-wsd-fishing.io-wsd-fishing-bestiary");
 if(!pack)throw Error("Purchased fishing bestiary unavailable.");
 const actors=await pack.getDocuments();
 return rankPoolBosses(actors.filter(a=>a.type==="npc").map(a=>({uuid:a.uuid,name:a.name,cr:Number(a.system.details?.cr??NaN)})),new Set(localUuids),target);
}
