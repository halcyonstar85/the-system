import {harvestRank} from "./harvesting-talents.mjs";
// Existing botanical node ranks remain 1–10; higher Harvesting ranks unlock talents.
export function botanicalDC(node,rank,talents={}){
 const gap=Math.max(0,Number(node.rank??1)-Number(rank));if(!gap)return 0;
 const base=gap<=3?10+5*gap:35+5*(gap-4);
 return Math.max(1,base-harvestRank(talents,"2-1"));
}
export function botanicalYield(node,rank,talents={},total=null,rng=Math.random){
 const dc=botanicalDC(node,rank,talents),min=Number(node.minimum??node.quantity??1),max=Number(node.maximum??node.quantity??min);
 const bonus=harvestRank(talents,"2-0")+harvestRank(talents,"2-3")+(node.definition?harvestRank(talents,"capstone"):0);
 if(dc){if(total==null||!Number.isFinite(total))return {dc,quantity:0,cancelled:true};return {dc,total,quantity:total>=dc?Math.min(100,min+bonus):0};}
 return {dc:0,quantity:Math.min(100,min+Math.floor(rng()*(max-min+1))+bonus)};
}
export function preserveBotanicalAttempt(talents,quantity,rng=Math.random){const chance=5*harvestRank(talents,"2-2");return quantity>0&&chance>0&&rng()*100<chance;}
