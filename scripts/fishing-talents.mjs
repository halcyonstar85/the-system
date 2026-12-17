// Passive profession specializations; trainer skills are kept in fishing-progression.
const singleRank=new Set(["readstruggle","resolve","seasoned","capstone"]);
const node=(id,name,rank,icon,description,requires=[])=>({id,name,rank:({2:2,4:10,6:22,8:35,10:50})[rank]??rank,icon,description,requires,max:singleRank.has(id)?1:3});
export const FISHING_BRANCHES=[
 {name:"Angling",nodes:[
 node("steady","Steady Cast",2,"bullseye","+1 per rank on the first fishing check."),
 node("familiar","Familiar Waters",4,"water","+1 per rank on checks against previously caught fish.",["steady"]),
 node("weatherwise","Weatherwise",4,"cloud-sun","Reduce negative numeric weather modifiers by 1 per rank on checks and 5 per rank on table rolls. Simple weather disadvantage is unchanged.",["steady"]),
 node("patient","Patient Angler",6,"hourglass-half","+2 PXP per rank on successful fish catches.",["familiar"]),
 node("fieldnotes","Field Notes",6,"book-open","+3 PXP per rank on first-time fish discoveries.",["weatherwise"]),
 node("seasoned","Seasoned Angler",8,"compass","+1 on the final available check of an encounter.",["patient","fieldnotes"])]},
 {name:"Lunker Hunting",nodes:[
 node("strongline","Strong Line",2,"anchor","+1 per rank on checks against multi-check fish."),
 node("readstruggle","Read the Struggle",4,"eye","Reveal required successes and remaining attempts for unidentified lunkers.",["strongline"]),
 node("recovery","Recovery",4,"hand-rock","+1 per rank on a lunker check immediately following a failed check.",["strongline"]),
 node("bigrelease","Big Game Release",6,"hands","+3 PXP per rank for releasing a lunker.",["readstruggle"]),
 node("bighunter","Big Game Hunter",6,"fish","+2 PXP per rank for landing a lunker.",["recovery"]),
 node("resolve","Deepwater Resolve",8,"shield-alt","Once per in-game day, automatically gain one extra check when a lunker would otherwise escape. Cannot combine with a reroll in the same encounter.",["bigrelease","bighunter"])]},
 {name:"Treasure & Discovery",nodes:[
 node("luckyhook","Lucky Hook",2,"gem","+3 per rank to fishing table rolls."),
 node("salvager","Salvager",4,"tools","+3 PXP per rank when recovering junk.",["luckyhook"]),
 node("conservation","Conservation",4,"leaf","+2 PXP per rank when releasing a fish.",["luckyhook"]),
 node("resourceful","Resourceful",6,"recycle","Recover one additional common crafting material per rank from salvageable junk.",["salvager"]),
 node("records","Catch Records",6,"clipboard-list","+2 PXP per rank when a fish escapes after at least one successful check.",["conservation"]),
 node("relichunter","Relic Hunter",8,"search","+2 per rank to fishing table rolls; maximum +15 from talents.",["resourceful","records"])]}
];
export const FISHING_CAPSTONE=node("capstone","Master of the Waters",10,"crown","Once per in-game day, automatically retry a fishing table roll that would produce no bite. Uses the same cast and accepts the new result.",FISHING_BRANCHES.map(b=>b.nodes.at(-1).id));
export const FISHING_GENERAL=[{id:"search",name:"Water Search Range",rank:10,max:4,icon:"eye",description:"Outside expeditions, upgrade Search Area for water resources from 30 to 40, 50, 60 and 75 feet at ranks 10, 20, 30 and 40. Expedition searches use the current room.",requires:[]},{id:"manifest",name:"Resource Exploit: Waters",rank:25,max:1,icon:"fish",description:"Exploit a discrepancy in the System’s aquatic resource ledger to force a duplicate allocation, instantiating a local fishing spot appropriate to your Fishing rank. One dungeon turn; effective DC 15 Nature or Perception. One attempt per dawn, when the allocation cache refreshes (6 AM in-game).",requires:[]}];
export const FISHING_NODES=Object.freeze(Object.fromEntries([...FISHING_BRANCHES.flatMap(b=>b.nodes),...FISHING_GENERAL,FISHING_CAPSTONE].map(n=>[n.id,n])));
export const fishingTalentRank=(talents,key)=>Math.min(FISHING_NODES[key]?.max??0,Math.max(0,Math.floor(Number(talents?.[key])||0)));
export const fishingPoints=(p,rank)=>Math.max(0,rank-1-Object.keys(FISHING_NODES).reduce((sum,k)=>sum+fishingTalentRank(p.talents,k),0));
export const fishingTalentRequirement=(n,current)=>n.id==="search"?10+10*current:current===0?n.rank:current===1?Math.min(45,n.rank+10):Math.min(49,n.rank+20);
export function fishingTalentReady(p,key,rank,points){
 if(!p||points<1)return false;
 const n=FISHING_NODES[key],current=fishingTalentRank(p.talents,key);
 return !!n&&current<n.max&&rank>=fishingTalentRequirement(n,current)&&(!n.requires.length||n.requires.some(k=>fishingTalentRank(p.talents,k)>0));
}
export function purchaseFishingRank(p,key,rank){
 if(!fishingTalentReady(p,key,rank,fishingPoints(p,rank)))throw Error("Fishing talent prerequisites not met.");
 return {...p.talents,[key]:fishingTalentRank(p.talents,key)+1};
}
export function fishingWeather(t,w){const n=fishingTalentRank(t,"weatherwise");return n?{...w,table:w.table<0?Math.min(0,w.table+5*n):w.table,check:w.check<0?Math.min(0,w.check+n):w.check}:w;}
export function fishingSalvage(t,quantity,rarity){return quantity+(String(rarity).toLowerCase()==="common"?fishingTalentRank(t,"resourceful"):0);}
