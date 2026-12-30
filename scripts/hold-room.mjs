import {roomAtPoint,tokenOrigin} from "./dungeon-turn-rules.mjs";

// Hold the Room: once a character walks into a room, it stays there until the dungeon turn ends.
// Players cannot read the GM's journal, so the GM publishes only the bare room outlines.
export function holdMapText(plan){
 if(plan?.tracker?.holdRooms!==true)return "";
 return JSON.stringify({manualMap:!!plan.manualMap,sceneId:plan.sceneId,grid:plan.grid??null,
  layout:{rooms:(plan.layout?.rooms??[]).map(({id,x,y,w,h,elevation,regionId})=>({id,x,y,w,h,elevation,regionId}))}});
}

// Rooms in the order a token's middle passes through them. Hallways are null.
export function roomsAlong(map,scene,token,points){
 const at=point=>roomAtPoint(map,tokenOrigin({x:point.x,y:point.y,width:point.width??token.width,height:point.height??token.height,
  elevation:point.elevation??token.elevation,level:point.level??token.level,parent:scene},map),scene);
 const size=Number(map.manualMap?scene?.grid?.size:map.grid?.size)||100,rooms=[at(points[0])];
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],steps=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/(size/4)));
  for(let s=1;s<=steps;s++){
   const room=at(s===steps?b:{...b,x:a.x+(b.x-a.x)*s/steps,y:a.y+(b.y-a.y)*s/steps});
   if(room!==rooms.at(-1))rooms.push(room);
  }
 }
 return rooms;
}

// Returns why a move is refused ("held" or "through"), or null when it is fine.
export function holdRefusal(rooms,heldRoom){
 let held=heldRoom!=null&&heldRoom===rooms[0],entered=false;
 for(const room of rooms.slice(1)){
  if(held)return entered?"through":"held";
  if(room!=null)held=entered=true;
 }
 return null;
}

export const lastRoomEntered=rooms=>rooms.slice(1).findLast(room=>room!=null)??null;
