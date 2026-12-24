export function manualExpedition(scene, id) {
 return {
  version:1,id,sceneId:scene.id,name:scene.name,createdAt:Date.now(),manualMap:true,status:"paused",
  brief:"",turn:0,noise:"Normal",awareness:"Unaware",party:[],enemies:[],nodes:[],markers:[],
  rooms:[],layout:{rooms:[],paths:[]},nextRoomId:1,cleared:[],log:[],objectives:[],objectiveState:{},
  tracker:{manualTurns:false,manualSearch:true,confirmUnready:false,worldClock:false}
 };
}

export function roomRegion(scene, room) {
 const region=room?.regionId?scene?.regions?.get(room.regionId):null;
 return region?.area>0?region:null;
}

export function trackedTokenIds(plan, scene) {
 if(!plan.manualMap||plan.partyTokenIds==null)return null;
 return plan.partyTokenIds.filter(id=> {
  const token=scene?.tokens?.get(id);
  return token&&!token.hidden&&token.actor?.type==="character"&&!token.actor.getFlag("the-system","draft");
 });
}

export function updateManualRoom(plan, id, data) {
 const existing=plan.rooms.find(room=>room.id===id);
 if(id!=null&&!existing)throw Error("The room was removed.");
 if(!data.regionId||!data.name.trim())throw Error("Select a Region and enter a room name.");
 if(plan.rooms.some(room=>room.regionId===data.regionId&&room.id!==id))throw Error("This Region already belongs to another room.");
 const roomId=existing?.id??plan.nextRoomId??Math.max(0,...plan.rooms.map(room=>room.id))+1;
 const room={...existing,...data,id:roomId,name:data.name.trim()};
 const zone={id:roomId,regionId:room.regionId};
 const replace=(list,value)=>existing?list.map(row=>row.id===id?value:row):[...list,value];
 const connections=[...new Set(data.connections??[])].filter(other=>other!==roomId&&plan.rooms.some(row=>row.id===other));
 delete room.connections;
 return {
  rooms:replace(plan.rooms,room),
  layout:{...plan.layout,rooms:replace(plan.layout.rooms,zone),
   paths:[...plan.layout.paths.filter(path=>path.a!==roomId&&path.b!==roomId),...connections.map(other=>({a:roomId,b:other}))]},
  partyRoom:plan.partyRoom??roomId,
  nextRoomId:existing?plan.nextRoomId:roomId+1
 };
}

export function removeManualRoom(plan, id) {
 return {
  rooms:plan.rooms.filter(room=>room.id!==id),
  layout:{...plan.layout,rooms:plan.layout.rooms.filter(room=>room.id!==id),paths:plan.layout.paths.filter(path=>path.a!==id&&path.b!==id)},
  cleared:(plan.cleared??[]).filter(roomId=>roomId!==id),
  pending:[plan.pending?.from,plan.pending?.to].includes(id)?null:plan.pending??null,
  campRest:plan.campRest?.room===id?null:plan.campRest??null,
  nextRoomId:Math.max(plan.nextRoomId??1,id+1),
  partyRoom:plan.partyRoom===id?null:plan.partyRoom
 };
}
