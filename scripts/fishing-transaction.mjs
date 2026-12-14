import {sameProfessionState} from "./profession-persistence.mjs";
const ID="the-system";
// Exclude actor presentation, HP, unrelated flags and document timestamps.
// Preserve the inventory and effective fishing stats used by the transaction.
export function fishingTransactionState(actor){
 const rows=Array.from(actor.items??[],item=>{
  const row={...(item.toObject?.()??item)};
  delete row._stats;delete row.sort;
  return row;
 }).sort((a,b)=>String(a._id??a.id).localeCompare(String(b._id??b.id)));
 const sys=actor.system??{};
 return {
  professions:actor.getFlag(ID,"professions")??{},
  items:rows,
  abilities:Object.fromEntries(Object.entries(sys.abilities??{}).map(([key,value])=>[key,value.mod])),
  survival:sys.skills?.sur?.value??0,
  proficiency:sys.attributes?.prof??0,
  fishingCheckBonus:sys.fishingCheckBonus??null,
  fishingTableBonus:sys.fishingTableBonus??null
 };
}
export function fishingStateUnchanged(before,actor){return sameProfessionState(before,fishingTransactionState(actor));}
// Once an actor write starts, missing receipts are ambiguous: preserve the
// reservation for recovery rather than risking a second reward.
export function fishingRecoveryAction(receipt,requestId,writeAttempted){
 if(receipt?.id===requestId)return "settle";
 return writeAttempted?"review":"release";
}
