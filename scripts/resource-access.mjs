import {miningDC} from "./mining-talents.mjs";
import {botanicalDC} from "./botanical-gathering.mjs";
// Resource tiles are not tokens. Resolve access from the harvesting character's position.
export function gatheringDistance(node,centers){
 if(!centers?.length)return Infinity;
 if(!Number.isFinite(node.x)||!Number.isFinite(node.y))return 0;
 return Math.min(...centers.map(c=>Math.hypot(c.x-node.x,c.y-node.y)));
}
export function gatheringAccess(node,{centers=[],radius=200,rank=1,talents={},used=0,reserved=0,pending=false,overflow=false}={}){
 const distance=gatheringDistance(node,centers),limit=Number(node.radius??radius);
 const unused=Math.max(0,Number(node.uses??1)-Number(used||0)),remaining=Math.max(0,unused-Number(reserved||0));
 let reason="";
 if(overflow)reason="Empty your Overflow Pouch before gathering or fishing.";
 else if(!centers.length)reason="Character must be on the current scene.";
 else if(distance>limit)reason="Move closer to the resource.";
 else if(rank<1||!["harvesting","mining"].includes(node.profession)&&rank<Number(node.rank??1))reason="Requires "+(node.profession==="mining"?"Mining":node.profession==="fishing"?"Fishing":"Harvesting")+" rank "+Number(node.rank??1)+".";
 else if(node.talent&&!talents[node.talent])reason="Required talent not unlocked.";
 else if(!unused)reason="Resource exhausted.";
 else if(!remaining)reason="All remaining casts are reserved by other anglers.";
 else if(pending)reason="Another gathering attempt is in progress or awaiting GM review.";
 return {allowed:!reason,reason,distance,remaining,nearby:centers.length>0&&distance<=limit,dc:rank>=1?(node.profession==="harvesting"?botanicalDC(node,rank,talents):node.profession==="mining"?miningDC(node,rank):0):0};
}
export function nearbyHarvestNodes(nodes,contextFor){
 return nodes.filter(n=>n.profession==="harvesting").map(n=>({node:n,...gatheringAccess(n,contextFor(n))})).filter(n=>n.nearby).sort((a,b)=>a.distance-b.distance||String(a.node.name).localeCompare(String(b.node.name)));
}
