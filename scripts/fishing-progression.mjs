import {professionRecipeRank} from "./profession-rank-band.mjs";
import {HARVEST_THRESHOLDS,harvestTitle} from "./harvesting-talents.mjs";
import {fishingTalentRank} from "./fishing-talents.mjs";
// Campaign-specific progression; manual techniques retain their source rules.
const style=(id,name,rank,cost,ability,environment="",requirement="",manual=false)=>({id,name,rank:rank<=3?rank:professionRecipeRank(rank),cost,ability,environment,requirement,manual,kind:"style",max:1});
const technique=(id,name,rank,environment,requirement="",manual=true,max=3)=>({id,name,rank:rank<=3?rank:professionRecipeRank(rank),environment,requirement,manual,kind:"technique",max,cost:50+Math.max(0,rank-2)*15});
export const FISHING_TRAINING=[
 style("still","Still Fishing",1,0,"wis"),style("noodling","Noodling",2,25,"str"),style("fly","Fly Fishing",2,25,"dex"),style("tinker","Tinker Fishing",3,50,"int"),style("enchanted","Enchanted Fishing",3,50,"cha"),
 style("stilt","Stilt Fishing",3,100,"dex","Plains","Fishing Stilts",true),style("vine","Vine Fishing",3,100,"str","Forest","Vines or Vine Tackle",true),style("trawl","Net Trawling",4,125,"str","Urban","Net Fishing; net and helper or vehicle",true),style("surf","Surf Fishing",5,150,"wis","Coasts","Surf Fishing Tackle",true),style("trap","Trap Fishing",5,150,"wis","Mountains","Fishing Trap",true),style("bomb","Bomb Fishing",6,200,null,"Wetlands","150 gp bomb; local laws and Fishing Ordeals",true),style("fracture","Fracture Fishing",7,250,null,"Desert","Fracturing equipment; see source rules",true),style("bubble","Bubble Netting",7,250,"cha","Underground","Spellcaster class",true),
 technique("observation","Relaxed Observation",2,"Plains","",false),technique("fortune","Altered Fortune",3,"Plains","Dragonkoi trainer",false,1),technique("jolt","Electric Jolt",3,"Plains","Fishing Ordeals and catch mortality"),technique("gator","Gator Chomp",3,"Forest","Noodling"),technique("sprite","Sprite Bob",3,"Forest","Enchanted Fishing"),technique("song","Song of Calm Waters",3,"Forest","Bardic Inspiration"),technique("dredge","Dredge",3,"Urban","Dredging Tackle"),technique("net","Net Fishing",3,"Urban","Fishing Net"),technique("tuning","Fine Tuning",3,"Urban"),technique("illusion","Illusion Bait",4,"Coasts","Enchanted Fishing",false),technique("vortex","Vortex",5,"Coasts","Enchanted Fishing; Waterspout"),technique("impale","Impale",5,"Mountains","Throwable polearm"),technique("blight","Blight Cast",5,"Mountains / Arctic","Prepared necromancy spell"),technique("rage","Rage Pull",5,"Wetlands","Rage"),technique("frenzy","Frenzy Catch",5,"Wetlands","See source requirements"),technique("ether","Ether Phasing",6,"Arctic","Enchanted Fishing"),technique("nurture","Nurture",6,"Desert","Enchanted Fishing"),technique("flash","Flash Stun",6,"Underground","Enchanted Fishing or flash-producing item"),technique("chum","Chumming",6,"Ocean","Food offerings"),technique("selflure","Selflure",6,"Ocean","Noodling"),technique("chrono","Chronocast",8,"Deep Ocean","See source requirements"),technique("eldritch","Eldritch Offering",8,"Deep Ocean","Fishing Ordeals"),technique("soul","Soul Harvest",8,"Hells","Hit Dice and Fishing Ordeals")
];
const styleInfo={
 still:["fa-fish","Use Wisdom for fishing checks. Cast a line and wait for a bite."],
 noodling:["fa-hand","Use Strength for fishing checks. Catch by hand without a rod or tackle; unavailable where specialized tackle is required."],
 fly:["fa-feather","Use Dexterity for fishing checks instead of Wisdom. Sweep the rod and imitate insects on the water. Allows reusable artificial insect bait."],
 tinker:["fa-gears","Use Intelligence for fishing checks instead of Wisdom. Use a mechanical approach with fishing tackle."],
 enchanted:["fa-wand-magic-sparkles","Use Charisma for fishing checks instead of Wisdom. Opens access to compatible magical fishing techniques and three interchangeable visual variants: Sorcerer, Bard and Warlock. All use the same Charisma checks and catch mechanics."]
};
const techniqueInfo={
 observation:"Reveal an unknown fish and its catch requirements for the current encounter. Three uses per day. Adept adds +1 and Expert +2 to the first check.",
 fortune:"Reroll a failed fishing check; the new result replaces it. Three uses per day, at most one reroll per encounter.",
 illusion:"While Enchanted Fishing, add +5 / +10 / +15 to the fishing table roll at Novice / Adept / Expert. Two uses per day."
};
const abilityName={wis:"Wisdom",str:"Strength",dex:"Dexterity",int:"Intelligence",cha:"Charisma"};
export function fishingTrainingDescription(e){
 if(!e)return "";
 if(styleInfo[e.id])return styleInfo[e.id][1];
 if(techniqueInfo[e.id])return techniqueInfo[e.id];
 return [e.kind==="style"?(e.ability?"Uses "+abilityName[e.ability]+" for fishing checks.":"Special fishing method."):"Special fishing technique.",e.environment?"Associated region: "+e.environment+".":"",e.requirement?"Requires "+e.requirement+".":"",e.manual?"GM-resolved under the installed fishing module’s source rules; not automated in the normal cast.":"",e.kind==="technique"&&e.max>1?"Train through Novice, Adept and Expert.":""].filter(Boolean).join(" ");
}
export function fishingStyleIcon(ability){const e=FISHING_TRAINING.find(x=>x.kind==="style"&&!x.manual&&x.ability===ability);return styleInfo[e?.id]?.[0]??"fa-fish";}
export const FISHING_THRESHOLDS=HARVEST_THRESHOLDS;
export const fishingTitle=harvestTitle;
export const fishingRank=x=>Math.max(1,FISHING_THRESHOLDS.filter(n=>Number(x)>=n).length);
export function migrateFishing(s){const p=s.learned?.fishing;if(!p)return s;if(p.talentVersion!==3){const old=p.talents??{};p.talents={};if(p.talentVersion===2){for(const [from,to] of [["0-0","steady"],["1-0","strongline"],["2-0","luckyhook"]])if(old[from])p.talents[to]=true;}p.talentVersion=3;}s.fishingTraining??={};return s;}
export function trainingRank(state,entry,items=[]){
 if(!entry)return 0;if(entry.id==="still")return 1;
 return Math.max(Math.min(entry.max,Math.max(0,Math.floor(Number(state?.fishingTraining?.[entry.id])||0))),[...items].some(i=>i.type==="feat"&&i.name===entry.name)?1:0);
}
export function trainingOffer(state,entry,items=[]){
 const known=trainingRank(state,entry,items),next=known+1,rank=Math.min(48,entry.rank+(next-1)*12),cost=entry.cost*(next===1?1:next===2?3:7);
 const prereq=entry.requirement.match(/^(Noodling|Enchanted Fishing|Net Fishing)(?:;|$)/)?.[1],prior=FISHING_TRAINING.find(x=>x.name===prereq);
 const reason=!state?.learned?.fishing?"Learn Fishing first.":known>=entry.max?"Fully trained":fishingRank(state.learned.fishing.xp)<rank?"Requires Fishing rank "+rank:prior&&!trainingRank(state,prior,items)?"Learn "+prior.name+" first.":"";
 return {known,next,rank,cost,reason};
}
export function learnedBasicStyles(state,items=[]){return FISHING_TRAINING.filter(e=>e.kind==="style"&&!e.manual&&trainingRank(state,e,items)>0).map(e=>[e.ability,e.name]);}
export function fishingXP(level,rank,talents={},first=false,release=false,lunker=false){
 const tier=Math.max(1,Math.ceil((Number(level)||1)/2)),base=4+Math.max(1,Number(level)||1),effectiveRank=Math.max(1,Math.ceil(rank/5));
 const r=k=>fishingTalentRank(talents,k);
 return Math.max(1,Math.floor(base*(tier<effectiveRank-2?.35:1)))+(first?3+3*r("fieldnotes"):0)+2*r("patient")+(release?2*r("conservation"):0)+(lunker?2*r("bighunter"):0)+(lunker&&release?3*r("bigrelease"):0);
}
export function fishingTalentBonus(t,{attempt,lunker,known,lastFailed=false,final=false}){const r=k=>fishingTalentRank(t,k),active=[attempt===0?r("steady"):0,lunker?r("strongline"):0,known?r("familiar"):0,lunker&&lastFailed?r("recovery"):0,final?r("seasoned"):0];return Math.min(1+Math.max(1,...active),active.reduce((sum,n)=>sum+n,0));}
export function fishingTableBonus(t){return 3*fishingTalentRank(t,"luckyhook")+2*fishingTalentRank(t,"relichunter");}
export function dailyTechnique(state,id,day,limit){const r=state.fishingTechniqueUses?.[id];return Math.max(0,limit-(r?.day===day?Number(r.spent)||0:0));}
export function spendTechnique(state,id,day,limit){if(!dailyTechnique(state,id,day,limit))return false;state.fishingTechniqueUses??={};const r=state.fishingTechniqueUses[id];state.fishingTechniqueUses[id]={day,spent:(r?.day===day?Number(r.spent)||0:0)+1};return true;}
