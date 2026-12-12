// Resource availability is authoritative scene state, not a character's claim count.
const ID="the-system",FLAG="resourceUses";
export const nodeUseKey=node=>"n-"+encodeURIComponent(String(node.id)).replaceAll(".","%2E");
// All resource nodes are single-use deposits with a lifetime attempt budget.
export const nodePeriod=()=>"once";
export const receiptKey=(scene,node)=>"resource-receipt:"+scene.id+":"+nodeUseKey(node);
const safeCount=n=>Number.isFinite(Number(n))?Math.max(0,Math.floor(Number(n))):0;
export function resourceRecord(scene,node,day){
 const old=scene?.getFlag(ID,FLAG)?.[nodeUseKey(node)],period=nodePeriod(node,day);
 const base={period,used:safeCount(old?.used),pending:old?.pending??null,respawnAt:safeCount(old?.respawnAt),cycle:safeCount(old?.cycle)};
 if(node.profession==="fishing"){base.fishingPending=Array.isArray(old?.fishingPending)?old.fishingPending.map(p=>({...p})):[];if(base.pending&&!base.fishingPending.some(p=>p.id===base.pending.id))base.fishingPending.push(base.pending);base.pending=null;}
 return base;
}
export function resourceUsed(scene,node,day){return resourceRecord(scene,node,day).used;}
export function legacyResourceUsed(scene,node,day,actors){
 const key="node:"+scene.id+":"+node.id+":"+(node.renew==="once"&&(node.tileId||node.definition)?"once":day);
 return Math.min(safeCount(node.uses??1),actors.reduce((sum,a)=>sum+safeCount(a.getFlag(ID,"professions")?.claims?.[key]),0));
}
export async function writeResourceRecord(scene,node,record){
 const minutes=Number(node.respawnMinutes)||0;
 if(minutes>0&&record.used>=Number(node.uses??1)&&!resourcePending(record)&&!record.respawnAt)record={...record,respawnAt:Date.now()+minutes*60000};
 await scene.update({["flags."+ID+"."+FLAG+"."+nodeUseKey(node)]:record});
 const stored=scene.getFlag(ID,FLAG)?.[nodeUseKey(node)];
 if(stored?.period!==record.period||safeCount(stored.used)!==safeCount(record.used)||(stored.pending?.id??null)!==(record.pending?.id??null)||JSON.stringify(stored.fishingPending??[])!==JSON.stringify(record.fishingPending??[])||safeCount(stored.respawnAt)!==safeCount(record.respawnAt)||safeCount(stored.cycle)!==safeCount(record.cycle))throw Error("Resource use could not be verified.");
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


// A fishing node reserves capacity per encounter, rather than exclusively.
// Callers serialize these short scene writes, never the interactive encounter.
export const fishingReservations=record=>record?.fishingPending??[];
export const resourcePending=record=>!!record?.pending||fishingReservations(record).length>0;
export function reserveFishingRecord(record,request,actor,capacity){
 const pending=fishingReservations(record);
 if(pending.some(p=>p.actor===actor||p.id===request))throw Error("This character already has a fishing attempt in progress or awaiting GM review.");
 if(record.used+pending.length>=capacity)throw Error("All remaining casts are currently reserved by other anglers.");
 return {...record,pending:null,fishingPending:[...pending,{id:request,actor}]};
}
export function settleFishingRecord(record,request,receipt=null){
 const pending=fishingReservations(record);
 if(!pending.some(p=>p.id===request))throw Error("Fishing reservation no longer exists.");
 if(receipt&&receipt.id!==request)throw Error("Missing fishing receipt.");
 return {...record,pending:null,used:record.used+(receipt?.spent?1:0),fishingPending:pending.filter(p=>p.id!==request)};
}
export function createResourceQueue(){
 const queues=new Map();
 return async function serialize(key,fn){
  const previous=queues.get(key)??Promise.resolve(),task=previous.catch(()=>{}).then(fn);
  queues.set(key,task);
  try{return await task;}finally{if(queues.get(key)===task)queues.delete(key);}
 };
}
