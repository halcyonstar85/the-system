export const GATHERING=["harvesting","mining","fishing"];
export const SEARCH_NAMES={harvesting:"Forage",mining:"Prospect",fishing:"Survey Waters"};
export const EXPERT_NAMES={harvesting:"Expert Forager",mining:"Expert Prospector",fishing:"Expert Angler"};
export const MANIFEST_NAMES={harvesting:"Resource Exploit: Flora",mining:"Resource Exploit: Minerals",fishing:"Resource Exploit: Waters"};
export const SEARCH_RADIUS=[30,40,50,60,75];
export const searchTalentKey=k=>k==="harvesting"?"woodcraft":"search";
export const searchRank=(p,k)=>1+Math.min(4,Math.max(0,Math.floor(Number(p?.talents?.[searchTalentKey(k)])||0)));
export const searchRadius=(p,k)=>SEARCH_RADIUS[searchRank(p,k)-1];
export const gatheringBand=rank=>Math.floor((Math.max(1,Math.min(50,Number(rank)||1))-1)/5);
export const searchBonus=rank=>2*gatheringBand(rank);
export const searchDC=(nodeRank,rank)=>10+2*gatheringBand(nodeRank)+Math.ceil(Math.max(0,(Number(nodeRank)||1)-(Number(rank)||1))/3);
export const manifestationDC=rank=>15+searchBonus(rank);
export const expertiseReward=(quests,k)=>Object.values(quests??{}).some(q=>q?.type==="profession"&&q.advancement?.profession===k&&Number(q.advancement.rank)===20&&(q.status==="completed"||q.status==="active"&&q.objectives?.length&&q.objectives.every(o=>o.done===true)));
export const forageActorKey=uuid=>encodeURIComponent(String(uuid)).replaceAll(".","%2E");
export function forageTurnRecord(scene,actor,turn){const row=scene?.getFlag("the-system","foragingTurns")?.[forageActorKey(actor.uuid)];return row?.turn===turn?row:{turn,major:null,minor:null,pending:null};}
export function spendForageAction(row,kind,minor=false,pending=null){const key=minor?"minor":"major";if(row[key])throw Error("This character has already used their "+key+" gathering action this dungeon turn.");return {...row,[key]:kind,...(pending?{pending}:{})};}
export function searchCandidates(nodes,{profession,origin,range,gridSize=100,gridDistance=5,used=()=>0,revealed=()=>false,reachable=()=>true}){return nodes.filter(n=>n.profession===profession&&!n.hidden&&!revealed(n)&&used(n)<Number(n.uses??1)&&Number.isFinite(n.x)&&Number.isFinite(n.y)&&Math.hypot(n.x-origin.x,n.y-origin.y)*gridDistance/gridSize<=range+1e-8&&reachable(n));}
export function searchMatches(nodes,total,rank){return nodes.filter(n=>Number(total)+searchBonus(rank)>=searchDC(n.rank??1,rank));}

// Dawn is 06:00 on the in-game world clock, independent of rests or real time.
export const dawnCycle=worldTime=>Math.floor(((Number(worldTime)||0)-21600)/86400);
export const manifestationSpent=(stored,worldTime)=>stored===true||Number.isInteger(stored)&&stored>=dawnCycle(worldTime);

// Derived from current learned professions, not duplicate embedded feats.
// Shortcut identity remains unchanged as the character improves.
export function gatheringSearchActions(learned={},expert=()=>false,art=()=>null){
 return GATHERING.filter(k=>learned[k]).map(k=>({profession:k,name:SEARCH_NAMES[k],action:"forage:"+k,rank:searchRank(learned[k],k),radius:searchRadius(learned[k],k),minor:!!expert(k),img:art(k)}));
}
