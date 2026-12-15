import {PROFESSIONS,thresholdsFor,normalizeProfessionXP} from "./profession-data.mjs";
export function advancementMilestones(profession){
 const thresholds=thresholdsFor(profession);
 return [20,50].map((rank,n)=>({profession,rank,key:profession+":"+rank,threshold:thresholds[rank-1],label:n?"Legendary":"Expert"}));
}
export function advancementOptions(professions=PROFESSIONS){
 return Object.entries(professions).flatMap(([key,p])=>advancementMilestones(key).map(g=>({...g,name:p.name+" · "+g.label+" (Rank "+g.rank+")"})));
}
export function advancementBinding(value,professions=PROFESSIONS){
 if(!value)return null;
 return advancementOptions(professions).find(g=>g.key===(typeof value==="string"?value:value.profession+":"+value.rank))??null;
}
const matches=(q,g)=>q?.type==="profession"&&q.advancement?.profession===g.profession&&Number(q.advancement.rank)===g.rank;
export function completedAdvancement(q,g){
 return matches(q,g)&&(q.status==="completed"||q.status==="active"&&Array.isArray(q.objectives)&&q.objectives.length>0&&q.objectives.every(o=>o?.done===true));
}
export function nextAdvancementGate(profession,xp,quests={}){
 const earned=normalizeProfessionXP(xp);
 // Already earned ranks are grandfathered, not removed on migration.
 return advancementMilestones(profession).find(g=>earned<g.threshold&&!Object.values(quests??{}).some(q=>completedAdvancement(q,g)))??null;
}
export function pendingAdvancementGate(profession,xp,quests={}){
 const g=nextAdvancementGate(profession,xp,quests);
 return g&&normalizeProfessionXP(xp)>=g.threshold-1?g:null;
}
const contexts=new WeakMap();
export function bindAdvancementQuests(state,quests={}){
 contexts.set(state,quests??{});return state;
}
export function advancementXP(state,profession,requested){
 const p=state.learned?.[profession];if(!p)return 0;
 const before=normalizeProfessionXP(p.xp),gate=nextAdvancementGate(profession,before,contexts.get(state));
 const limit=gate?gate.threshold-1:thresholdsFor(profession).at(-1);
 const earned=Math.max(0,Math.min(normalizeProfessionXP(requested),limit-before));
 p.xp=before+earned;return earned;
}
export function pendingAdvancementOffers(state,quests={},templates={}){
 const result=[];
 for(const [profession,p] of Object.entries(state?.learned??{})){
  if(!p||typeof p!=="object")continue;
  const gate=pendingAdvancementGate(profession,p.xp,quests);
  if(!gate||Object.values(quests).some(q=>matches(q,gate)))continue;
  const candidates=Object.values(templates).filter(q=>matches(q,gate)&&q.objectives?.length&&!quests[q.id]);
  if(candidates.length===1)result.push(candidates[0]);
 }
 return result;
}

 // Deleted completed advancement quests retain credit independently of the visible log.
export function advancementQuestRecords(actor){
 const records={...(actor?.getFlag("the-system","quests")??{})};
 for(const [key,row] of Object.entries(actor?.getFlag("the-system","questAdvancementHistory")??{}))records["history:"+key]=row;
 return records;
}
