import {rankOf} from "./profession-data.mjs";
import {professionTierRank} from "./profession-rank-band.mjs";
import {recipeSource} from "./recipe-knowledge.mjs";
const TIERS=["common","uncommon","rare","epic","legendary","mythic"];
const tier=v=>Math.max(0,TIERS.indexOf(v==="veryRare"?"epic":v==="artifact"?"mythic":v));
export function artisanGrade(r,c){
 return Math.max(professionTierRank(r.rank),tier(r.output?.system?.rarity),tier(c.materials?.[r.output?.material]?.rarity),...Object.keys(r.ingredients??{}).map(k=>k.startsWith("tag:")?tier(k.split(":")[2]):tier(c.materials?.[k]?.rarity)));
}
export function artisanOffers(config,c,state,gold=0,mode="commission"){
 if(!config?.enabled||!["commission","mentor"].includes(mode)||!(mode==="commission"?config.allowCommissions:config.allowMentorship))return [];
 const cap=Math.max(1,Math.min(50,Number(config.maxRank)||1)),lessons=new Set(config.lessons??[]),professions=new Set(config.professions??[]);
 const rows=[];
 for(const [id,r] of Object.entries(c.recipes)){
  if(!professions.has(r.profession)||r.rank>cap||recipeSource(r)==="drop"||r.talent==="capstone"||r.discovery||!r.output||!Object.keys(r.ingredients??{}).length)continue;
  if(recipeSource(r)!=="starter"&&!lessons.has("recipe:"+id))continue;
  const grade=artisanGrade(r,c),p=state.learned?.[r.profession],rank=p?rankOf(p.xp,r.profession):0,studentGrade=professionTierRank(rank);
  const maxGrade=mode==="mentor"?Math.min(3,studentGrade+2,professionTierRank(cap)):professionTierRank(cap);
  if(grade>maxGrade||mode==="mentor"&&(!p||rank>=r.rank||studentGrade>3))continue;
  const kind=r.output.material?"refine":r.output.type==="consumable"?"consumable":"gear";
  const base=({refine:[1,3,8,20,50,125],consumable:[3,8,20,50,125,300],gear:[10,30,100,250,625,1500]})[kind][grade];
  const cost=Math.max(1,Math.ceil(base*(mode==="mentor"?1.5:1)*(Number(config.pricePercent??100)/100)));
  rows.push({id:mode+":"+id,key:id,kind:mode,profession:r.profession,name:r.name,rank:r.rank,grade,maxGrade:grade,cost,next:1,img:r.output.img,reason:gold<cost?"Not enough gold":"",detail:(mode==="mentor"?"Supervised craft · PXP · no recipe learned":"Commission · no PXP")+" · "+TIERS[grade]});
 }
 return rows.sort((a,b)=>a.profession.localeCompare(b.profession)||a.rank-b.rank||a.name.localeCompare(b.name));
}
// A separate ledger prevents supervised projects from permanently unlocking recipes.
// Recipe difficulty and actual expenditure, not character level, govern the reward.
export function mentorshipXP(state,id,r){
 const key=r.profession+":"+id;state.mentored??={};const first=!state.mentored[key],base=Math.max(1,Math.floor(Number(r.xp)||10));
 state.mentored[key]=(Number(state.mentored[key])||0)+1;
 return {normalXP:base,discoveryXP:first?base*2:0,masterworkXP:0,masterworkDiscoveryXP:0,total:base*(first?3:1),first,firstMaster:false};
}
