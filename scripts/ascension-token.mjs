import {setNativeRarity} from "./item-rarity-frame.mjs";
export const TOKEN_NAME="S.I.D.E. Ascension Token";
export const tokenVendor=shop=>shop?.vendor==="sideAscension";
export const tokenPrice=n=>n+" Ascension Token"+(n===1?"":"s");
export function tokenData(){
 const system={quantity:1,source:{rules:"2014"},price:{value:0,denomination:"gp"},
  description:{value:"<p>Exchange this token for one standard Ascension Crystal at a S.I.D.E. Ascension Vendor. No gold is required.</p>"}};
 setNativeRarity(system,"rare");
 return {name:TOKEN_NAME,type:"loot",img:"modules/the-system/assets/illustrated/ascension-token.png",system,flags:{"the-system":{ascensionToken:true}}};
}
export const isToken=i=>i?.type==="loot"&&i.flags?.["the-system"]?.ascensionToken===true;
export function tokenCount(items,access=()=>true){
 let n=0;
 for(const item of items)if(isToken(item)&&access(item)&&Number.isSafeInteger(item.system.quantity)&&item.system.quantity>0)n+=item.system.quantity;
 return n;
}
export function spendTokens(tx,n){
 if(!Number.isSafeInteger(n)||n<1||tokenCount(tx.items)<n)throw Error("Not enough available Ascension Tokens.");
 for(const row of tx.items.filter(isToken)){
  const take=Math.min(n,row.system.quantity);
  if(take>0){tx.take(row,take);n-=take;}
  if(!n)return;
 }
 throw Error("Ascension Tokens changed. Retry.");
}
export function cacheBonus(spec,random=Math.random){
 return !["custom","error"].includes(spec.kind)&&random()<0.01?[tokenData()]:[];
}

export function stockCategory(shop,row){
 if(shop.vendor==="ascension"&&row.uuid?.startsWith("Compendium.world.ts-standard-ascensions.")&&!row.data)return "tokenCrystals";
 return row.category;
}
export function exchangeRequest(shop,request){
 if(tokenVendor(shop))return true;
 if(shop.vendor!=="ascension"||!["buy","buyBasket"].includes(request.action))return false;
 const ids=request.action==="buy"?[request.id]:request.entries.map(e=>e.id);
 const modes=ids.map(id=>stockCategory(shop,shop.stock.find(r=>r.id===id)??{})==="tokenCrystals");
 if(modes.some(Boolean)&&!modes.every(Boolean))throw Error("Redeem standard crystals separately from gold purchases.");
 return modes.some(Boolean);
}

export function tokenRefresh(item){
 if(!isToken(item))return null;
 const update={_id:item.id};
 if(item.img==="icons/commodities/currency/coin-engraved-octopus-gold.webp")update.img=tokenData().img;
 const desc=item.system.description?.value??"";
 if(desc.includes(" starting at character level 3"))update["system.description.value"]=desc.replace(" starting at character level 3","");
 return Object.keys(update).length>1?update:null;
}
globalThis.Hooks?.once("ready",async()=>{
 if(!game.user.isActiveGM)return;
 for(const a of game.actors){
  if(a.type!=="character")continue;
  const changes=a.items.map(tokenRefresh).filter(Boolean);
  if(changes.length)await a.updateEmbeddedDocuments("Item",changes);
 }
 const world=game.items.map(tokenRefresh).filter(Boolean);
 if(world.length)await Item.updateDocuments(world);
});
