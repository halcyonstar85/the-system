// A basket is validated as a whole before any inventory or currency change.
export function validateSaleBasket(entries,items,price,quote,physical,availableGold){
 if(!Array.isArray(entries)||!entries.length)throw Error("Select items to sell.");
 if(entries.length>items.length)throw Error("Invalid sale selection.");
 const seen=new Set(),lines=[];let total=0;
 for(const entry of entries){
  if(typeof entry?.id!=="string"||seen.has(entry.id))throw Error("Invalid or duplicate sale item.");
  seen.add(entry.id);
  const item=items.find(i=>(i.id??i._id)===entry.id),q=entry.quantity;
  if(!item||!physical.includes(item.type)||!Number.isSafeInteger(q)||q<1||q>10000||q>Number(item.system.quantity))throw Error("Item or quantity unavailable.");
  if(items.some(i=>i.system?.container===entry.id||i.flags?.["the-system"]?.inventoryLocation===entry.id))throw Error("Empty containers before selling them.");
  if(item.flags?.["the-system"]?.inventoryBagEquipped||item.flags?.["the-system"]?.inventoryBaseBackpack)throw Error("Unequip the bag before selling it.");
  const base=price(item),unit=quote(base);
  if(!Number.isSafeInteger(unit)||unit<0||unit!==entry.unit)throw Error("Price changed. Reopen the offer.");
  total+=unit*q;if(!Number.isSafeInteger(total))throw Error("Invalid sale total.");
  lines.push({id:entry.id,item,q,base,unit});
 }
 if(total>availableGold)throw Error("The shopkeeper cannot afford this sale.");
 return {lines,total};
}
export function basketQuantities(items,groups){
 return groups.map(g=>items.filter(i=>i.name===g.name&&i.type===g.type).reduce((n,i)=>n+Number(i.system?.quantity??0),0));
}
export function basketGroups(lines){
 const groups=[];
 for(const {item,q} of lines){let g=groups.find(g=>g.name===item.name&&g.type===item.type);if(!g){g={name:item.name,type:item.type,quantity:0};groups.push(g);}g.quantity+=q;}
 return groups;
}
export function sameTradeState(a,b){
 return !!a&&!!b&&a.wallet===b.wallet&&(Array.isArray(a.quantities)||Array.isArray(b.quantities)?Array.isArray(a.quantities)&&Array.isArray(b.quantities)&&a.quantities.length===b.quantities.length&&a.quantities.every((q,i)=>q===b.quantities[i]):a.quantity===b.quantity);
}

export function validatePurchaseBasket(entries,stock,quote,availableGold){
 if(!Array.isArray(entries)||!entries.length)throw Error("Select items to purchase.");
 if(entries.length>stock.length)throw Error("Invalid purchase selection.");
 const seen=new Set(),lines=[];let total=0;
 for(const entry of entries){
  if(typeof entry?.id!=="string"||seen.has(entry.id))throw Error("Invalid or duplicate purchase item.");
  seen.add(entry.id);
  const row=stock.find(r=>r.id===entry.id),q=entry.quantity;
  if(!row||!Number.isSafeInteger(q)||q<1||q>10000||q>Number(row.quantity))throw Error("Item or quantity unavailable.");
  const unit=quote(row.base);
  if(!Number.isSafeInteger(unit)||unit<1||unit!==entry.unit)throw Error("Price changed. Reopen the offer.");
  total+=unit*q;if(!Number.isSafeInteger(total))throw Error("Invalid purchase total.");
  lines.push({id:entry.id,row,q,base:row.base,unit});
 }
 if(total>availableGold)throw Error("Not enough money for the selected items.");
 return {lines,total};
}
