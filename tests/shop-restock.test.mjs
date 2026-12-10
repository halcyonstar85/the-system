import test from "node:test";
import assert from "node:assert/strict";
import {prepareRestockStock,playerSoldStock,restockShop} from "../scripts/shop-restock.mjs";
test("original stock returns after purchases; remaining player goods convert at full market value once",()=>{
 const initial=prepareRestockStock([{id:"a",key:"a",quantity:6,base:100},{id:"b",key:"artificial-fly:fly",data:{},quantity:2,base:50}]);
 const shop={gold:500,stock:[{...initial[0],quantity:1},{...initial[1],quantity:0},{id:"sold",stockOrigin:"player",data:{},quantity:3,base:200},{id:"alreadySold",stockOrigin:"player",quantity:0,base:900}]};
 const next=restockShop(shop);assert.equal(next.gold,1100);assert.equal(next.credit,600);assert.equal(next.liquidated,3);assert.deepEqual(next.stock.map(r=>[r.id,r.quantity,r.base]),[["a",6,100],["b",2,50]]);
 const again=restockShop(next);assert.equal(again.gold,1100);assert.equal(again.credit,0);assert.equal(shop.stock[0].quantity,1);
});
test("legacy player resale rows recognized; GM-added and artificial bait rows preserved",()=>{
 const rows=[{id:"old",data:{},quantity:2,base:80},{id:"gm",uuid:"Item.gm",quantity:4,base:20},{id:"bait",key:"artificial-fly:fly",data:{},quantity:5,base:50}];
 assert.equal(playerSoldStock(rows[0]),true);assert.equal(playerSoldStock(rows[1]),false);assert.equal(playerSoldStock(rows[2]),false);
 const result=restockShop({gold:100,stock:rows,restockCredit:90});assert.equal(result.gold,350);assert.equal(result.restockCredit,0);assert.deepEqual(result.stock.map(r=>r.restockQuantity),[4,5]);
});
test("pending trades cannot be restocked",()=>{assert.throws(()=>restockShop({pending:{id:"x"},stock:[]}),/synchronizing/);});
