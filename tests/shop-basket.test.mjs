import test from "node:test";
import assert from "node:assert/strict";
import {validateSaleBasket,validatePurchaseBasket,basketGroups,basketQuantities,sameTradeState} from "../scripts/shop-basket.mjs";
const items=[{id:"a",name:"Bait",type:"loot",system:{quantity:8,price:10}},{id:"b",name:"Bait",type:"loot",system:{quantity:3,price:10}},{id:"c",name:"Rod",type:"equipment",system:{quantity:1,price:100}}];
const verify=(entries,gold=1000)=>validateSaleBasket(entries,items,i=>i.system.price,n=>n/2,["loot","equipment"],gold);
test("basket combines quantities and price, and groups recoverable stock counts",()=>{const r=verify([{id:"a",quantity:2,unit:5},{id:"b",quantity:3,unit:5},{id:"c",quantity:1,unit:50}]);assert.equal(r.total,75);const groups=basketGroups(r.lines);assert.deepEqual(basketQuantities(items,groups),[11,1]);assert.deepEqual(groups.map(g=>g.quantity),[5,1]);});
test("invalid quantities, duplicate IDs, stale prices and insufficient funds reject whole basket",()=>{for(const rows of [[{id:"a",quantity:9,unit:5}],[{id:"a",quantity:1,unit:4}],[{id:"a",quantity:1,unit:5},{id:"a",quantity:1,unit:5}],[{id:"c",quantity:1.5,unit:50}]])assert.throws(()=>verify(rows));assert.throws(()=>verify([{id:"c",quantity:1,unit:50}],49));assert.equal(items[0].system.quantity,8);});
test("batch recovery compares all quantities and still accepts legacy journals",()=>{assert.equal(sameTradeState({wallet:100,quantities:[2,3]},{wallet:100,quantities:[2,3]}),true);assert.equal(sameTradeState({wallet:100,quantities:[2,3]},{wallet:100,quantities:[2,4]}),false);assert.equal(sameTradeState({wallet:100,quantity:2},{wallet:100,quantity:2}),true);});

const stock=[{id:"a",name:"Dagger",type:"weapon",base:200,quantity:4},{id:"b",name:"Rations",type:"consumable",base:50,quantity:20}];
const buy=(entries,gold=5000)=>validatePurchaseBasket(entries,stock,base=>base,gold);
test("purchase basket combines multiple item quantities at current prices",()=>{
 const r=buy([{id:"a",quantity:2,unit:200},{id:"b",quantity:3,unit:50}]);
 assert.equal(r.total,550);assert.deepEqual(r.lines.map(l=>l.q),[2,3]);assert.equal(stock[0].quantity,4);
});
test("purchase basket rejects stale prices, duplicate IDs, missing stock, invalid quantities and insufficient funds",()=>{
 for(const entries of [[],[{id:"a",quantity:5,unit:200}],[{id:"a",quantity:1,unit:199}],[{id:"a",quantity:1,unit:200},{id:"a",quantity:1,unit:200}],[{id:"unknown",quantity:1,unit:100}],[{id:"b",quantity:1.5,unit:50}]])assert.throws(()=>buy(entries));
 assert.throws(()=>buy([{id:"a",quantity:2,unit:200},{id:"b",quantity:3,unit:50}],549));
 assert.equal(stock[0].quantity,4);
});
test("purchase recovery accounts for all pack contents and overlapping item grants",()=>{
 const grants=[{item:{name:"Explorer's Pack",type:"container"},q:2},{item:{name:"Rations",type:"consumable"},q:20},{item:{name:"Rations",type:"consumable"},q:3}];
 const groups=basketGroups(grants);assert.deepEqual(groups.map(g=>g.quantity),[2,23]);
 assert.deepEqual(basketQuantities([{name:"Rations",type:"consumable",system:{quantity:23}},{name:"Explorer's Pack",type:"container",system:{quantity:2}}],groups),[2,23]);
});
