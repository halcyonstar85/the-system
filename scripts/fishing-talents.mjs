// Passive profession specializations; trainer skills are kept in fishing-progression.
const node=(id,name,rank,icon,description,requires=[])=>({id,name,rank,icon,description,requires,max:1});
export const FISHING_BRANCHES=[
 {name:"Angling",nodes:[
 node("steady","Steady Cast",2,"bullseye","+1 on the first fishing check."),
 node("familiar","Familiar Waters",4,"water","+1 on checks against previously caught fish.",["steady"]),
 node("weatherwise","Weatherwise",4,"cloud-sun","Reduce negative numeric weather modifiers by 1 on checks and 5 on table rolls. Simple weather disadvantage is unchanged.",["steady"]),
 node("patient","Patient Angler",6,"hourglass-half","+2 PXP on successful fish catches.",["familiar"]),
 node("fieldnotes","Field Notes",6,"book-open","+3 PXP on first-time fish discoveries.",["weatherwise"]),
 node("seasoned","Seasoned Angler",8,"compass","+1 on the final available check of an encounter.",["patient","fieldnotes"])]},
 {name:"Lunker Hunting",nodes:[
 node("strongline","Strong Line",2,"anchor","+1 on checks against multi-check fish."),
 node("readstruggle","Read the Struggle",4,"eye","Reveal required successes and remaining attempts for unidentified lunkers.",["strongline"]),
 node("recovery","Recovery",4,"hand-rock","+1 on a lunker check immediately following a failed check.",["strongline"]),
 node("bigrelease","Big Game Release",6,"hands","+3 PXP for releasing a lunker.",["readstruggle"]),
 node("bighunter","Big Game Hunter",6,"fish","+2 PXP for landing a lunker, including combat catches.",["recovery"]),
 node("resolve","Deepwater Resolve",8,"shield-alt","Once per in-game day, automatically gain one extra check when a lunker would otherwise escape. Cannot combine with a reroll in the same encounter.",["bigrelease","bighunter"])]},
 {name:"Treasure & Discovery",nodes:[
 node("luckyhook","Lucky Hook",2,"gem","+3 to fishing table rolls."),
 node("salvager","Salvager",4,"tools","+3 PXP when recovering junk.",["luckyhook"]),
 node("conservation","Conservation",4,"leaf","+2 PXP when releasing a fish.",["luckyhook"]),
 node("resourceful","Resourceful",6,"recycle","Recover one additional common crafting material from salvageable junk.",["salvager"]),
 node("records","Catch Records",6,"clipboard-list","+2 PXP when a fish escapes after at least one successful check.",["conservation"]),
 node("relichunter","Relic Hunter",8,"search","+2 to fishing table rolls; maximum +5 from talents.",["resourceful","records"])]}
];
export const FISHING_CAPSTONE=node("capstone","Master of the Waters",10,"crown","Once per in-game day, automatically retry a fishing table roll that would produce no bite. Uses the same cast and accepts the new result.",FISHING_BRANCHES.map(b=>b.nodes.at(-1).id));
export function fishingTalentReady(p,key,rank,points){
 if(!p||p.talents?.[key]||points<1)return false;
 const n=key==="capstone"?FISHING_CAPSTONE:FISHING_BRANCHES.flatMap(b=>b.nodes).find(n=>n.id===key);
 return !!n&&rank>=n.rank&&(!n.requires.length||n.requires.some(k=>p.talents?.[k]));
}
export function fishingWeather(t,w){return t.weatherwise?{...w,table:w.table<0?Math.min(0,w.table+5):w.table,check:w.check<0?Math.min(0,w.check+1):w.check}:w;}
export function fishingSalvage(t,quantity,rarity){return quantity+(t.resourceful&&String(rarity).toLowerCase()==="common"?1:0);}
