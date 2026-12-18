import {forageActorKey,gatheringBand} from "./foraging-rules.mjs";

export const DUNGEON_ACTIONS=Object.freeze({move:"Explore",inspect:"Search · Perception",investigate:"Search · Investigation",listen:"Listen · Perception",watch:"Keep watch · Passive Perception",interact:"Interact",rest:"Rest",search:"Nature Survey",gather:"Harvest / Gather",other:"Other action",wait:"Wait"});
export const dungeonSkill=action=>({search:"nat",inspect:"prc",investigate:"inv",listen:"prc"})[action]??null;
export const actionKey=forageActorKey;
export function roomAtPoint(plan,point){
 const g=plan?.grid??{size:100,x:0,y:0},size=Number(g.size),x=(Number(point.x)-Number(g.x??0))/size,y=(Number(point.y)-Number(g.y??0))/size,z=Number(point.elevation??0);
 if(!Number.isFinite(x)||!Number.isFinite(y)||size<=0)return null;
 return plan?.layout?.rooms?.find(r=>(r.elevation==null||Number(r.elevation)===z)&&x>=r.x&&x<r.x+r.w&&y>=r.y&&y<r.y+r.h)?.id??null;
}
export function tokenOrigin(token,plan){
 const size=Number(plan?.grid?.size??100);
 return {x:Number(token.x)+Number(token.width)*size/2,y:Number(token.y)+Number(token.height)*size/2,elevation:Number(token.elevation??0)};
}
export const natureSearchDC=rank=>10+2*gatheringBand(rank);
export function sameRoomResources(nodes,{plan,origin,nodeElevation=n=>n.elevation??0,assignedRoom=()=>null,used=()=>0,revealed=()=>false}){
 const room=roomAtPoint(plan,origin);
 if(room===null)return [];
 return nodes.filter(n=>["harvesting","mining","fishing"].includes(n.profession)&&!n.hidden&&!revealed(n)&&used(n)<Number(n.uses??1)&&Number(nodeElevation(n))===Number(origin.elevation)&&roomAtPoint(plan,{x:n.x,y:n.y,elevation:nodeElevation(n)})===room&&(assignedRoom(n)==null||assignedRoom(n)===room));
}
export function turnEntry(state,actorUuid,turn,journalId,legacy=null){
 const r=state?.entries?.[actionKey(actorUuid)];
 if(r?.turn===turn&&r.journalId===journalId)return r;
 const old=legacy?.turn===turn?legacy:null;
 const action=old?.major==="gather"?"gather":old?.pending?.mode==="manifest"?"other":old?.major==="manifest"?"other":old?.major==="search"||old?.minor==="search"?"search":"";
 return {turn,journalId,action,ready:false,spent:!!action,searchMessage:null,searchRoom:null,searchElevation:null};
}
export function changeTurnEntry(row,action,ready){
 if(!Object.hasOwn(DUNGEON_ACTIONS,action)&&action!=="")throw Error("Choose a valid dungeon-turn action.");
 if(row.spent&&action!==row.action)throw Error("This character has already taken their action this turn.");
 if(ready&&!action)throw Error("Choose an action before marking ready.");
 return {...row,action,ready:!!ready};
}
export function spendTurnEntry(row,action){
 if(row.ready)throw Error("Mark yourself not ready before taking an action.");
 if(row.spent)throw Error("This character has already taken their action this turn.");
 if(row.action&&row.action!==action)throw Error("This character selected a different dungeon-turn action.");
 return {...row,action,ready:false,spent:true};
}


// Only completed, consecutive ten-minute rest actions count. A different
// action or an unready participant interrupts the streak.
export function advanceRestStreak(previous,rows,turn){
 const next={};
 for(const {actor,record} of rows){
  const key=actionKey(actor.uuid);
  if(record.ready&&record.action==="rest"){
   const prior=previous?.[key];
   const turns=prior?.lastTurn===turn-1?Number(prior.turns)+1:1;
   next[key]={turns,lastTurn:turn};
  }
 }
 return next;
}
