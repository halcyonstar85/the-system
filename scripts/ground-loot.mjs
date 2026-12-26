import {tileCenter} from "./map-geometry.mjs";
const ID="the-system";
const physical=new Set(["weapon","equipment","consumable","tool","loot","container","backpack"]);
export function dropSource(item,scene,controlled){
 const sheet=item.actor;
 const matches=[...scene.tokens].filter(token=>{
  if(token.hidden||token.actor?.type!=="character"||!token.actor.isOwner)return false;
  if(sheet.isToken)return token.id===sheet.token?.id&&sheet.token.parent?.id===scene.id;
  return token.actor.uuid===sheet.uuid||token.actorId===sheet.id;
 });
 const chosen=matches.filter(token=>controlled.some(o=>(o.document??o).id===token.id));
 const selected=chosen.length===1?chosen[0]:matches.length===1?matches[0]:null;
 if(!selected)throw Error(matches.length?"Select just one matching character token.":"No visible owned token for this character on the current scene.");
 const actor=selected.actor,source=actor.items.get(item.id);
 if(!source?.isOwner||source.type!==item.type||source.name!==item.name)
  throw Error("The selected token has a separate inventory. Open its bag to choose an item.");
 return {selected,actor,source};
}
export function validDropTarget(actor,scene,token,user){
 return !!(user?.active&&actor?.type==="character"&&actor.testUserPermission(user,"OWNER")&&
  token&&scene&&token.parent?.id===scene.id&&!token.hidden&&token.actor?.uuid===actor.uuid);
}
export function canDropItem(item,items=[]){
 if(!item||!physical.has(item.type)||!Number.isSafeInteger(Number(item.system?.quantity))||Number(item.system.quantity)<1)return false;
 const f=item.flags?.[ID]??{};
 if(f.professionAbility||f.progressionSource||f.progressionRank||f.backgroundId||f.inventoryBagEquipped)return false;
 const id=item.id??item._id;
 // Containers with contents require a linked multi-document transfer; do not
 // orphan their contents by moving only the container itself.
 return ![...items].some(i=>i!==item&&(i.system?.container?.id??i.system?.container)===id);
}
export function droppedItemData(source,quantity){
 const data=structuredClone(source);
 for(const k of ["_id","folder","ownership","sort","_stats"])delete data[k];
 data.system.quantity=quantity;
 if("equipped" in data.system)data.system.equipped=false;
 if("attuned" in data.system)data.system.attuned=false;
 if("container" in data.system)data.system.container=null;
 if(data.flags?.[ID])for(const key of ["craftWriteId","inventoryLocation","inventorySlotPosition","inventoryBagEquipped","gearSlot"])delete data.flags[ID][key];
 return data;
}
export function settleLootClaim(data,claim){
 if(claim.direction==="deposit"){
  const rows=data.rows.some(r=>r.id===claim.entry.id)?data.rows:[...data.rows,claim.entry];
  return {...data,rows,pending:null};
 }
 return {...data,rows:data.rows.map(r=>r.id===claim.row?{...r,quantity:r.quantity-claim.quantity}:r).filter(r=>r.quantity>0),pending:null};
}

export const GROUND_CHEST_RADIUS=10;
export function nearbyGroundChest(token,scene,{fading=()=>false}={}){
 const grid=Number(scene?.grid?.size)||100,unit=Number(scene?.grid?.distance)||5;
 const x=Number(token?.x)+Number(token?.width)*grid/2,y=Number(token?.y)+Number(token?.height)*grid/2;
 if(!Number.isFinite(x)||!Number.isFinite(y)||grid<=0||unit<=0)return null;
 const level=typeof token.level==="string"?token.level:token.level?.id;
 let best=null,distance=Infinity;
 for(const tile of scene.tiles??[]){
  const data=tile.getFlag?.(ID,"lootChest")??tile.flags?.[ID]?.lootChest;
  if(!data?.ground||tile.hidden||fading(tile)||!data.pending&&!data.rows?.some(row=>Number(row.quantity)>0))continue;
  const levels=Array.from(tile.levels??[]);if(level&&levels.length&&!levels.includes(level))continue;
  const center=tileCenter(tile);if(!center)continue;
  const d=Math.hypot(center.x-x,center.y-y)*unit/grid;
  if(d<=GROUND_CHEST_RADIUS+1e-6&&(d<distance||d===distance&&String(tile.id).localeCompare(String(best?.id))<0)){best=tile;distance=d;}
 }
 return best;
}
export function createGroundDropQueue(){
 const queues=new Map();
 return async (sceneId,fn)=>{
  const previous=queues.get(sceneId)??Promise.resolve();
  const task=previous.catch(()=>{}).then(fn);
  queues.set(sceneId,task);
  try{return await task;}finally{if(queues.get(sceneId)===task)queues.delete(sceneId);}
 };
}
