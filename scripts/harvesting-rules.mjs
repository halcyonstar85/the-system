// Rank and talent bonuses are expressed as percentage points; each material rolls independently.
export const HARVEST_ODDS={common:[75,2],uncommon:[50,4],rare:[25,5],epic:[10,4],legendary:[3,3],mythic:[1,2]};
const bounded=(n,min,max)=>Math.min(max,Math.max(min,n));
export function harvestStats(material,rank,talents={},profile={}){
 const n=bounded(Math.floor(Number(rank)||1),1,10),rarity=material.rarity??"common",tags=material.tags??[],[base,step]=HARVEST_ODDS[rarity]??HARVEST_ODDS.common;
 const edible=tags.includes("edible")||tags.includes("meat")&&tags.includes("food");
 const unique=profile.unique??tags.includes("boss");
 const organic=tags.includes("organic"),hide=tags.includes("hide")||tags.includes("chitin"),essence=tags.includes("essence"),organ=tags.includes("venom")||organic&&!hide,rare=["rare","epic","legendary","mythic"].includes(rarity);
 let bonus=0,extra=0;
 if(organic&&talents["0-0"]){bonus+=10;extra++;}
 if(organ&&talents["0-1"])bonus+=10;
 if(organ&&rare&&talents["0-2"])bonus+=15;
 if(organic&&talents["0-3"])extra++;
 if(hide&&talents["1-0"]){bonus+=10;extra++;}
 if(hide&&rare&&talents["1-1"])bonus+=10;
 if(hide&&rare&&talents["1-2"])bonus+=15;
 if(hide&&talents["1-3"])extra++;
 if(essence&&talents["2-0"])bonus+=5;
 if(essence&&talents["2-1"])bonus+=10;
 if(essence&&rare&&talents["2-2"])bonus+=15;
 if(essence&&talents["2-3"])extra++;
 if(edible&&talents["4-0"]){bonus+=15;extra++;}
 if(edible&&talents["4-1"])bonus+=15;
 if(edible&&rare&&talents["4-2"])bonus+=20;
 if(edible&&talents["4-3"]){bonus+=10;extra+=2;}
 if(talents.capstone){bonus+=10;extra++;}
 const foodBase={common:90,uncommon:75,rare:60,epic:50,legendary:35,mythic:20};
 const initial=profile.chance===undefined?(edible?foodBase[rarity]??base:base):Number(profile.chance);
 const chance=bounded((Number.isFinite(initial)?initial:base)+step*(n-1)+bonus,0,100);
 const max=bounded(Math.floor(Number(profile.quantity??1)||1),1,100);
 return {chance,minimum:1,maximum:unique?max:Math.min(100,max+Math.floor((n-1)/3)+extra),unique};
}
export function rollHarvest(material,rank,talents,profile,rng=Math.random){
 const stats=harvestStats(material,rank,talents,profile);
 const roll=Math.floor(rng()*100)+1;
 if(roll>stats.chance)return {...stats,roll,quantity:0};
 const quantity=stats.unique?stats.maximum:stats.minimum+Math.floor(rng()*(stats.maximum-stats.minimum+1));
 return {...stats,roll,quantity};
}
