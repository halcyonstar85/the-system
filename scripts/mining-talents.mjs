import {SEARCH_RADIUS} from "./foraging-rules.mjs";
import {HARVEST_THRESHOLDS,harvestTitle,harvestXP} from "./harvesting-talents.mjs";
export const MINING_THRESHOLDS=HARVEST_THRESHOLDS,miningTitle=harvestTitle,miningXP=harvestXP;
const node=(name,rank,max,description,icon)=>({name,rank:({2:2,3:5,4:8,5:15,7:28,8:35,10:50})[rank]??rank,max,description,icon});
export const MINING_BRANCHES=[
 {name:"Excavation",nodes:[node("Ore Sense",2,1,"Reveal the required rank of visible mining deposits.","pickaxe"),node("Rich Veins",3,5,"+5% chance per point to recover one additional ore.","mountain"),node("Careful Extraction",3,5,"+5% chance per point to preserve a successful mining attempt.","hand-holding"),node("Master Excavator",8,1,"+1 minimum and maximum ore yield.","award")]},
 {name:"Metallurgy",nodes:[node("Smelting",2,1,"Unlock advanced smelting and alloy recipes, when learned. Basic iron smelting is available from rank 1.","fire"),node("Fuel Efficiency",3,5,"+10% chance per point to conserve each unit of coal used in smelting.","fire"),node("Refining Expertise",3,5,"+5% chance per point to produce one extra ingot per recipe run.","hammer"),node("Master Metallurgist",8,1,"Unlock bulk smelting for recipes at least two ranks below your Mining rank.","award")]},
 {name:"Gem Prospecting",nodes:[node("Gem Sense",2,1,"Increases the base gemstone discovery chance from 5% to 10% on successful mining attempts.","gem"),node("Gem Recovery",3,5,"+3 percentage points per point to incidental gemstone discovery.","magnifying-glass"),node("Precious Stones",3,5,"+5% chance per point to recover one additional gemstone whenever a bonus gemstone is found (up to 25%).","gem"),node("Master Prospector",8,1,"20% chance to improve a discovered gemstone by one rarity tier, capped at the mined material's rarity.","award")]}
];
export const MINING_NEUTRALS={search:node("Mineral Search Range",10,4,"Outside expeditions, upgrade Search Area for minerals from 30 to 40, 50, 60 and 75 feet at ranks 10, 20, 30 and 40. Expedition searches use the current room.","eye"),manifest:node("Resource Exploit: Minerals",25,1,"Exploit a discrepancy in the System’s mineral resource ledger to force a duplicate allocation, instantiating a local mineral deposit appropriate to your Mining rank. One dungeon turn; effective DC 15 Nature or Perception. One attempt per dawn, when the allocation cache refreshes (6 AM in-game).","mountain"),resourceful:node("Resourceful",3,1,"15% chance to recover one additional unit of the primary mining material.","hand-holding"),coalrecovery:node("Coal Recovery",4,1,"25% chance to recover one coal alongside ore.","fire"),appraisal:node("Mineral Appraisal",5,1,"Reveal inherent properties of successfully mined materials.","magnifying-glass"),secondchance:node("Second Chance",7,1,"Reroll one failed higher-rank mining check per in-game day.","dice")};
export const MINING_CAPSTONE=node("Heart of the Mountain",10,1,"+1 successful mining yield; 10% chance to double ingot output per smelting run.","crown");
export const MINING_NODES=Object.freeze({...Object.fromEntries(MINING_BRANCHES.flatMap((b,i)=>b.nodes.map((n,j)=>[i+"-"+j,n]))),...MINING_NEUTRALS,capstone:MINING_CAPSTONE});
export const miningRank=(talents,key)=>Math.min(MINING_NODES[key]?.max??0,Math.max(0,Math.floor(Number(talents?.[key])||0)));
export const miningPoints=(p,rank)=>Math.max(0,rank-1-Object.keys(MINING_NODES).reduce((sum,k)=>sum+miningRank(p.talents,k),0));
export const miningForkSpent=(p,i)=>miningRank(p.talents,i+"-1")+miningRank(p.talents,i+"-2");
export function miningTalentReady(p,key,rank){
 const n=MINING_NODES[key];if(!n||miningRank(p.talents,key)>=n.max||rank<n.rank+Math.max(0,miningRank(p.talents,key))*(key==="search"?10:5)||miningPoints(p,rank)<1)return false;
 if(key==="capstone")return MINING_BRANCHES.some((_,i)=>miningRank(p.talents,i+"-3")>0);
 if(Object.hasOwn(MINING_NEUTRALS,key))return true;
 const [i,j]=key.split("-").map(Number);return j===0||miningRank(p.talents,i+"-0")>0&&(j!==3||miningForkSpent(p,i)>=5);
}
export function purchaseMiningRank(p,key,rank){if(!miningTalentReady(p,key,rank))throw Error("Mining talent prerequisites not met.");return {...p.talents,[key]:miningRank(p.talents,key)+1};}
export function miningTalentDescription(p,key){
 const n=MINING_NODES[key],v=miningRank(p.talents,key),effects={search:SEARCH_RADIUS[v]+" ft active search radius","0-1":v*5+"% extra ore","0-2":v*5+"% preservation","1-1":v*10+"% fuel conservation","1-2":v*5+"% extra ingot","2-1":gemDiscoveryChance(p.talents)+"% total incidental gem chance","2-2":v*5+"% extra gem"};
 return n.description+(n.max>1?"\nCurrent: "+effects[key]+".":"");
}
export function migrateMining(state,recipes){
 const p=state.learned?.mining;if(!p||p.miningRevision===1)return state;
 if(Object.values(p.talents??{}).some(Boolean))p.legacyMiningTalents={...p.talents};
 p.talents={};p.miningRevision=1;
 const old=state.learned?.blacksmithing?.crafted??{};p.crafted??={};state.recipes??={};
 for(const [id,n] of Object.entries(old))if(recipes[id]?.profession==="mining"&&Number(n)>0){p.crafted[id]=Math.max(Number(p.crafted[id])||0,Number(n));state.recipes[id]=true;}
 return state;
}
const tiers=["common","uncommon","rare","epic","legendary","mythic"];
export const rawGemId=tier=>tier==="uncommon"?"gem":"rawjewel-"+tier;
const chance=(p,rng)=>p>0&&rng()*100<p;
export const isOre=m=>(m?.tags??[]).includes("ore");
export const isRawGem=m=>(m?.tags??[]).includes("uncut-jewel");
export function miningNodeMaterial(id,m){const tags=m?.tags??[];return !!m&&!isRawGem(m)&&!tags.includes("rune-jewel")&&!tags.includes("forge-metal")&&(id==="coal"||isOre(m)||tags.includes("crystal")||tags.includes("mineral"));}
export const gemDiscoveryChance=talents=>5+5*miningRank(talents,"2-0")+3*miningRank(talents,"2-1");
// Existing gem deposits are converted to the ore of the same tier, retaining their location and claims.
export function convertGemDeposit(node,materials){const m=materials[node?.material];if(!isRawGem(m))return node;const tier=m.rarity,id=tier==="common"?"iron":tier==="uncommon"?"silver":"ore-"+tier,ore=materials[id];if(!isOre(ore))return node;return {...node,material:id,name:ore.name+" Deposit"};}
export function miningDC(spot,rank){const gap=Math.max(0,Number(spot.rank??1)-rank);return gap===0?0:Math.min(40,10+Math.ceil(gap/4)*5);}
export function miningYield(spot,m,talents,rank,total,rng=Math.random){
 const dc=miningDC(spot,rank);if(!miningNodeMaterial(spot.material,m)||dc&&(!Number.isFinite(total)||total<dc))return {quantity:0,preserved:false,extras:[]};
 const min=Math.max(1,Number(spot.minimum??spot.quantity??1)||1),max=Math.max(min,Number(spot.maximum??min)||min),ore=isOre(m);
 let quantity=dc?min:min+Math.floor(rng()*(max-min+1));
 if(ore){quantity+=miningRank(talents,"0-3");if(chance(5*miningRank(talents,"0-1"),rng))quantity++;}
 if(miningRank(talents,"resourceful")&&chance(15,rng))quantity++;
 quantity+=miningRank(talents,"capstone");
 const extras=[];
 if(chance(gemDiscoveryChance(talents),rng)){
  const cap=Math.max(0,tiers.indexOf(m.rarity));
  // Most finds match the deposit tier; some are one tier lower. Never exceed the deposit tier.
  const base=cap>0&&chance(25,rng)?cap-1:cap;
  const tier=base<cap&&miningRank(talents,"2-3")&&chance(20,rng)?base+1:base;
  extras.push({id:rawGemId(tiers[tier]),quantity:1+(chance(5*miningRank(talents,"2-2"),rng)?1:0)});
 }
 if(ore&&miningRank(talents,"coalrecovery")&&chance(25,rng))extras.push({id:"coal",quantity:1});
 return {quantity,preserved:chance(5*miningRank(talents,"0-2"),rng),extras};
}
export function smeltingRefunds(talents,records,rng=Math.random){
 const refunds=new Map(),prob=10*miningRank(talents,"1-1");for(const row of records)if(row.key==="coal"&&chance(prob,rng))refunds.set(row.id,(refunds.get(row.id)??0)+1);return refunds;
}
export function smeltingQuantity(talents,base,rng=Math.random){
 let count=base+(chance(5*miningRank(talents,"1-2"),rng)?1:0);
 if(miningRank(talents,"capstone")&&chance(10,rng))count*=2;return count;
}
