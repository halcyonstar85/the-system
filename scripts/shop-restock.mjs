// Stock provenance and restock quantities survive purchases and trade recovery.
// Older generated rows have a key, manually added rows a UUID, and resale rows
// contain an embedded item snapshot without either.
export function playerSoldStock(row){
 return row.stockOrigin==="player"||(!row.stockOrigin&&!!row.data&&!row.key&&!row.uuid);
}
const count=n=>Number.isSafeInteger(Number(n))&&Number(n)>=0?Number(n):0;
export function prepareRestockStock(rows=[]){
 return rows.map(row=>playerSoldStock(row)?{...row,stockOrigin:"player",restockQuantity:0}:{...row,stockOrigin:"vendor",restockQuantity:count(row.restockQuantity??row.quantity)});
}
export function restockShop(shop){
 if(shop.pending)throw Error("Shop is synchronizing a transaction.");
 const stock=prepareRestockStock(shop.stock),resale=stock.filter(playerSoldStock);
 const credit=count(shop.restockCredit)+resale.reduce((sum,row)=>sum+count(row.base)*count(row.quantity),0);
 const gold=count(shop.gold)+credit;
 if(!Number.isSafeInteger(gold))throw Error("Restock gold exceeds the supported amount.");
 const restored=stock.filter(row=>!playerSoldStock(row)).map(row=>({...row,quantity:row.restockQuantity}));
 return {stock:restored,gold,restockCredit:0,credit,liquidated:resale.reduce((sum,row)=>sum+count(row.quantity),0)};
}
