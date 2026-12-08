// Rank difficulty for botanical gathering, independent of material rarity/CR.
export function botanicalDC(node,rank,talents={}){
 const gap=Math.max(0,Number(node.rank??1)-Number(rank));if(!gap)return 0;
 const base=gap<=3?10+5*gap:35+5*(gap-4);
 const rare=["rare","epic","legendary","mythic"].includes(node.definition?.rarity);
 return base-(talents["2-1"]?2:0)-(talents["2-2"]&&rare?3:0);
}
export function botanicalYield(node,rank,talents={},total=null,rng=Math.random){
 const dc=botanicalDC(node,rank,talents),min=Number(node.minimum??node.quantity??1),max=Number(node.maximum??node.quantity??min);
 if(dc){if(total==null||!Number.isFinite(total))return {dc,quantity:0,cancelled:true};return {dc,total,quantity:total>=dc?min:0};}
 return {dc:0,quantity:Math.min(100,min+Math.floor(rng()*(max-min+1))+(talents["2-0"]?1:0)+(talents["2-3"]?1:0)+(talents.capstone&&node.definition?1:0))};
}
