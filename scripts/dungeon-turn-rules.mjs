import {forageActorKey,gatheringBand} from "./foraging-rules.mjs";
import {roomRegion} from "./manual-expedition-model.mjs";

export const DUNGEON_ACTIONS=Object.freeze({search:"Nature Survey",gather:"Harvest / Gather",interact:"Interact",watch:"Listen / Watch",move:"Move / Explore",talk:"Talk",help:"Help",ritual:"Ritual",other:"Other Action",wait:"Wait",inspect:"Search / Investigate",rest:"Rest"});
export const NOTE_LENGTH=80;
export const cleanNote=note=>String(note??"").replace(/\s+/g," ").trim().slice(0,NOTE_LENGTH);
// "Other Action" reads as whatever the player typed.
export const actionText=record=>record.action==="other"&&record.note||DUNGEON_ACTIONS[record.action];
export const actionKey=forageActorKey;
export function roomAtPoint(plan,point,scene=globalThis.game?.scenes?.get(plan?.sceneId)){
 if(plan?.manualMap){
  const {x,y,elevation=0,level}=point;
  if(![x,y,elevation].every(Number.isFinite))return null;
  let match=null,area=Infinity;
  for(const room of plan.layout.rooms){
   const region=roomRegion(scene,room);
   if(!region||region.area>=area||level&&region.levels.size&&!region.levels.has(level))continue;
   if(region.testPoint({x,y,elevation})){match=room.id;area=region.area;}
  }
  return match;
 }
 const g=plan?.grid??{size:100,x:0,y:0},size=Number(g.size),x=(Number(point.x)-Number(g.x??0))/size,y=(Number(point.y)-Number(g.y??0))/size,z=Number(point.elevation??0);
 if(!Number.isFinite(x)||!Number.isFinite(y)||size<=0)return null;
 return plan?.layout?.rooms?.find(r=>(r.elevation==null||Number(r.elevation)===z)&&x>=r.x&&x<r.x+r.w&&y>=r.y&&y<r.y+r.h)?.id??null;
}
export function tokenOrigin(token,plan){
 const size=Number((plan?.manualMap?token.parent?.grid?.size:plan?.grid?.size)??100)||100;
 const level=typeof token.level==="string"?token.level:token.level?.id;
 return {x:Number(token.x)+Number(token.width)*size/2,y:Number(token.y)+Number(token.height)*size/2,elevation:Number(token.elevation??0),...(plan?.manualMap&&level?{level}:{})};
}
export const natureSearchDC=rank=>10+2*gatheringBand(rank);
export function sameRoomResources(nodes,{plan,origin,scene,nodeElevation=n=>n.elevation??0,nodeLevels=()=>[],assignedRoom=()=>null,used=()=>0,revealed=()=>false}){
 const room=roomAtPoint(plan,origin,scene);
 if(room===null)return [];
 return nodes.filter(n=>{
  if(!["harvesting","mining","fishing"].includes(n.profession)||n.hidden||revealed(n)||used(n)>=Number(n.uses??1))return false;
  const elevation=Number(nodeElevation(n)),levels=nodeLevels(n);
  if(elevation!==Number(origin.elevation)||origin.level&&levels.length&&!levels.includes(origin.level))return false;
  return roomAtPoint(plan,{x:n.x,y:n.y,elevation,level:origin.level},scene)===room&&(assignedRoom(n)==null||assignedRoom(n)===room);
 });
}
export function turnEntry(state,actorUuid,turn,journalId,legacy=null){
 const r=state?.entries?.[actionKey(actorUuid)];
 if(r?.turn===turn&&r.journalId===journalId)return r;
 const old=legacy?.turn===turn?legacy:null;
 const action=old?.major==="gather"?"gather":old?.pending?.mode==="manifest"?"other":old?.major==="manifest"?"other":old?.major==="search"||old?.minor==="search"?"search":"";
 return {turn,journalId,action,ready:false,spent:!!action,searchMessage:null,searchRoom:null,searchElevation:null};
}
export function changeTurnEntry(row,action,ready,note=""){
 if(!Object.hasOwn(DUNGEON_ACTIONS,action)&&action!=="")throw Error("Choose a valid dungeon-turn action.");
 if(row.spent&&action!==row.action)throw Error("This character has already taken their action this turn.");
 if(ready&&!action)throw Error("Choose an action before marking ready.");
 return {...row,action,ready:!!ready,note:action==="other"?cleanNote(note):""};
}
export function spendTurnEntry(row,action){
 if(row.ready)throw Error("Mark yourself not ready before taking an action.");
 if(row.spent)throw Error("This character has already taken their action this turn.");
 if(row.action&&row.action!==action)throw Error("This character selected a different dungeon-turn action.");
 return {...row,action,ready:false,spent:true};
}
