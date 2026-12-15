import {professionLegacyRank} from "./profession-rank-band.mjs";
import {harvestRank} from "./harvesting-talents.mjs";
export const HARVEST_ODDS={common:[75,2],uncommon:[50,4],rare:[25,5],epic:[10,4],legendary:[3,3],mythic:[1,2]};
const bounded=(n,min,max)=>Math.min(max,Math.max(min,n));
const groups=m=>{
 const tags=m.tags??[],families=m.families??[],hide=families.includes("hide-fiber")||["hide","chitin","scale","fiber","fur","feather","silk","raw-hide"].some(k=>tags.includes(k));
 const edible=tags.includes("edible")||tags.includes("food"),meat=tags.includes("meat")||m.baseId==="meat";
 const organ=families.includes("essence")||["organ","gland","venom","essence"].some(k=>tags.includes(k))||["organ","liver","heart","eye","centraleye","gullet","gland","silkgland","venom","dridervenom","essencecore"].includes(m.baseId);
 const butcher=!hide&&(edible||families.some(k=>["skeletal","reagent","essence"].includes(k))||["organic","bone","reagent","essence","venom"].some(k=>tags.includes(k)));
 return {hide,edible,meat,organ,butcher};
};
export function harvestStats(material,rank,talents={},profile={}){
 const n=professionLegacyRank(rank),rarity=material.rarity??"common",[base,step]=HARVEST_ODDS[rarity]??HARVEST_ODDS.common;
 const {hide,edible,organ,butcher}=groups(material),rare=["rare","epic","legendary","mythic"].includes(rarity),unique=profile.unique??(material.tags??[]).includes("boss");
 let bonus=0,extra=0;
 if(hide){if(harvestRank(talents,"0-0"))bonus+=10;if(rare)bonus+=4*harvestRank(talents,"0-2");extra+=2*harvestRank(talents,"0-3");}
 if(butcher){if(harvestRank(talents,"1-0"))bonus+=15;extra+=2*harvestRank(talents,"1-3");}
 if(organ)bonus+=5*harvestRank(talents,"1-2");
 if(harvestRank(talents,"capstone")){bonus+=10;extra++;}
 const foodBase={common:90,uncommon:75,rare:60,epic:50,legendary:35,mythic:20};
 const initial=profile.chance===undefined?(edible?foodBase[rarity]??base:base):Number(profile.chance);
 const chance=bounded((Number.isFinite(initial)?initial:base)+step*(n-1)+bonus,0,100);
 const max=bounded(Math.floor(Number(profile.quantity??1)||1),1,100),minimum=bounded(Math.floor(Number(profile.minimum??1)||1),1,max);
 return {chance,minimum,maximum:unique?max:Math.min(100,max+Math.floor((n-1)/3)+extra),unique};
}
export function rollHarvest(material,rank,talents={},profile={},rng=Math.random){
 const stats=harvestStats(material,rank,talents,profile),roll=Math.floor(rng()*100)+1;
 if(roll>stats.chance)return {...stats,roll,quantity:0};
 let quantity=stats.minimum===stats.maximum?stats.maximum:stats.minimum+Math.floor(rng()*(stats.maximum-stats.minimum+1));
 if(!stats.unique){const {hide,meat}=groups(material),preserve=5*harvestRank(talents,"0-1"),cuts=6*harvestRank(talents,"1-1");if(hide&&preserve&&rng()*100<preserve)quantity++;if(meat&&cuts&&rng()*100<cuts)quantity*=2;}
 return {...stats,roll,quantity:Math.min(100,quantity)};
}
export function resolveHarvestRolls(rows,rank,talents={},rng=Math.random){
 const results=rows.map(row=>({...row,result:rollHarvest(row.material,rank,talents,row.rule,rng)}));
 const failed=results.filter(x=>!x.result.quantity);
 if(harvestRank(talents,"secondchance")&&failed.length){const x=failed[Math.floor(rng()*failed.length)];x.result={...rollHarvest(x.material,rank,talents,x.rule,rng),rerolled:true};}
 const successful=results.filter(x=>x.result.quantity>0&&!x.result.unique&&x.result.quantity<100);
 if(harvestRank(talents,"resourceful")&&successful.length&&rng()<.15){const x=successful[Math.floor(rng()*successful.length)];x.result={...x.result,quantity:x.result.quantity+1,resourceful:true};}
 return results;
}
