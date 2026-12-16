import {isFreshStart} from "./fresh-start.mjs";
// Ordinary backgrounds retain two skills and two tool/language choices.
export const BACKGROUND_SLOTS=[{key:"skill1",label:"Skill proficiency 1",kind:"skills"},{key:"skill2",label:"Skill proficiency 2",kind:"skills"},{key:"extra1",label:"Tool proficiency or language 1",kind:"extra"},{key:"extra2",label:"Tool proficiency or language 2",kind:"extra"}];
export const backgroundSlots=id=>isFreshStart(id)?BACKGROUND_SLOTS.filter(s=>s.key!=="extra2"):BACKGROUND_SLOTS;
export function traitIdentity(key){const parts=String(key??"").split(":");const kind=({tools:"tool",skill:"skills",language:"languages"})[parts[0]]??parts[0];return kind+":"+parts.at(-1).toLowerCase();}
export function backgroundChoiceOptions(slot,options,selected={},known=[]){
 const used=new Set([...known,...Object.entries(selected).filter(([k])=>k!==slot.key).map(([,v])=>v)].filter(Boolean).map(traitIdentity));
 return (options[slot.kind]??[]).filter(o=>!used.has(traitIdentity(o.value)));
}
export function missingBackgroundChoices(options,selected={},known=[],id){
 return backgroundSlots(id).filter(slot=>!backgroundChoiceOptions(slot,options,selected,known).some(o=>o.value===selected[slot.key]));
}
export function validBackgroundChoices(options,selected={},known=[],id){
 return missingBackgroundChoices(options,selected,known,id).length===0;
}
export function randomBackgroundChoices(options,known=[],rng=Math.random,id){
 const selected={};for(const slot of backgroundSlots(id)){const pool=backgroundChoiceOptions(slot,options,selected,known);if(pool.length)selected[slot.key]=pool[Math.min(pool.length-1,Math.floor(rng()*pool.length))].value;}
 return selected;
}
export function fixedBackgroundConflicts(data){
 return Object.values(data?.system?.advancement??{}).filter(a=>a.type==="Trait"&&Number(a.level??0)<=1).flatMap(a=>Array.from(a.configuration?.grants??[])).filter(k=>/^(skills|tool|languages):/.test(k)&&!k.includes("*")&&!k.endsWith(":ALL"));
}
export function preferredBackgroundChoices(selected={},pool=[]){
 const kinds=new Set(Array.from(pool,k=>String(k).split(":")[0]));
 return BACKGROUND_SLOTS.filter(slot=>slot.kind==="skills"?kinds.has("skills"):kinds.has("tool")||kinds.has("languages")).map(slot=>selected[slot.key]).filter(Boolean);
}
