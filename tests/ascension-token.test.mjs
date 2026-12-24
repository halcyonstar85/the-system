import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import * as tokens from "../scripts/ascension-token.mjs";
import * as basket from "../scripts/shop-basket.mjs";
import {depositRows,withdrawRows,occupied,matchesReward} from "../scripts/system-cache-model.mjs";
import {eligibleStock} from "../scripts/shop-economy.mjs";
const {tokenData,cacheBonus,tokenCount,exchangeRequest}=tokens;
test("potion belt -> cache -> inventory clears equipment and placement but preserves effects",()=>{
 const potion={type:"consumable",name:"Healing",system:{type:{value:"potion"},quantity:2,equipped:true},effects:[{name:"heal"}],flags:{"the-system":{inventoryLocation:"potion-belt"}}};
 const rows=depositRows([],potion,2);
 assert.equal(occupied(rows),2);
 assert.throws(()=>depositRows(rows,potion,1,2),/free/);
 assert.equal(occupied(rows),2);
 const {reward,next}=withdrawRows(rows,0,1);
 assert.equal(next.length,1);assert.equal(reward.system.equipped,false);
 assert.equal(reward.flags["the-system"].inventoryLocation,undefined);
 assert.deepEqual(reward.effects,potion.effects);
 assert.throws(()=>depositRows([],{...potion,type:"equipment"},1));
});
test("one percent bonus only on random rewards and no ordinary shop or loot pool",()=>{
 for(const kind of ["custom","error"])assert.deepEqual(cacheBonus({kind},()=>0),[]);
 assert.equal(tokenCount(cacheBonus({kind:"material"},()=>0.00999)),1);
 assert.equal(tokenCount(cacheBonus({kind:"loot"},()=>0.01)),0);
 assert.equal(matchesReward(tokenData(),{kind:"loot"}),false);
 assert.equal(eligibleStock(tokenData(),{vendor:"general",settlement:"city"}),false);
 assert.equal(tokenCount([{...tokenData(),flags:{}}]),0);
});
const stock=["Moon","Lore"].map(id=>({id,uuid:"Compendium.world.ts-standard-ascensions.Item."+id,name:id,base:75000,quantity:2}));
test("standard stock at regular dealers uses tokens, extended stock stays separate",()=>{
 const shop={vendor:"ascension",stock:[...stock,{id:"other",uuid:"Compendium.world.ts-extended-ascensions.Item.other"}]};
 assert.equal(exchangeRequest(shop,{action:"buy",id:"Moon"}),true);
 assert.equal(exchangeRequest(shop,{action:"buy",id:"other"}),false);
 assert.throws(()=>exchangeRequest(shop,{action:"buyBasket",entries:[{id:"Moon"},{id:"other"}]}));
});
const file=readFileSync(new URL("../scripts/shops.mjs",import.meta.url),"utf8");
const part=(a,b)=>file.slice(file.indexOf(a),file.indexOf(b,file.indexOf(a)));
function exchange(count){
 const actor={uuid:"Actor.P",items:Array.from({length:count},()=>tokenData()),system:{currency:{gp:0}}};
 const shop={vendor:"sideAscension",gold:100,stock:structuredClone(stock)};
 const tile={shop,setFlag:async(_,key,s)=>tile.shop=s};
 const request={action:"buyBasket",entries:stock.map(({id})=>({id,unit:1,quantity:1}))};
 let paid=false;
 const scope={...tokens,...basket,ID:"the-system",FLAG:"shop",inventorySupplyAvailable:()=>true,walletValue:c=>c.gp*100,now:Date.now,currentDeal:()=>null,clone:structuredClone,foundry:{utils:{randomID:()=>"id"}},PHYSICAL:["consumable"],sidePackName:()=>false,cleanItem:structuredClone,cfg:t=>t.shop,shopInRange:()=>true,clearPending:(t,s)=>t.shop=s,hasReceipt:()=>paid,purchaseSource:row=>({name:row.name,type:"consumable",system:{},flags:{"the-system":{consumable:{kind:"ascension"}}}})};
 const buy=Function(...Object.keys(scope),part("function actorTradeState","// Explicitly delete")+part("async function buyBasket","export async function resolveShopAction")+";return buyBasket")(...Object.values(scope));
 const atomic=async(a,fn)=>fn({items:a.items,take:(i,q)=>i.system.quantity-=q,add:(i,q)=>{i.system.quantity=q;a.items.push(i)},shopReceipt:()=>paid=true});
 return {actor,tile,run:()=>buy(actor,tile,{},request,atomic,shop,shop)};
}
test("two crystals cost exactly two tokens across stacks with no gold or stock credit",async()=>{
 const {run,tile,actor}=exchange(2);
 await run();assert.equal(tokenCount(actor.items),0);assert.equal(tile.shop.gold,100);
 assert.deepEqual(tile.shop.stock.map(r=>r.quantity),[1,1]);
 assert.equal(actor.items.filter(i=>i.type==="consumable").length,2);
});
test("insufficient tokens leave inventory and stock untouched",async()=>{
 const {run,actor,tile}=exchange(1);await assert.rejects(run,/Ascension Tokens/);
 assert.equal(tokenCount(actor.items),1);assert.deepEqual(tile.shop.stock,stock);
});

test("cache allocation grants exactly one token to selected character and rejects non-GM clicks",async()=>{
 const src=readFileSync(new URL("../scripts/system-caches.mjs",import.meta.url),"utf8");
 assert.match(src,/data-token>Grant 1 Ascension Token/);
 const code=src.slice(src.indexOf('body.querySelector("[data-token]").onclick'),src.indexOf('body.querySelector("[data-presets]").onclick'));
 const button={},actor={name:"Recipient"},game={user:{isGM:false},actors:new Map([["pc",actor]])},items=[];
 const scope={game,body:{querySelector:s=>s==="[data-token]"?button:{value:"pc"}},tokenData,character:a=>a,serial:(_,fn)=>fn(),
 cacheInventoryTransaction:(a,fn)=>{assert.equal(a,actor);fn({add:(item,q)=>{assert.equal(q,1);items.push(item)}})},
 ui:{notifications:{info:()=>{}}},fail:e=>{throw e}};
 Function(...Object.keys(scope),"let busy=false;"+code)(...Object.values(scope));
 await button.onclick();assert.equal(items.length,0);
 game.user.isGM=true;
 await Promise.all([button.onclick(),button.onclick()]);
 assert.equal(tokenCount(items),1);
});
