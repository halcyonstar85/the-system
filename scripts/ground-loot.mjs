const ID="the-system";
const physical=new Set(["weapon","equipment","consumable","tool","loot","container","backpack"]);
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
 if(data.flags?.[ID])for(const key of ["craftWriteId","inventoryLocation","inventoryBagEquipped","gearSlot"])delete data.flags[ID][key];
 return data;
}
export function settleLootClaim(data,claim){
 if(claim.direction==="deposit"){
  const rows=data.rows.some(r=>r.id===claim.entry.id)?data.rows:[...data.rows,claim.entry];
  return {...data,rows,pending:null};
 }
 return {...data,rows:data.rows.map(r=>r.id===claim.row?{...r,quantity:r.quantity-claim.quantity}:r).filter(r=>r.quantity>0),pending:null};
}
