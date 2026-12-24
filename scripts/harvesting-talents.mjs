import {SEARCH_RADIUS} from "./foraging-rules.mjs";
import {rankForMaterialLevel} from "./harvesting-foundation.mjs";
// Harvesting uses rank-based talents; rank 1 training costs no points.
const node=(name,rank,max,description,icon)=>({name,rank:({2:2,3:5,4:8,5:15,7:28,8:35,10:50})[rank]??rank,max,description,icon});
export const HARVEST_BRANCHES=[
 {name:"Skinning",nodes:[node("Clean Cut",2,1,"+10 percentage points to hide and fiber recovery.","knife"),node("Hide Preservation",3,8,"+5% chance per point to recover one extra hide or fiber (up to 40%).","shield"),node("Scale Extraction",3,8,"+4 percentage points per point to Rare+ hide and fiber recovery (up to +32).","dragon"),node("Master Skinner",8,1,"+2 maximum non-unique hide and fiber yield.","award")]},
 {name:"Butchering",nodes:[node("Field Dressing",2,1,"+15 percentage points to meat, bone, organ and creature reagent recovery.","knife"),node("Choice Cuts",3,8,"+6% chance per point to double recovered non-unique meat (up to 48%).","drumstick-bite"),node("Organ Extraction",3,8,"+5 percentage points per point to organ, gland, venom and essence recovery (up to +40).","flask"),node("Master Butcher",8,1,"+2 maximum non-unique butchering yield.","award")]},
 {name:"Botany",nodes:[node("Plant Lore",2,1,"Reveal the required Harvesting rank of visible botanical nodes, including mushrooms, before gathering.","leaf"),node("Rare Flora",3,8,"Reduce Survival DC for higher-rank plants by 1 per point (up to 8).","seedling"),node("Careful Gathering",3,8,"+5% chance per point to preserve a successful botanical gathering attempt (up to 40%).","hand-holding"),node("Master Botanist",8,1,"+1 minimum and maximum botanical yield.","award")]}
];
export const HARVEST_NEUTRALS={
 // Preserve the saved talent ID so an existing Woodcraft point becomes rank 1.
 woodcraft:node("Flora Search Range",10,4,"Outside expeditions, upgrade Search Area for flora from 30 to 40, 50, 60 and 75 feet at ranks 10, 20, 30 and 40. Expedition searches use the current room.","eye"),
 manifest:node("Resource Exploit: Flora",25,1,"Exploit a discrepancy in the System’s botanical resource ledger to force a duplicate allocation, instantiating a local plant node appropriate to your Harvesting rank. One dungeon turn; effective DC 15 Nature or Perception. One attempt per dawn, when the allocation cache refreshes (6 AM in-game).","seedling"),
 resourceful:node("Resourceful",3,1,"15% chance per creature harvest to recover one extra randomly selected non-unique material from a successful recovery.","hand-holding"),
 appraisal:node("Material Appraisal",5,1,"Discover the inherent properties of materials you successfully harvest, without crafting with them.","magnifying-glass"),
 secondchance:node("Second Chance",7,1,"Reroll one randomly selected failed material recovery check per creature harvest.","dice")
};
export const HARVEST_CAPSTONE=node("Perfect Harvest",10,1,"+10 percentage points to creature material recovery, +1 maximum non-unique yield and +1 botanical yield.","crown");
export const HARVEST_NODES=Object.freeze({...Object.fromEntries(HARVEST_BRANCHES.flatMap((branch,i)=>branch.nodes.map((n,j)=>[i+"-"+j,n]))),...HARVEST_NEUTRALS,capstone:HARVEST_CAPSTONE});
export const harvestRank=(talents,key)=>Math.min(HARVEST_NODES[key]?.max??0,Math.max(0,Math.floor(Number(talents?.[key])||0)));
export const resourceDetectionRange=talents=>SEARCH_RADIUS[harvestRank(talents,"woodcraft")];
export const harvestPoints=(p,rank)=>Math.max(0,rank-1-Object.keys(HARVEST_NODES).reduce((sum,k)=>sum+harvestRank(p.talents,k),0));
export const forkSpent=(p,i)=>harvestRank(p.talents,i+"-1")+harvestRank(p.talents,i+"-2");
export function harvestTalentReady(p,k,rank){
 const n=HARVEST_NODES[k];if(!n||harvestRank(p.talents,k)>=n.max||rank<n.rank+Math.max(0,harvestRank(p.talents,k))*(k==="woodcraft"?10:5)||harvestPoints(p,rank)<1)return false;
 if(k==="capstone")return HARVEST_BRANCHES.some((_,i)=>harvestRank(p.talents,i+"-3")>0);
 if(Object.hasOwn(HARVEST_NEUTRALS,k))return true;
 const [i,j]=k.split("-").map(Number);return j===0||harvestRank(p.talents,i+"-0")>0&&(j!==3||forkSpent(p,i)>=5);
}
export function purchaseHarvestRank(p,k,rank){if(!harvestTalentReady(p,k,rank))throw Error("Harvesting talent prerequisites not met.");return {...p.talents,[k]:harvestRank(p.talents,k)+1};}
export function harvestTalentDescription(p,k){
 const t=HARVEST_NODES[k],n=harvestRank(p.talents,k),effects={woodcraft:resourceDetectionRange(p.talents)+" ft active search radius","0-1":n*5+"% extra hide/fiber chance","0-2":"+"+n*4+" recovery points","1-1":n*6+"% double meat chance","1-2":"+"+n*5+" recovery points","2-1":"−"+n+" Survival DC","2-2":n*5+"% attempt preservation chance"};
 return t.description+(t.max>1?"\nCurrent: "+effects[k]+".":"");
}
// Shared profession XP curve: independent of character level, calibrated for
// meaningful activities over a full expedition campaign.
export const PROFESSION_XP_ANCHORS=Object.freeze([[1,0],[5,120],[10,360],[15,720],[20,1200],[25,1850],[30,2650],[35,3650],[40,4900],[45,6400],[50,8200]]);
export const HARVEST_THRESHOLDS=Object.freeze(Array.from({length:50},(_,i)=>{const rank=i+1,j=PROFESSION_XP_ANCHORS.findIndex(([r])=>r>=rank);if(j===0)return 0;const [a,x]=PROFESSION_XP_ANCHORS[j-1],[b,y]=PROFESSION_XP_ANCHORS[j];return Math.round(x+(y-x)*(rank-a)/(b-a));}));
export const harvestTitle=rank=>rank>=50?"Legendary":rank>=45?"Paragon":rank>=40?"Virtuoso":rank>=35?"Grandmaster":rank>=30?"Master":rank>=25?"Specialist":rank>=20?"Expert":rank>=15?"Artisan":rank>=10?"Journeyman":rank>=5?"Apprentice":"Novice";
// A trivial harvest still gives a little progress; more potent resources remain worthwhile.
export function harvestXP(rank,level){const n=Math.max(0,Number(level)||0),challenge=rankForMaterialLevel(n),base=15+Math.round(1.5*Math.min(24,n));return Math.max(1,Math.round(base/(1+Math.max(0,rank-challenge)/10)));}
