// Harvesting uses rank-based talents; rank 1 training costs no points.
const node=(name,rank,max,description,icon)=>({name,rank:({2:2,3:5,4:8,5:15,7:28,8:35,10:50})[rank]??rank,max,description,icon});
export const HARVEST_BRANCHES=[
 {name:"Skinning",nodes:[node("Clean Cut",2,1,"+10 percentage points to hide and fiber recovery.","knife"),node("Hide Preservation",3,5,"+5% chance per point to recover one extra hide or fiber (up to 25%).","shield"),node("Scale Extraction",3,5,"+4 percentage points per point to Rare+ hide and fiber recovery (up to +20).","dragon"),node("Master Skinner",8,1,"+2 maximum non-unique hide and fiber yield.","award")]},
 {name:"Butchering",nodes:[node("Field Dressing",2,1,"+15 percentage points to meat, bone, organ and creature reagent recovery.","knife"),node("Choice Cuts",3,5,"+6% chance per point to double recovered non-unique meat (up to 30%).","drumstick-bite"),node("Organ Extraction",3,5,"+5 percentage points per point to organ, gland, venom and essence recovery (up to +25).","flask"),node("Master Butcher",8,1,"+2 maximum non-unique butchering yield.","award")]},
 {name:"Botany",nodes:[node("Plant Lore",2,1,"Reveal the required Harvesting rank of visible botanical nodes, including mushrooms, before gathering.","leaf"),node("Rare Flora",3,5,"Reduce Survival DC for higher-rank plants by 1 per point (up to 5).","seedling"),node("Careful Gathering",3,5,"+5% chance per point to preserve a successful botanical gathering attempt (up to 25%).","hand-holding"),node("Master Botanist",8,1,"+1 minimum and maximum botanical yield.","award")]}
];
export const HARVEST_NEUTRALS={
 // Preserve the saved talent ID so an existing Woodcraft point becomes rank 1.
 woodcraft:node("Resource Awareness",4,5,"Increase botanical and mining node detection range by 3 feet per point, from 15 feet to a maximum of 30 feet. Fishing is unaffected.","eye"),
 resourceful:node("Resourceful",3,1,"15% chance per creature harvest to recover one extra randomly selected non-unique material from a successful recovery.","hand-holding"),
 appraisal:node("Material Appraisal",5,1,"Discover the inherent properties of materials you successfully harvest, without crafting with them.","magnifying-glass"),
 secondchance:node("Second Chance",7,1,"Reroll one randomly selected failed material recovery check per creature harvest.","dice")
};
export const HARVEST_CAPSTONE=node("Perfect Harvest",10,1,"+10 percentage points to creature material recovery, +1 maximum non-unique yield and +1 botanical yield.","crown");
export const HARVEST_NODES=Object.freeze({...Object.fromEntries(HARVEST_BRANCHES.flatMap((branch,i)=>branch.nodes.map((n,j)=>[i+"-"+j,n]))),...HARVEST_NEUTRALS,capstone:HARVEST_CAPSTONE});
export const harvestRank=(talents,key)=>Math.min(HARVEST_NODES[key]?.max??0,Math.max(0,Math.floor(Number(talents?.[key])||0)));
export const resourceDetectionRange=talents=>15+3*harvestRank(talents,"woodcraft");
export const harvestPoints=(p,rank)=>Math.max(0,rank-1-Object.keys(HARVEST_NODES).reduce((sum,k)=>sum+harvestRank(p.talents,k),0));
export const forkSpent=(p,i)=>harvestRank(p.talents,i+"-1")+harvestRank(p.talents,i+"-2");
export function harvestTalentReady(p,k,rank){
 const n=HARVEST_NODES[k];if(!n||harvestRank(p.talents,k)>=n.max||rank<n.rank+Math.max(0,harvestRank(p.talents,k))*5||harvestPoints(p,rank)<1)return false;
 if(k==="capstone")return HARVEST_BRANCHES.some((_,i)=>harvestRank(p.talents,i+"-3")>0);
 if(Object.hasOwn(HARVEST_NEUTRALS,k))return true;
 const [i,j]=k.split("-").map(Number);return j===0||harvestRank(p.talents,i+"-0")>0&&(j!==3||forkSpent(p,i)>=5);
}
export function purchaseHarvestRank(p,k,rank){if(!harvestTalentReady(p,k,rank))throw Error("Harvesting talent prerequisites not met.");return {...p.talents,[k]:harvestRank(p.talents,k)+1};}
export function harvestTalentDescription(p,k){
 const t=HARVEST_NODES[k],n=harvestRank(p.talents,k),effects={woodcraft:resourceDetectionRange(p.talents)+" ft detection range","0-1":n*5+"% extra hide/fiber chance","0-2":"+"+n*4+" recovery points","1-1":n*6+"% double meat chance","1-2":"+"+n*5+" recovery points","2-1":"−"+n+" Survival DC","2-2":n*5+"% attempt preservation chance"};
 return t.description+(t.max>1?"\nCurrent: "+effects[k]+".":"");
}
// Preserve the existing rank 1–10 curve. Late milestones are cumulative PXP.
const milestones=[[10,630],[15,1200],[20,2000],[25,3100],[30,4500],[35,6500],[40,9000],[45,12000],[50,16000]];
export const HARVEST_THRESHOLDS=Object.freeze([0,30,70,120,180,250,330,420,520,630,...Array.from({length:40},(_,i)=>{const r=i+11,j=milestones.findIndex(([rank])=>rank>=r),[a,x]=milestones[j-1],[b,y]=milestones[j];return Math.round(x+(y-x)*(r-a)/(b-a));})]);
export const harvestTitle=rank=>rank>=50?"Legendary":rank>=45?"Paragon":rank>=40?"Virtuoso":rank>=35?"Grandmaster":rank>=30?"Master":rank>=25?"Specialist":rank>=20?"Expert":rank>=15?"Artisan":rank>=10?"Journeyman":rank>=5?"Apprentice":"Novice";
// A trivial harvest still gives a little progress; more potent resources remain worthwhile.
export function harvestXP(rank,level){const n=Math.max(0,Number(level)||0),challenge=Math.max(1,Math.min(50,Math.floor(n*2)+1)),base=5+Math.floor(n*2);return Math.max(1,Math.round(base/(1+Math.max(0,rank-challenge)/8)));}
