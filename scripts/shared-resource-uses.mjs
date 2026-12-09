// Resource availability is authoritative scene state, not a character's claim count.
const ID="the-system",FLAG="resourceUses";
export const nodeUseKey=node=>"n-"+encodeURIComponent(String(node.id)).replaceAll(".","%2E");
// All resource nodes are single-use deposits with a lifetime attempt budget.
export const nodePeriod=()=>"once";
export const receiptKey=(scene,node)=>"resource-receipt:"+scene.id+":"+nodeUseKey(node);
const safeCount=n=>Number.isFinite(Number(n))?Math.max(0,Math.floor(Number(n))):0;
export function resourceRecord(scene,node,day){
 const old=scene?.getFlag(ID,FLAG)?.[nodeUseKey(node)],period=nodePeriod(node,day);
 return {period,used:safeCount(old?.used),pending:old?.pending??null};
}
export function resourceUsed(scene,node,day){return resourceRecord(scene,node,day).used;}
export function legacyResourceUsed(scene,node,day,actors){
 const key="node:"+scene.id+":"+node.id+":"+(node.renew==="once"&&(node.tileId||node.definition)?"once":day);
 return Math.min(safeCount(node.uses??1),actors.reduce((sum,a)=>sum+safeCount(a.getFlag(ID,"professions")?.claims?.[key]),0));
}
export async function writeResourceRecord(scene,node,record){
 await scene.update({["flags."+ID+"."+FLAG+"."+nodeUseKey(node)]:record});
 const stored=scene.getFlag(ID,FLAG)?.[nodeUseKey(node)];
 if(stored?.period!==record.period||safeCount(stored.used)!==safeCount(record.used)||(stored.pending?.id??null)!==(record.pending?.id??null))throw Error("Resource use could not be verified.");
}
export function reserveRecord(record,request,actor){
 if(record.pending)throw Error("This node already has a gathering attempt in progress or awaiting GM review.");
 return {...record,pending:{id:request,actor}};
}
export function completeRecord(record,receipt){
 if(!record.pending||receipt?.id!==record.pending.id)throw Error("Missing resource receipt.");
 return {...record,used:record.used+(receipt.spent?1:0),pending:null};
}
export function sceneActors(scene,worldActors){
 const all=new Map([...worldActors].map(a=>[a.uuid,a]));
 for(const token of scene.tokens??[])if(token.actor&&!token.actorLink)all.set(token.actor.uuid,token.actor);
 return [...all.values()];
}
export async function migrateSceneUses(scene,nodes,day,actors){
 const existing=scene.getFlag(ID,FLAG)??{},patch={};
 for(const node of nodes){
  const key=nodeUseKey(node);
  if(Object.hasOwn(existing,key))continue;
  const used=legacyResourceUsed(scene,node,day,actors);
  if(used)patch["flags."+ID+"."+FLAG+"."+key]={period:nodePeriod(node,day),used,pending:null};
 }
 if(Object.keys(patch).length)await scene.update(patch);
}
