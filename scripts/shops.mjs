import {stockCategory,exchangeRequest,tokenVendor,tokenCount,tokenPrice,spendTokens,isToken} from "./ascension-token.mjs";
import {inventorySupplyAvailable,inventoryView,PACKED_KEY,bagsOpen} from "./inventory-storage.mjs";
import {accessibleRecipeItems} from "./recipe-list-sort.mjs";
const balance=(actor,shop)=>tokenVendor(shop)?tokenCount(actor.items,inventorySupplyAvailable):walletValue(actor.system.currency);
const priceText=(shop,n)=>tokenVendor(shop)?tokenPrice(n):coloredMoney(n);
import {SHOP_SOUND_CUES,SHOP_SOUND_PRESETS,shopSounds,shopSoundEffect,safeShopAudioPath} from "./shop-sounds.mjs";
import {gatheringSound,unlockGatheringAudio} from "./gathering-ui.mjs";
import {validateSaleBasket,validatePurchaseBasket,basketQuantities,basketGroups,sameTradeState} from "./shop-basket.mjs";
import {SHOP_PANELS,shopLayout,dragShopPanel,compactShopAppearance,SHOP_LAYOUT_VERSION} from "./shop-layout.mjs";
import {renderItemTooltip,placeItemTooltip} from "./inventory-tooltip.mjs";
import {COINS,SETTLEMENTS,GRADES,VENDORS,CATEGORIES,PHYSICAL,walletValue,changeWallet,rarityTier,itemCategory,marketPrice,shopQuote,showMoney,refreshedShop,currentDeal,canBarter,generateStock,usableFishingStock,fishingShopRow,ensureBasicTackleStock,artificialFlyStock,tinkerBaitStock,SIDE_VENDOR,sidePackName,missingSidePacks} from "./shop-economy.mjs";

// Keep monetary arithmetic and plain-text notifications unchanged; color only HTML displays.
function coloredMoney(cp){return showMoney(cp).replace(/([\d,]+) (gp|sp|cp)\b/g,(_,amount,coin)=>'<span class="ts-coin ts-coin-'+coin+'" style="display:inline;font:inherit;white-space:nowrap;'+(coin==="gp"?'':'color:'+(coin==="sp"?'#c8d0da':'#d99566')+';')+'">'+amount+' '+coin+'</span>');}

import {placeNewTile,moveMapTile} from "./map-placement.mjs";
import {isFishingStorageBag,fishingStorageBagData,tackleBoxData,tackleBoxName,tackleBoxArtwork,originalTackleSource,fishingGear,fishingBait,namedFishingTackle,ordinaryFishingTackle,withoutOrdinaryTackle} from "./fishing-equipment.mjs";
import {isExplorerPack,explorerContents} from "./playtest-rewards.mjs";
import {playerSoldStock,prepareRestockStock,restockShop} from "./shop-restock.mjs";
import {tileContains,tileBounds} from "./map-geometry.mjs";
import {withinLootRange} from "./corpse-loot-tables.mjs";
const ID="the-system",FLAG="shop",ICON="modules/the-system/assets/professions/shop-marker.svg";
const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const clone=x=>foundry.utils.deepClone(x),now=()=>Number(game.time.worldTime??0);
function playShopCue(config,key){
 const cue=shopSoundEffect(config,key);if(!cue)return;
 unlockGatheringAudio();
 if(cue.effect){gatheringSound(cue.effect,"common",cue.volume);return;}
 try{const audio=new Audio(cue.path);audio.volume=.35*cue.volume;audio.play().catch(e=>console.debug(ID,"Shop custom sound",e));}catch(e){console.debug(ID,"Shop custom sound",e);}
}
const cfg=t=>t?.getFlag?.(ID,FLAG),field=(n,b)=>'<div class="form-group"><label>'+esc(n)+'</label><div class="form-fields">'+b+'</div></div>';
const select=(n,choices,value)=>'<select name="'+n+'">'+choices.map(([id,label])=>'<option value="'+esc(id)+'" '+(String(value)===String(id)?"selected":"")+'>'+esc(label)+'</option>').join("")+'</select>';
const input=(n,value,type="text")=>'<input name="'+n+'" type="'+type+'" value="'+esc(value)+'">';
const check=(n,value)=>'<input name="'+n+'" type="checkbox" '+(value?"checked":"")+'>';
const int=(x,min,max)=>{const n=Number(x);if(!Number.isSafeInteger(n)||n<min||n>max)throw Error("Invalid shop setting: "+x);return n;};
async function dialog(title,content,keys,action="Continue",width=520){
 return foundry.applications.api.DialogV2.wait({classes:["ts-holographic-dialog","ts-shop-category"],window:{title},position:{width},content,buttons:[{action:"ok",label:action,callback:(_e,b)=>Object.fromEntries(keys.map(k=>[k,b.form.elements[k]?.type==="checkbox"?b.form.elements[k].checked:b.form.elements[k]?.value]))},{action:"cancel",label:"Cancel",callback:()=>null}],close:()=>null});
}
async function confirmShop(title,content,action="Confirm"){
 return foundry.applications.api.DialogV2.wait({classes:["ts-holographic-dialog","ts-shop-category","ts-shop-confirm"],window:{title},position:{width:440},content,buttons:[{action:"confirm",label:action,callback:()=>true},{action:"cancel",label:"Cancel",callback:()=>false,default:true}],close:()=>false});
}
function cleanItem(d){const data=clone(d.toObject?d.toObject():d);for(const k of ["_id","_stats","folder","ownership","sort"])delete data[k];data.system??={};data.system.quantity=1;if("equipped" in data.system)data.system.equipped=false;if("attuned" in data.system)data.system.attuned=false;if("container" in data.system)data.system.container=null;const f=data.flags?.[ID];if(f)for(const key of ["inventoryBagEquipped","inventoryBagSlot","inventoryBaseBackpack","inventoryLocation","inventorySlotPosition","gearSlot","guildBankTransfer","guildBankBag"])delete f[key];return tackleBoxData(data);}
const packNames=new Set(["ts-prof-materials","ts-prof-crafted","ts-prof-kits","ts-prof-training","ts-recipes-trainer","ts-standard-ascensions","ts-extended-ascensions","ts-fishing-ascensions","ts-general-books","ts-class-books"]);
async function stockSources(config){
 if(config.vendor==="sideAscension"){
  const pack=game.packs.get("world.ts-standard-ascensions");
  if(!pack)throw Error("Build the Standard Ascension Crystals compendium first.");
  const docs=await pack.getDocuments();
  const {CLASSES}=await import("./skill-catalogue.mjs");
  const {subclassKey}=await import("./progression-source-model.mjs");
  const present=new Set(docs.map(d=>d.flags?.[ID]?.consumable).filter(c=>c?.kind==="ascension").map(c=>c.cls+":"+subclassKey(c.cls,c.name)));
  const missing=Object.entries(CLASSES).flatMap(([cls,names])=>names.filter(name=>!present.has(cls+":"+subclassKey(cls,name))).map(name=>cls+" / "+name));
  if(missing.length)ui.notifications.warn("Standard crystals missing from the compendium: "+missing.join(", "));
  return docs;
 }
 const result=[],seen=new Set(),missing=[];
 const add=d=>{if(isToken(d)||ordinaryFishingTackle(d)||!PHYSICAL.includes(d.type)||d.system?.source?.rules==="2024"||d.system?.identified===false)return;if(itemCategory(d)==="fishing"&&!usableFishingStock(d))return;const key=d.name.toLowerCase()+":"+d.type+":"+rarityTier(d);if(seen.has(key))return;seen.add(key);result.push(d);};
 const packs=[...game.packs].filter(p=>p.documentName==="Item"&&(p.collection.startsWith("dnd5e.")&&!/2024|2025/i.test(p.collection)||config.vendor===SIDE_VENDOR&&/ddb-(?:items|equipment|weapons|armor|tools)(?:$|[-.])/i.test(p.collection)||p.collection.startsWith("io-wsd-fishing.")&&/equipment/i.test(p.collection)||p.collection.startsWith("world.ts-")&&packNames.has(p.collection.slice(6))||config.extraPacks?.includes(p.collection)));
 packs.sort((a,b)=>Number(b.collection.startsWith("io-wsd-fishing."))-Number(a.collection.startsWith("io-wsd-fishing.")));
 for(const pack of packs){try{const docs=await pack.getDocuments();for(const d of docs)add(d);}catch(e){missing.push(pack.collection);}}
 for(const d of game.items)add(d);
 if(missing.length)ui.notifications.warn("Unreadable shop sources: "+missing.join(", "));
 return result;
}
export async function configureShop(){
 if(!game.user.isGM||!canvas.scene)throw Error("Open a scene as GM.");
 const scene=canvas.scene,tiles=[...scene.tiles].filter(cfg),choice=await dialog("Shop Manager",field("Shop",select("tile",[["new","Create new shop"],...tiles.map(t=>[t.id,cfg(t).name])],"new"))+field("Action",select("action",[["edit","Create / edit"],["stock","Manage inventory"],["move","Move on map"],["delete","Delete shop"],["recover","Repair unresolved transaction (emergency only)"]],"edit")),["tile","action"]);
 if(!choice)return;const tile=choice.tile==="new"?null:scene.tiles.get(choice.tile);let old=cfg(tile);
 if(choice.action!=="edit"&&!old)throw Error("Select an existing shop.");
 if(old?.pending&&!locks.has(tile.uuid)){
  locks.add(tile.uuid);try{await recoverShop(tile);old=cfg(tile);}catch(e){if(choice.action!=="recover")throw e;}finally{locks.delete(tile.uuid);}
 }
 if(choice.action==="move")return moveMapTile(scene,tile);
 if(choice.action==="delete"){if(old.pending)throw Error("Shop is processing an unresolved transaction.");if(await confirmShop("Delete Shop","<p>Delete this shop and all its inventory?</p>","Delete Shop"))await tile.delete();return;}
 if(choice.action==="recover"){if(!old.pending){ui.notifications.info("No unresolved transaction.");return;}if(locks.has(tile.uuid))throw Error("Shop is processing a transaction.");const p=old.pending;const a=await fromUuid(p.actor);const committed=hasReceipt(a,p.id);const yes=await confirmShop("Emergency Shop Repair","<p>"+esc(p.description)+"</p><p>Character: "+esc(a?.name??"Not found")+". Receipt: "+(committed?"Saved":"Not found")+". Only continue after checking and correcting any partial inventory or coin changes. "+(committed?"Finalize shop changes.":"Restore prior shop state.")+"</p>",committed?"Finalize":"Restore");if(yes){if(cfg(tile)?.pending?.id!==p.id||locks.has(tile.uuid))throw Error("Transaction changed. Reopen shop manager.");locks.add(tile.uuid);try{await clearPending(tile,committed?p.after:p.before);}finally{locks.delete(tile.uuid);}}return;}
 if(old?.pending)throw Error("Shop is processing an unresolved transaction.");
 if(choice.action==="stock")return manageInventory(tile);
 const first=await dialog("Shop Configuration",field("Shop name",input("name",old?.name??""))+field("Vendor",select("vendor",Object.entries(VENDORS).map(([k,v])=>[k,v.name]),old?.vendor??"general"))+field("Settlement",select("settlement",Object.entries(SETTLEMENTS).map(([k,v])=>[k,v.name]),old?.settlement??"town"))+field("Vendor grade",select("grade",GRADES.map((n,i)=>[i,n]),old?.grade??0))+field("Shopkeeper",select("keeper",[["","No NPC"],...[...game.actors].filter(a=>a.type==="npc").sort((a,b)=>a.name.localeCompare(b.name)).map(a=>[a.id,a.name])],old?.keeper??""))+field("Friendly (guaranteed barter)",check("friendly",old?.friendly??false))+field("Guild-affiliated vendor",check("guildAffiliated",old?.guildAffiliated??false)),["name","vendor","settlement","grade","keeper","friendly","guildAffiliated"]);
 if(!first)return;const size=SETTLEMENTS[first.settlement];if(!size||!VENDORS[first.vendor])throw Error("Invalid vendor settings.");
 const keeper=game.actors.get(first.keeper),grade=int(first.grade,0,4);
 const same=old&&old.settlement===first.settlement;
 const second=await dialog("Shopfront & Economy",field("Daily reserve (gp)",input("reserve",same?old.reserve/100:size.gold,"number"))+field("Current shop funds (gp)",input("cash",old?old.gold/100:size.gold,"number"))+field("Barter DC",input("dc",same?old.dc:size.dc,"number"))+(first.vendor==="sideAscension"?'<p>One S.I.D.E. Ascension Token per standard crystal. Gold and barter do not apply.</p>':first.vendor===SIDE_VENDOR?'<p>Complete starting equipment stock · settlement, grade and random stock limits do not restrict this vendor.</p>':field("Distinct stock entries",input("stockCount",same?old.stockCount??size.stock:size.stock,"number")))+field("Background image path",input("background",old?.background??""))+field("Shopkeeper image path",input("portrait",old?.portrait??keeper?.img??""))+field("Portrait horizontal position (%)",input("portraitX",compactShopAppearance(old??{}).portraitX,"number"))+field("Portrait vertical position (%)",input("portraitY",old?.portraitY??100,"number"))+field("Portrait height (%)",input("portraitScale",old?.portraitScale??92,"number"))+field("Additional item compendium IDs (comma-separated)",input("extraPacks",old?.extraPacks?.join(",")??""))+field("Generate / replace stock",check("generate",!old||old.vendor!==first.vendor))+field("Hidden from players",check("hidden",tile?.hidden??false)),["reserve","cash","dc","stockCount","background","portrait","portraitX","portraitY","portraitScale","extraPacks","generate","hidden"],old?"Save Shop":"Place Shop",580);
 if(!second)return;
 const reserve=int(second.reserve,0,1000000)*100,cash=int(Math.round(Number(second.cash)*100),0,100000000);
 const shop={name:first.name.trim()||VENDORS[first.vendor].name,vendor:first.vendor,settlement:first.settlement,grade,keeper:first.keeper,friendly:first.friendly,guildAffiliated:first.guildAffiliated,reserve,dc:int(second.dc,5,35),stockCount:["sideAscension",SIDE_VENDOR].includes(first.vendor)?200:int(second.stockCount,1,200),background:second.background.trim(),portrait:second.portrait.trim(),portraitX:int(second.portraitX,-100,200),portraitY:int(second.portraitY,-100,200),portraitScale:int(second.portraitScale,10,200),extraPacks:second.extraPacks.split(",").map(s=>s.trim()).filter(Boolean),gold:cash,lastRefill:old?.lastRefill??now(),barter:old?.barter??{},stock:prepareRestockStock(withoutOrdinaryTackle(old?.stock??[])),restockCredit:old?.restockCredit??0,pending:null,artificialFlyStockVersion:old?.artificialFlyStockVersion??0,tinkerBaitStockVersion:old?.tinkerBaitStockVersion??0,layout:compactShopAppearance(old??{}).layout,layoutVersion:SHOP_LAYOUT_VERSION,sounds:shopSounds(old?.sounds)};
 if(second.generate||first.vendor==="sideAscension"&&old?.vendor!==first.vendor){if(old&&!await confirmShop("Replace Stock","<p>Replace the current inventory, including items sold by players?</p>","Replace Stock"))return;const sources=await stockSources(shop);shop.stock=prepareRestockStock(generateStock(sources,shop).map(r=>({...r,id:foundry.utils.randomID()})));if(shop.vendor===SIDE_VENDOR){const missing=missingSidePacks(sources);if(missing.length)ui.notifications.warn("Starting equipment packs missing from installed compendiums: "+missing.join(", "));}shop.artificialFlyStockVersion=shop.vendor==="fishing"?1:0;shop.tinkerBaitStockVersion=shop.vendor==="fishing"?1:0;if(!shop.stock.length)ui.notifications.warn("No matching inventory. Build the relevant compendiums or add item sources.");}
 if(canvas.scene?.id!==scene.id)throw Error("Scene changed.");
 if(tile){if(cfg(tile)?.pending||JSON.stringify(cfg(tile))!==JSON.stringify(old))throw Error("Shop changed while editing. Reopen settings.");await tile.update({hidden:second.hidden,"flags.the-system.shop":shop});}
 else{const g=Number(scene.grid?.size)||100;if(!await placeNewTile(scene,{width:g,height:g,hidden:second.hidden,texture:{src:ICON},flags:{[ID]:{[FLAG]:shop}}},shop.name))return;}
 ui.notifications.info(shop.name+" saved · "+shop.stock.length+" stock entries.");
}
const shopPath="flags."+ID+"."+FLAG+".";
async function saveShopFields(tile,expected,fields){
 if(!game.user.isGM||!tile.parent?.tiles?.get(tile.id))throw Error("GM shop access required.");
 if(locks.has(tile.uuid))throw Error("Shop is processing a transaction. Try again.");
 locks.add(tile.uuid);
 try{
  const live=cfg(tile);
  if(!live||live.pending)throw Error("Shop is synchronizing a transaction. Reopen it before editing.");
  for(const key of Object.keys(expected))if(JSON.stringify(live[key])!==JSON.stringify(expected[key]))throw Error("Shop changed while editing. Reopen the editor.");
  await tile.update(Object.fromEntries(Object.entries(fields).map(([key,value])=>[shopPath+key,value])));
 }finally{locks.delete(tile.uuid);}
}
async function findStockItem(){
 const query=await dialog("Find Item",field("Search item names",input("search",""))+field("Or paste item UUID",input("uuid","")),["search","uuid"],"Find Item");
 if(!query)return null;
 if(query.uuid.trim())return fromUuid(query.uuid.trim());
 const term=query.search.trim().toLowerCase();
 if(!term)throw Error("Enter an item name or UUID.");
 const matches=[];
 for(const item of game.items)if(PHYSICAL.includes(item.type)&&item.name.toLowerCase().includes(term))matches.push([item.uuid,item.name+" · World Items"]);
 for(const pack of game.packs){
  if(pack.documentName!=="Item")continue;
  try{const index=await pack.getIndex({fields:["type"]});for(const item of index)if(PHYSICAL.includes(item.type)&&item.name.toLowerCase().includes(term))matches.push([item.uuid??("Compendium."+pack.collection+".Item."+item._id),item.name+" · "+pack.title]);}catch(e){console.warn(ID,"Shop item search could not read",pack.collection,e);}
 }
 matches.sort((a,b)=>a[1].localeCompare(b[1]));
 if(!matches.length)throw Error("No matching items.");
 const pick=await dialog("Select Item",field("Item",select("uuid",matches.slice(0,300),matches[0][0]))+(matches.length>300?"<p>Showing the first 300 results. Use a more specific search for other items.</p>":""),["uuid"],"Add Item");
 return pick?fromUuid(pick.uuid):null;
}
async function manageInventory(tile){
 if(!game.user.isGM)throw Error("GM only.");
 let old=cfg(tile);if(!old||old.pending)throw Error("Shop is synchronizing a transaction. Reopen before editing.");
 let rows=clone(prepareRestockStock(ensureBasicTackleStock(withoutOrdinaryTackle(old.stock).map(row=>fishingShopRow(row)),old,()=>foundry.utils.randomID())));
 while(true){
  const legacy=(old.stock??[]).some(r=>!playerSoldStock(r)&&r.restockQuantity==null);
  const html='<p>Set current stock, restock quantities and market values (gp). Player-sold items are liquidated at their listed value when restocking.</p>'+(legacy?'<p>Original quantities were not recorded for this older shop. Adjust the restock quantities as needed; current quantities are used initially.</p>':"")+'<div class="ts-stock-head"><span>Item</span><span>Current</span><span>Restock</span><span>Value (gp)</span><span>Remove</span></div><div class="ts-stock-editor">'+rows.map(r=>'<div class="ts-stock-line" data-id="'+esc(r.id)+'"><div><img src="'+esc(r.img||"icons/svg/item-bag.svg")+'" alt=""><span><b style="color:'+rarityColor(r.tier)+'">'+esc(r.name)+'</b><small>'+esc(playerSoldStock(r)?"Player-sold · liquidate on restock":CATEGORIES[r.category]??r.type)+'</small></span></div><input aria-label="Quantity" type="number" min="0" max="100000" step="1" name="q_'+esc(r.id)+'" value="'+r.quantity+'"><input aria-label="Restock quantity" type="number" min="0" max="100000" step="1" name="restock_'+esc(r.id)+'" value="'+r.restockQuantity+'" '+(playerSoldStock(r)?"disabled":"")+'> <input aria-label="Market value in gold" type="number" min="0" max="1000000" step="0.01" name="p_'+esc(r.id)+'" value="'+(r.base/100)+'"><input aria-label="Remove item" type="checkbox" name="remove_'+esc(r.id)+'"></div>').join("")+'</div>';
  const collect=(_e,b)=>{const form=b.form;return rows.map(r=>{const q=form.elements["q_"+r.id],p=form.elements["p_"+r.id];if(!q.value.trim()||!p.value.trim())throw Error("Enter a quantity and price for every item.");return {...r,quantity:int(q.value,0,100000),restockQuantity:playerSoldStock(r)?0:int(form.elements["restock_"+r.id].value,0,100000),base:int(Math.round(Number(p.value)*100),0,100000000),remove:form.elements["remove_"+r.id].checked};}).filter(r=>!r.remove).map(({remove,...r})=>r);};
  const result=await foundry.applications.api.DialogV2.wait({classes:["ts-holographic-dialog","ts-shop-category"],window:{title:"Inventory · "+old.name},position:{width:760},content:html,buttons:[{action:"save",label:"Save Inventory",callback:(e,b)=>({action:"save",rows:collect(e,b)})},{action:"add",label:"Add Item",callback:(e,b)=>({action:"add",rows:collect(e,b)})},{action:"restock",label:"Restock",icon:"fas fa-boxes-stacked",callback:(e,b)=>({action:"restock",rows:collect(e,b)})},{action:"cancel",label:"Cancel",callback:()=>null}],close:()=>null});
  if(!result)return;
  rows=result.rows;
  if(result.action==="save"){await saveShopFields(tile,{stock:old.stock},{stock:rows});ui.notifications.info("Shop inventory saved.");return;}
  if(result.action==="restock"){
   const next=restockShop({...old,stock:ensureBasicTackleStock(rows,old,()=>foundry.utils.randomID())});
   if(!await confirmShop("Restock "+old.name,"<p>Restore vendor stock to its restock quantities and liquidate "+next.liquidated+" remaining player-sold items?</p><p>Gold added: <b>"+coloredMoney(next.credit)+"</b> · New shop funds: <b>"+coloredMoney(next.gold)+"</b>.</p>","Restock"))continue;
   await saveShopFields(tile,{stock:old.stock,gold:old.gold,restockCredit:old.restockCredit},{stock:next.stock,gold:next.gold,restockCredit:0});
   ui.notifications.info(old.name+" restocked · "+showMoney(next.credit)+" added to shop funds.");
   old=cfg(tile);rows=clone(prepareRestockStock(old.stock));continue;
  }
  try{
   const item=await findStockItem();if(!item)continue;
   if(item.documentName!=="Item"||!PHYSICAL.includes(item.type))throw Error("Select a valid inventory item.");
   if(ordinaryFishingTackle(item)||namedFishingTackle(item)&&!usableFishingStock(item))throw Error("Select the functional profession Fishing Tackle, not the ordinary loot item.");
   const existing=rows.find(r=>r.uuid===item.uuid);
   if(existing){existing.quantity=Math.min(100000,existing.quantity+1);if(!playerSoldStock(existing))existing.restockQuantity=Math.min(100000,existing.restockQuantity+1);continue;}
   rows.push(fishingShopRow({id:foundry.utils.randomID(),uuid:item.uuid,name:item.name,img:item.img,type:item.type,category:itemCategory(item),tier:rarityTier(item),base:marketPrice(item),quantity:1,stockOrigin:"vendor",restockQuantity:1},item));
  }catch(e){ui.notifications.warn(e.message);}
 }
}
export function shopInRange(actor,tile,user=game.user){
 if(!tile||tile.documentName!=="Tile"||!tile.parent?.tiles?.get(tile.id)||!cfg(tile)||tile.hidden&&!user.isGM)return false;
 const b=tileBounds(tile);if(!b)return false;
 return [...tile.parent.tokens].some(t=>t.actor?.uuid===actor?.uuid&&!t.hidden&&(user.isGM||t.disposition===1)&&withinLootRange(t,{...b,tile:true},Number(tile.parent.grid?.size)||100));
}
export function hitShop(actor,point){
 for(const tile of canvas.scene?.tiles??[]){if(!cfg(tile)||!tileContains(tile,point)||!shopInRange(actor,tile))continue;if(!game.user.isGM&&canvas.visibility?.tokenVision&&!canvas.visibility.testVisibility(point,{tolerance:2}))continue;return {id:"shop:"+tile.id,profession:"shop",tileUuid:tile.uuid};}return null;
}
const locks=new Set();
const hasReceipt=(actor,id)=>actor?.getFlag(ID,"shopReceipts")?.[id]===true||actor?.getFlag(ID,"shopReceipt")===id;
function actorTradeState(actor,check){
 if(!actor||!check)return null;
 if(Array.isArray(check.groups))return {wallet:walletValue(actor.system.currency),quantities:[...basketQuantities([...actor.items],check.groups),...(check.tokens?[tokenCount(actor.items)]:[])]};
 const quantity=check.itemId?Number(actor.items.get(check.itemId)?.system.quantity??0):[...actor.items].filter(i=>i.name===check.name&&i.type===check.type).reduce((n,i)=>n+Number(i.system.quantity??0),0);
 return {wallet:walletValue(actor.system.currency),quantity};
}
const matches=sameTradeState;
// Explicitly delete the journal rather than merging a null into the stored object.
async function clearPending(tile,state){
 const {pending,...shop}=state;
 await tile.update({["flags."+ID+"."+FLAG]:{...shop,"-=pending":null}});
 if(cfg(tile)?.pending)throw Error("Shop synchronization is incomplete; reopen the shop to retry.");
}
async function recoverShop(tile){
 const p=cfg(tile)?.pending;if(!p)return null;
 const actor=await fromUuid(p.actor);
 if(!actor)throw Error("Shop recovery cannot locate the transaction character.");
 const receipt=hasReceipt(actor,p.id),actual=actorTradeState(actor,p.check);
 let result;
 if(p.check){
  if(matches(actual,p.check.after))result="committed";
  else if(!receipt&&matches(actual,p.check.before))result="cancelled";
 }else if(receipt)result="committed"; // Older saved journals have only the receipt.
 if(!result)throw Error("Shop recovery cannot verify the previous trade. No new trade was processed.");
 await clearPending(tile,result==="committed"?p.after:p.before);
 return result;
}
async function sellBasket(actor,tile,requester,request,atomic,old,shop){
 const deal=currentDeal(shop,actor.uuid,now()),quote=base=>backgroundShopQuote(base,deal,actor,shop).sell;
 const {lines,total}=validateSaleBasket(request.entries,[...actor.items],marketPrice,quote,PHYSICAL,shop.gold);
 const next=clone(shop);next.gold-=total;
 for(const line of lines){
  const data=cleanItem(line.item);data.system.price={value:line.base/100,denomination:"gp"};
  if(!ordinaryFishingTackle(data))next.stock.push({id:foundry.utils.randomID(),name:data.name,img:data.img,type:data.type,category:itemCategory(data),tier:rarityTier(data),base:line.base,quantity:line.q,data,stockOrigin:"player",restockQuantity:0});
  else next.restockCredit=(next.restockCredit??0)+line.base*line.q;
 }
 const id=foundry.utils.randomID(24),groups=basketGroups(lines),check={groups};
 check.before=actorTradeState(actor,check);check.after={wallet:check.before.wallet+total,quantities:check.before.quantities.map((q,i)=>q-groups[i].quantity)};
 const quantity=lines.reduce((n,l)=>n+l.q,0),result={quantity,types:lines.length,total};
 const pending={id,actor:actor.uuid,description:"Sell "+quantity+" items ("+lines.length+" types) for "+showMoney(total),before:shop,after:next,check};
 if(JSON.stringify(cfg(tile))!==JSON.stringify(old)||!shopInRange(actor,tile,requester))throw Error("Shop changed. Reopen the offer.");
 await tile.setFlag(ID,FLAG,{...shop,pending});
 try{
  await atomic(actor,tx=>{
   const live=validateSaleBasket(request.entries,tx.items,marketPrice,quote,PHYSICAL,shop.gold);
   if(live.total!==total||live.lines.some((l,i)=>l.base!==lines[i].base||l.item.name!==lines[i].item.name||l.item.type!==lines[i].item.type))throw Error("Items changed. Reopen the offer.");
   for(const line of live.lines)tx.take(line.item,line.q);
   tx.shopMoney(total);tx.shopReceipt(id);
  });
 }catch(e){console.error(ID,"Shop basket interrupted",id,e);if(await recoverShop(tile)==="committed")return result;throw Error("Sale cancelled; no items or coins transferred. "+e.message);}
 if(!hasReceipt(actor,id)){if(await recoverShop(tile)==="committed")return result;throw Error("Sale cancelled; no items or coins transferred.");}
 try{await clearPending(tile,next);}catch(e){console.warn(ID,"Sale saved; shop synchronization will retry",id,e);}
 return result;
}

async function purchaseSource(row){
 if(ordinaryFishingTackle(row))throw Error("Ordinary Fishing Tackle is not profession equipment. No money was charged; reopen the shop.");
 let source=row.data??await fromUuid(row.uuid);
 if(source&&fishingGear(source)&&!ordinaryFishingTackle(source)&&namedFishingTackle(source)){
  const data=source.toObject?.()??source,original=await originalTackleSource(data);
  source=tackleBoxData(data,original);
 }
 if(namedFishingTackle(row)&&(!source||!usableFishingStock(source)))throw Error("This is not usable profession Fishing Tackle. No money was charged; reopen the shop.");
 if(row.category==="fishing"&&(!source||!usableFishingStock(source))){
  const pack=game.packs.get("io-wsd-fishing.io-wsd-fishing-equipment");
  const index=pack?await pack.getIndex():[];
  for(const entry of index){
   if(tackleBoxName(entry.name)!==tackleBoxName(row.name))continue;
   const candidate=await pack.getDocument(entry._id??entry.id);
   if(candidate&&usableFishingStock(candidate)){source=candidate;break;}
  }
  if(!source||!usableFishingStock(source))throw Error("This stock item is not usable fishing equipment. No money was charged; ask the GM to restock.");
 }
 return source;
}
async function expandPackContents(source,shop,name){
 let expanded=[];
 if(typeof Item.implementation.createWithContents==="function"&&source instanceof Item){
  try{expanded=await Item.implementation.createWithContents([source])??[];}catch(e){console.warn(ID,"Native pack expansion failed",name,e);}
 }
 if(expanded.length>1)return expanded.slice(1).map(d=>({data:cleanItem(d),quantity:Math.max(1,Number(d.system?.quantity)||1)}));
 if(!isExplorerPack(name))throw Error("Equipment pack is missing its contents. Ask the GM to check the compendium.");
 const available=await stockSources(shop);
 return explorerContents(available).map(({source,q})=>({data:cleanItem(source),quantity:q}));
}
async function buyBasket(actor,tile,requester,request,atomic,old,shop){
 const deal=currentDeal(shop,actor.uuid,now()),quote=base=>exchange?1:backgroundShopQuote(base,deal,actor,shop).buy;
 const exchange=exchangeRequest(shop,request);
 const {lines,total}=validatePurchaseBasket(request.entries,shop.stock,quote,exchange?Number.MAX_SAFE_INTEGER:balance(actor,shop));
 if(exchange&&total>tokenCount(actor.items,inventorySupplyAvailable))throw Error("Not enough available Ascension Tokens.");
 const grants=[];
 for(const line of lines){
  const source=await purchaseSource(line.row);
  if(exchange&&(!line.row.uuid?.startsWith("Compendium.world.ts-standard-ascensions.")||line.row.data||source?.flags?.[ID]?.consumable?.kind!=="ascension"))throw Error("Only standard Ascension Crystals can be redeemed.");
  if(!source||!PHYSICAL.includes(source.type))throw Error("Source item missing. Ask the GM to restock.");
  const data=cleanItem(source);
  const pack=sidePackName(line.row.name);
  data.system.price={value:pack?0:line.base/100,denomination:"gp"};
  grants.push({item:data,q:line.q});
  if(pack){
   for(const entry of await expandPackContents(source,shop,line.row.name)){
    const q=entry.quantity*line.q;
    if(!Number.isSafeInteger(q)||q<1)throw Error("Invalid equipment pack quantity.");
    grants.push({item:entry.data,q});
   }
  }
 }
 const next=clone(shop);if(!exchange)next.gold+=total;
 for(const line of lines)next.stock.find(r=>r.id===line.id).quantity-=line.q;
 const id=foundry.utils.randomID(24),groups=basketGroups(grants),check={groups,tokens:exchange};
 check.before=actorTradeState(actor,check);check.after={wallet:check.before.wallet-(exchange?0:total),quantities:check.before.quantities.map((q,i)=>i===groups.length?q-total:q+groups[i].quantity)};
 const quantity=lines.reduce((n,l)=>n+l.q,0),result={quantity,types:lines.length,total};
 const pending={id,actor:actor.uuid,description:"Purchase "+quantity+" items ("+lines.length+" types) for "+(exchange?tokenPrice(total):showMoney(total)),before:shop,after:next,check};
 if(JSON.stringify(cfg(tile))!==JSON.stringify(old)||!shopInRange(actor,tile,requester)||currentDeal(shop,actor.uuid,now())!==deal)throw Error("Shop changed. Reopen the offer.");
 await tile.setFlag(ID,FLAG,{...shop,pending});
 try{
  await atomic(actor,tx=>{
   validatePurchaseBasket(request.entries,shop.stock,quote,exchange?tokenCount(tx.items):walletValue(actor.system.currency));
   if(exchange)spendTokens(tx,total);else tx.shopMoney(-total);
   for(const {item,q} of grants){if(item.flags?.[ID]?.artificialFly){for(let n=0;n<q;n++)tx.add(item,1);}else tx.add(item,q);}
   tx.shopReceipt(id);
  });
 }catch(e){console.error(ID,"Purchase basket interrupted",id,e);if(await recoverShop(tile)==="committed")return result;throw Error("Purchase cancelled; no items or coins transferred. "+e.message);}
 if(!hasReceipt(actor,id)){if(await recoverShop(tile)==="committed")return result;throw Error("Purchase cancelled; no items or coins transferred.");}
 if(!matches(actorTradeState(actor,check),check.after))throw Error("Purchase receipt exists but inventory verification failed. Ask the GM to inspect the transaction; do not retry.");
 try{await clearPending(tile,next);}catch(e){console.warn(ID,"Purchase saved; shop synchronization will retry",id,e);}
 return result;
}

export async function resolveShopAction(actor,tile,requester,request,atomic){
 if(!requester?.active||!actor?.testUserPermission(requester,"OWNER")||actor.type!=="character"||!shopInRange(actor,tile,requester)||requester.viewedScene&&requester.viewedScene!==tile.parent.id)throw Error("Select your character near the shop.");
 if(locks.has(tile.uuid))throw Error("Shop is processing another transaction. Try again.");
 locks.add(tile.uuid);
 try{
  if(cfg(tile)?.pending)await recoverShop(tile);
  const old=cfg(tile);
  const shop=clone(refreshedShop(old,now())),key=actor.uuid;
  // Resolve older rows as well: saved display metadata may not match the source.
  const checked=await Promise.all(shop.stock.map(async row=>{
   if(!namedFishingTackle(row)&&!isFishingStorageBag(row.data)&&!/angler.s tackle bag/i.test(row.name))return row;
   try{
    const source=row.data??await fromUuid(row.uuid);
    if(!source)return row; // preserve a temporarily unavailable source and its stock
    if(!usableFishingStock(source))return null;
    const data=source.toObject?.()??source,original=await originalTackleSource({...data,system:{...data.system,quantity:1}});
    const box=tackleBoxData({...data,system:{...data.system,quantity:1}},original);
    return {...fishingShopRow(row,box),name:box.name,img:box.img,...(row.data?{data:box}:{})};
   }catch(e){console.warn(ID,"Fishing shop stock source temporarily unavailable",row.name,e);return row;}
  }));
  shop.stock=ensureBasicTackleStock(checked.filter(Boolean),shop,()=>foundry.utils.randomID());
  if(shop.vendor==="fishing"&&!shop.artificialFlyStockVersion){for(const row of artificialFlyStock(shop))if(!shop.stock.some(r=>r.name===row.name))shop.stock.push({...row,id:foundry.utils.randomID()});shop.artificialFlyStockVersion=1;}
  if(shop.vendor==="fishing"&&!shop.tinkerBaitStockVersion){for(const row of tinkerBaitStock(shop))if(!shop.stock.some(r=>r.name===row.name))shop.stock.push({...row,id:foundry.utils.randomID()});shop.tinkerBaitStockVersion=1;}
  shop.stock=prepareRestockStock(shop.stock);
  if(exchangeRequest(shop,request)){
   if(request.action==="buy")request={action:"buyBasket",entries:[{id:request.id,quantity:request.quantity??1,unit:request.unit}]};
   if(!["refresh","buyBasket"].includes(request.action))throw Error("This vendor only exchanges Ascension Tokens.");
  }
  if(request.action==="sell"&&isToken(actor.items.get(request.id))||request.action==="sellBasket"&&request.entries?.some(e=>isToken(actor.items.get(e.id))))throw Error("Ascension Tokens cannot be sold.");
  if(request.action==="barter"){
   if(shop.friendly)return {success:true,total:null};
   if(!canBarter(shop,key,now()))throw Error("You have already bartered here in the last 24 hours.");
   const rolls=await actor.rollSkill({skill:"per",ability:"cha"},{configure:false,options:{chooseAbility:false}},{data:{flavor:"Barter · "+shop.name+" · DC "+shop.dc}}),roll=Array.isArray(rolls)?rolls[0]:rolls;
   if(!Number.isFinite(roll?.total))throw Error("Barter cancelled.");
   if(JSON.stringify(cfg(tile))!==JSON.stringify(old)||!shopInRange(actor,tile,requester))throw Error("Shop changed during negotiation.");
   const total=roll.total+(actorBackground(actor)==="entertainer"?1:0);shop.barter??={};shop.barter[key]={at:now(),success:total>=shop.dc};await tile.setFlag(ID,FLAG,shop);return {success:total>=shop.dc,total};
  }
  if(request.action==="refresh"){if(JSON.stringify(old)!==JSON.stringify(shop))await tile.setFlag(ID,FLAG,shop);return {};}
  if(request.action==="sellBasket")return await sellBasket(actor,tile,requester,request,atomic,old,shop);
  if(request.action==="buyBasket")return await buyBasket(actor,tile,requester,request,atomic,old,shop);
  if(!["buy","sell"].includes(request.action))throw Error("Invalid shop action.");
  const q=int(request.quantity,1,10000),deal=currentDeal(shop,key,now()),buy=request.action==="buy";
  let row,item,data,base,packContents=null;
  if(buy){row=shop.stock.find(r=>r.id===request.id);if(!row||row.quantity<q)throw Error("Not enough stock.");base=row.base;const source=await purchaseSource(row);if(!source)throw Error("Source item missing. Ask the GM to restock.");data=cleanItem(source);if(sidePackName(row.name))packContents=await expandPackContents(source,shop,row.name);}
  else{item=actor.items.get(request.id);if(!item||!PHYSICAL.includes(item.type)||Number(item.system.quantity)<q)throw Error("Item unavailable.");if(actor.items.some(i=>i.system.container===item.id||i.flags?.[ID]?.inventoryLocation===item.id))throw Error("Empty the container before selling it.");if(item.flags?.[ID]?.inventoryBagEquipped||item.flags?.[ID]?.inventoryBaseBackpack)throw Error("Unequip the bag before selling it.");data=cleanItem(item);base=marketPrice(item);}
  const unit=backgroundShopQuote(base,deal,actor,shop)[buy?"buy":"sell"],total=unit*q;if(!Number.isSafeInteger(total)||unit!==request.unit)throw Error("Price changed. Reopen the offer.");
  if(buy&&walletValue(actor.system.currency)<total)throw Error("Not enough money.");if(!buy&&shop.gold<total)throw Error("The shopkeeper cannot afford this sale.");
  const next=clone(shop);
  if(buy){next.stock.find(r=>r.id===row.id).quantity-=q;next.gold+=total;}
  else{next.gold-=total;if(!ordinaryFishingTackle(data))next.stock.push({id:foundry.utils.randomID(),name:data.name,img:data.img,type:data.type,category:itemCategory(data),tier:rarityTier(data),base,quantity:q,data,stockOrigin:"player",restockQuantity:0});else next.restockCredit=(next.restockCredit??0)+base*q;}
  // Preserve the exact sale/buy price basis across resales, including books and crystals.
  data.system.price={value:packContents?0:base/100,denomination:"gp"};
  const id=foundry.utils.randomID(24),check=buy&&packContents?{groups:basketGroups([{item:data,q},...packContents.map(e=>({item:e.data,q:e.quantity*q}))])}:{name:data.name,type:data.type,itemId:buy?null:item.id};
  check.before=actorTradeState(actor,check);
  check.after=check.groups?{wallet:check.before.wallet-total,quantities:check.before.quantities.map((v,i)=>v+check.groups[i].quantity)}:{wallet:check.before.wallet+(buy?-total:total),quantity:check.before.quantity+(buy?q:-q)};
  const pending={id,actor:actor.uuid,description:(buy?"Buy ":"Sell ")+q+" × "+data.name+" for "+showMoney(total),before:shop,after:next,check};
  if(JSON.stringify(cfg(tile))!==JSON.stringify(old)||!shopInRange(actor,tile,requester))throw Error("Shop changed. Reopen the offer.");
  await tile.setFlag(ID,FLAG,{...shop,pending});
  try{await atomic(actor,tx=>{
    if(buy){tx.shopMoney(-total);if(packContents){tx.add(data,q);for(const entry of packContents)tx.add(entry.data,entry.quantity*q);}else if(data.flags?.[ID]?.artificialFly){for(let n=0;n<q;n++)tx.add(data,1);}else tx.add(data,q);}else{const live=tx.items.find(i=>i._id===item.id);if(!live||Number(live.system.quantity)<q||marketPrice(live)!==base)throw Error("Item changed.");tx.shopMoney(total);tx.take(live,q);}
    tx.shopReceipt(id);
  });}catch(e){
   console.error(ID,"Shop transaction interrupted",id,e);
   const recovered=await recoverShop(tile);
   if(recovered==="committed")return {name:data.name,quantity:q,total};
   throw Error("Trade cancelled; no items or coins transferred. "+e.message);
  }
  if(!hasReceipt(actor,id)){
   if(await recoverShop(tile)==="committed")return {name:data.name,quantity:q,total};
   throw Error("Trade cancelled; no items or coins transferred.");
  }
  if(!matches(actorTradeState(actor,check),check.after))throw Error("Trade receipt exists but inventory verification failed. Ask the GM to inspect the transaction; do not retry.");
  try{await clearPending(tile,next);}catch(e){
   console.warn(ID,"Trade saved; shop synchronization will retry",id,e);
   // The actor receipt is saved. Never ask the player to repeat a completed trade.
  }
  return {name:data.name,quantity:q,total};
 }finally{locks.delete(tile.uuid);}
}
const fronts=new Map();
let storefrontPosition=null;
function visualPath(s){const v=String(s??"");return /^(?:javascript|data:text\/html):/i.test(v)?"":v;}
function visibleName(i){return i.system?.identified===false?i.system.unidentified?.name||"Unidentified item":i.name;}
function rarityColor(t){return ["#c1c5c9","#6bd28a","#75b0ff","#d39aff","#ffbe59","#ff7379"][t]??"#c1c5c9";}
// Resolve only hovered merchandise. Use the exact inventory renderer and the
// browsing character's material knowledge, including for sold-in item snapshots.
function installShopTips(scope,actor,resolve){
 let hover=null,tip=null,timer=0,serial=0;
 const cache=new Map();
 const hide=()=>{clearTimeout(timer);serial++;hover=null;tip?.remove();tip=null;};
 const target=e=>{const node=e.target?.closest?.("[data-shop-tip]");return node?.closest("[data-shop-tip-scope]")?.dataset.shopTipScope===scope?node:null;};
 async function show(node,token){
  try{
   const id=node.dataset.shopTip;
   if(!cache.has(id))cache.set(id,Promise.resolve().then(()=>resolve(id)));
   let item=await cache.get(id);
   if(token!==serial||hover!==node||!node.isConnected)return;
   if(!item)return;
   if(typeof item.getFlag!=="function"){const data=item;item={...data,getFlag:(namespace,key)=>data.flags?.[namespace]?.[key]};}
   tip=renderItemTooltip({item,a:actor});tip.classList.add("ts-shop-hover-tooltip");document.body.append(tip);placeItemTooltip(tip,node);
  }catch(e){console.debug(ID,"Shop item tooltip unavailable",e);}
 }
 const begin=(e,delay)=>{const node=target(e);if(!node||node===hover)return;hide();hover=node;const token=serial;timer=setTimeout(()=>show(node,token),delay);};
 const over=e=>begin(e,350),focus=e=>begin(e,0),out=e=>{if(hover&&!hover.contains(e.relatedTarget))hide();};
 const handlers=[["pointerover",over],["pointerout",out],["focusin",focus],["focusout",out],["pointerdown",hide],["scroll",hide],["keydown",hide]];
 for(const [name,fn] of handlers)document.addEventListener(name,fn,true);
 window.addEventListener("resize",hide);
 return ()=>{hide();for(const [name,fn] of handlers)document.removeEventListener(name,fn,true);window.removeEventListener("resize",hide);cache.clear();};
}
function selectedTrade(form,rows,deal,sell,actor,shop){
 return [...form.querySelectorAll('input[name="item"]:checked')].map(input=>{
  const row=rows.find(r=>r.id===input.value),quantity=Number(input.closest(".ts-shop-row").querySelector("[data-sale-quantity]").value);
  if(!row||!Number.isSafeInteger(quantity)||quantity<1||quantity>Math.min(row.quantity,10000))throw Error("Enter a valid quantity for each selected item.");
  return {id:row.id,quantity,unit:backgroundShopQuote(row.base,deal,actor,shop)[sell?"sell":"buy"]};
 });
}
function matchesWare(name,query){return String(name).toLowerCase().includes(query.trim().toLowerCase());}
function installTradeTotal(scope,rows,deal,sell,actor,shop,search){
 const selector='[data-shop-sale-scope="'+scope+'"]';
 const update=e=>{
  const catalog=e.target?.closest?.(selector);if(!catalog)return;
  if(e.target.matches("[data-ware-search]")){
   search.value=e.target.value;
   let count=0;
   for(const el of catalog.querySelectorAll(".ts-shop-row")){
    el.hidden=!matchesWare(el.querySelector(".ts-shop-item-name").textContent,search.value);
    if(!el.hidden)count++;
   }
   catalog.querySelector("[data-matches]").textContent=count+" of "+rows.length;
   return;
  }
  const row=e.target.closest(".ts-shop-row");
  if(e.target.matches("[data-sale-quantity]")){const check=row?.querySelector('input[name="item"]');if(check)check.checked=true;}
  const out=catalog.querySelector("[data-sale-total]");
  try{const entries=selectedTrade(catalog,rows,deal,sell,actor,shop);out.innerHTML=priceText(shop,entries.reduce((n,r)=>n+r.unit*r.quantity,0));catalog.querySelector("[data-sale-count]").textContent=entries.length+" selected";}
  catch{out.textContent="Invalid quantity";}
 };
 const preventTrade=e=>{if(e.key==="Enter"&&e.target?.matches?.(selector+" [data-ware-search]")){e.preventDefault();e.stopPropagation();}};
 document.addEventListener("keydown",preventTrade,true);
 document.addEventListener("input",update,true);document.addEventListener("change",update,true);
 return ()=>{document.removeEventListener("keydown",preventTrade,true);document.removeEventListener("input",update,true);document.removeEventListener("change",update,true);};
}
async function browse(actor,tile,category,request,query=""){
 const search={value:query};
 let selected=new Map();
 while(tile.parent?.tiles?.get(tile.id)&&shopInRange(actor,tile)){
  if(cfg(tile)?.pending){try{await request(actor,tile,{action:"refresh"});}catch(e){ui.notifications.warn(e.message);return;}if(cfg(tile)?.pending){ui.notifications.warn("Shop is synchronizing. Reopen to retry.");return;}}
  const live=refreshedShop(cfg(tile),now()),s=category==="tokenCrystals"?{...live,vendor:"sideAscension"}:live,deal=tokenVendor(s)?null:currentDeal(s,actor.uuid,now()),sell=category==="sell",rows=sell?accessibleRecipeItems(actor.items,inventoryView(actor).where,PACKED_KEY,bagsOpen(actor)).filter(i=>!isToken(i)&&PHYSICAL.includes(i.type)&&Number(i.system.quantity)>0).map(i=>({id:i.id,name:visibleName(i),img:i.img,tier:i.system.identified===false?0:rarityTier(i),quantity:i.system.quantity,base:marketPrice(i)})):s.stock.filter(r=>stockCategory(live,r)===category&&r.quantity>0);
  const tipScope=foundry.utils.randomID(24);
  const html='<section class="ts-shop-catalog ts-shop-sale-catalog" data-shop-sale-scope="'+tipScope+'"><div class="ts-shop-catalog-meta"><input type="search" data-ware-search placeholder="Search items" aria-label="Search items" value="'+esc(search.value)+'"><span data-matches>'+rows.filter(r=>matchesWare(r.name,search.value)).length+' of '+rows.length+'</span>'+(deal?'<span class="ts-shop-price-status"><i class="fas fa-handshake"></i> Favorable prices</span>':'')+'</div><div class="ts-shop-catalog-head"><span>Merchandise</span><span>'+(sell?"Owned":"Stock")+'</span>'+'<span>'+(sell?"Sell qty":"Buy qty")+'</span>'+'<span>'+(sell?"Sale price":"Unit price")+'</span></div><div class="ts-shop-list" data-shop-tip-scope="'+tipScope+'">'+(rows.length?rows.map(r=>{
   const unit=backgroundShopQuote(r.base,deal,actor,s)[sell?"sell":"buy"],saved=selected.get(r.id),name=esc(r.name),id=tipScope+"-"+r.id,img='<img style="border-color:'+rarityColor(r.tier)+'" src="'+esc(r.img||"icons/svg/item-bag.svg")+'" alt="">',nameMarkup='<b style="color:'+rarityColor(r.tier)+'">'+name+'</b>';
   return '<div class="ts-shop-row" '+(matchesWare(r.name,search.value)?"":"hidden")+' data-shop-tip="'+esc(r.id)+'"><input type="checkbox" id="'+esc(id)+'" name="item" value="'+esc(r.id)+'" aria-label="'+name+'" '+(saved?"checked":"")+'><label class="ts-shop-sale-item" for="'+esc(id)+'">'+img+'<span class="ts-shop-item-name">'+nameMarkup+'</span></label><span class="ts-shop-stock-count">'+r.quantity+'</span><input class="ts-shop-sale-quantity" aria-label="Quantity to '+(sell?"sell":"buy")+': '+name+'" data-sale-quantity type="number" min="1" max="'+Math.min(r.quantity,10000)+'" step="1" value="'+Math.max(1,Math.min(r.quantity,10000,saved?.quantity??1))+'"><strong>'+priceText(s,unit)+'</strong></div>';
  }).join(""):'<div class="ts-shop-empty"><i class="fas fa-box-open"></i><p>No items available.</p></div>')+'</div>'+'<div class="ts-shop-catalog-controls ts-shop-sale-total"><small data-sale-count>'+rows.filter(r=>selected.has(r.id)).length+' selected</small><label>'+(sell?"Total payout":"Total cost")+'</label><strong data-sale-total>'+priceText(s,rows.filter(r=>selected.has(r.id)).reduce((n,r)=>n+Math.min(r.quantity,10000,selected.get(r.id).quantity)*backgroundShopQuote(r.base,deal,actor,s)[sell?"sell":"buy"],0))+'</strong></div>'+(!sell?'<small>Available: '+priceText(s,balance(actor,s))+'</small>':"")+'</section>';
  const disposeTips=installShopTips(tipScope,actor,id=>{const row=rows.find(r=>r.id===id);return row?(sell?actor.items.get(id):row.data??fromUuid(row.uuid)):null;});
  const disposeSale=installTradeTotal(tipScope,rows,deal,sell,actor,s,search);
  let v;try{v=await foundry.applications.api.DialogV2.wait({classes:["ts-holographic-dialog","ts-shop-category","ts-shop-catalog-dialog"],window:{title:sell?"Sell Items":category==="tokenCrystals"?"Standard Ascension Crystals":CATEGORIES[category]},position:{width:650},content:html,buttons:[{action:"trade",label:sell?"Sell Selected":"Purchase Selected",callback:(_e,b)=>{
   try{return {entries:selectedTrade(b.form,rows,deal,sell,actor,s)};}catch(e){return {error:e.message};}
  }},{action:"close",label:"Back",callback:()=>null}],close:()=>null});}finally{disposeTips();disposeSale();}
  if(!v)return;
  try{
   {
    if(v.error)throw Error(v.error);
    const entries=v.entries??[];selected=new Map(entries.map(e=>[e.id,e]));
    if(!entries.length)throw Error(sell?"Select items to sell.":"Select items to purchase.");
    const total=entries.reduce((n,e)=>n+e.unit*e.quantity,0);
    if(!sell&&total>balance(actor,s))throw Error(tokenVendor(s)?"Not enough available Ascension Tokens.":"Not enough money for the selected items.");
    const content='<div class="ts-shop-basket-summary">'+entries.map(e=>{const r=rows.find(r=>r.id===e.id);return '<div class="ts-shop-trade-summary"><img src="'+esc(r.img||"icons/svg/item-bag.svg")+'" alt=""><div><b style="color:'+rarityColor(r.tier)+'">'+esc(r.name)+'</b><small>Quantity: '+e.quantity+'</small></div><strong>'+priceText(s,e.unit*e.quantity)+'</strong></div>';}).join("")+'</div><div class="ts-shop-basket-total"><b>'+(sell?"Total payout":"Total cost")+'</b><strong>'+priceText(s,total)+'</strong></div>';
    if(!await confirmShop(sell?"Confirm Sale":"Confirm Purchase",content,sell?"Sell Selected":"Purchase Selected"))continue;
    const result=await request(actor,tile,{action:sell?"sellBasket":"buyBasket",entries});playShopCue(cfg(tile)?.sounds,"trade");selected.clear();ui.notifications.info((sell?"Sold ":"Purchased ")+result.quantity+" items for "+(tokenVendor(s)?tokenPrice(result.total):showMoney(result.total))+".");continue;
   }
  }catch(e){ui.notifications.warn(e.message);}
 }
}
const visualKeys=["portrait","background","portraitX","portraitY","portraitScale","layout","layoutVersion","sounds"];
const shopVisuals=s=>Object.fromEntries(visualKeys.map(k=>[k,s[k]]));
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
export async function openShop(actor,tile,request){
 if(!shopInRange(actor,tile))throw Error("Move within two grid squares of the shop.");
 unlockGatheringAudio();
 if(fronts.has(actor.uuid)){fronts.get(actor.uuid).querySelector('[data-shop="close"]')?.click();if(fronts.has(actor.uuid))return;}
 try{await request(actor,tile,{action:"refresh"});}catch(e){ui.notifications.warn(e.message);}
 const root=document.createElement("section");root.className="ts-shop-front";root.setAttribute("role","dialog");root.setAttribute("aria-label","Shop");
 let busy=false,closed=false,hook,updateHook,deleteHook,draft=null,baseline=null,drag=null,picker=null,artwork=false,soundEditor=false;
 function placeWindow(x,y){const rect=root.getBoundingClientRect();storefrontPosition={x:clamp(x,0,Math.max(0,innerWidth-rect.width)),y:clamp(y,0,Math.max(0,innerHeight-100))};root.style.setProperty("--ts-shop-left",storefrontPosition.x+"px");root.style.setProperty("--ts-shop-top",storefrontPosition.y+"px");}
 const resizeWindow=()=>{if(storefrontPosition)placeWindow(storefrontPosition.x,storefrontPosition.y);};window.addEventListener("resize",resizeWindow);
 const close=(chime=false)=>{if(closed)return;if(chime===true)playShopCue(cfg(tile)?.sounds,"leave");closed=true;window.removeEventListener("resize",resizeWindow);root.remove();picker?.close();if(fronts.get(actor.uuid)===root)fronts.delete(actor.uuid);if(hook!==undefined)Hooks.off("canvasTearDown",hook);if(updateHook!==undefined)Hooks.off("updateTile",updateHook);if(deleteHook!==undefined)Hooks.off("deleteTile",deleteHook);window.removeEventListener("keydown",key);};
 const key=e=>{if(e.key==="Escape"&&!busy&&!picker?.rendered&&!document.querySelector(".ts-shop-category")){e.preventDefault();if(draft){draft=null;baseline=null;drag=null;render();}else close(true);}};window.addEventListener("keydown",key);
 const categoryIcons={weapons:"fa-khanda",armor:"fa-shield-halved",gear:"fa-suitcase",ammo:"fa-bullseye",tools:"fa-hammer",potions:"fa-flask",scrolls:"fa-scroll",magic:"fa-wand-magic-sparkles",materials:"fa-cubes",food:"fa-drumstick-bite",gems:"fa-gem",books:"fa-book-open",fishing:"fa-fish",mounts:"fa-horse",clothing:"fa-shirt",goods:"fa-boxes-stacked",misc:"fa-box-open",ascensions:"fa-gem",skills:"fa-book"};
 function panel(key,body){return '<section class="ts-shop-part ts-shop-part-'+key+'" data-shop-panel="'+key+'">'+(draft?'<div class="ts-shop-drag" data-panel-move="'+key+'"><i class="fas fa-arrows-up-down-left-right"></i> '+esc(SHOP_PANELS[key])+'</div>':"")+'<div class="ts-shop-part-body" '+(draft?"inert":"")+'>'+body+'</div>'+(draft?'<span class="ts-shop-resize" data-panel-resize="'+key+'" title="Resize '+esc(SHOP_PANELS[key])+'"></span>':"")+'</section>';}
 let wareQuery="";
 function render(){if(closed)return;const current=refreshedShop(cfg(tile),now());if(!current){close();return;}const s=draft?{...current,...draft}:{...current,...compactShopAppearance(current)},keeper=game.actors.get(s.keeper),portrait=visualPath(s.portrait||keeper?.img),bg=visualPath(s.background),gm=game.user.isGM;
  root.classList.toggle("editing",!!draft);
  const tools=gm?(draft?'<button data-shop="artwork" title="Artwork settings"><i class="fas fa-image"></i> Artwork</button><button data-shop="sounds" title="Shop sound settings"><i class="fas fa-volume-high"></i> Sounds</button><button data-shop="resetLayout" title="Reset panel layout"><i class="fas fa-table-cells"></i> Reset Layout</button><button data-shop="save" title="Save appearance and layout"><i class="fas fa-check"></i> Save</button><button data-shop="cancel" title="Discard appearance and layout changes"><i class="fas fa-undo"></i> Cancel</button>':'<button data-shop="edit" title="Edit shop"><i class="fas fa-pen-to-square"></i> Edit Shop</button><button data-shop="inventory" title="Manage shop stock"><i class="fas fa-boxes-stacked"></i> Inventory</button>'):"";
  const title='<small>'+esc(GRADES[s.grade])+' · '+esc(VENDORS[s.vendor]?.name)+(draft?' · EDIT MODE':'')+'</small><h1>'+esc(s.name)+'</h1><span>'+esc(keeper?.name??"Shopkeeper")+'</span>';
  const funds=tokenVendor(s)?'<div class="ts-shop-balances"><span>Available · '+tokenPrice(balance(actor,s))+'</span></div>':'<div class="ts-shop-balances"><span><i class="fas fa-wallet"></i> Your funds <b>'+coloredMoney(walletValue(actor.system.currency))+'</b></span><span><i class="fas fa-coins"></i> Shop funds <b>'+coloredMoney(s.gold)+'</b></span></div>';
  const deal=currentDeal(s,actor.uuid,now()),available=!s.friendly&&canBarter(s,actor.uuid,now()),attempt=s.barter?.[actor.uuid];
  const status=s.friendly?"Friendly shopkeeper":deal?"Negotiation successful":!available?"Negotiation attempted":"Negotiate better prices";
  const remaining=attempt?Math.max(0,Math.ceil((attempt.at+86400-now())/3600)):0;
  const barter='<button class="ts-shop-action ts-shop-barter'+(deal?' favorable':'')+'" data-shop="barter" '+(available?"":"disabled")+'><span class="ts-shop-action-icon"><i class="fas fa-handshake"></i></span><span class="ts-shop-action-copy"><b>'+esc(s.friendly?"Friendly Prices":deal?"Favorable Prices":available?"Barter":"Barter Unavailable")+'</b><small>'+esc(deal?"10% off purchases · better sale prices":available?status:"Try again in "+remaining+" game hour"+(remaining===1?"":"s"))+'</small></span><i class="fas '+(deal?"fa-check":available?"fa-chevron-right":"fa-lock")+'"></i></button>';
  const categories='<h2><i class="fas fa-store"></i> Browse wares</h2><input type="search" data-vendor-search placeholder="Search all wares" aria-label="Search all wares"><small data-no-wares hidden>No matching items</small><div class="ts-shop-category-grid">'+Object.entries({...CATEGORIES,tokenCrystals:"Standard Crystals · 1 Token"}).filter(([k])=>s.stock.some(r=>stockCategory(s,r)===k&&r.quantity>0)).map(([k,label])=>'<button class="ts-shop-category-card" data-shop="'+k+'"><span class="ts-shop-category-icon"><i class="fas '+(categoryIcons[k]??"fa-box")+'"></i></span><span class="ts-shop-category-name"><b>'+esc(label)+'</b><small>'+s.stock.filter(r=>stockCategory(s,r)===k&&r.quantity>0).length+' item types</small></span><i class="fas fa-chevron-right ts-shop-category-arrow"></i></button>').join("")+'</div>';
  const sell='<button class="ts-shop-action ts-shop-sell" data-shop="sell"><span class="ts-shop-action-icon"><i class="fas fa-coins"></i></span><span class="ts-shop-action-copy"><b>Sell Items</b><small>Trade your belongings for coin</small></span><i class="fas fa-chevron-right"></i></button>';
  const art=draft&&artwork?'<aside class="ts-shop-artwork"><h2>Artwork</h2><button data-shop="portrait"><i class="fas fa-user"></i> Change Shopkeeper Image</button><button data-shop="background"><i class="fas fa-image"></i> Change Background</button><button data-shop="clearPortrait">Use NPC Portrait</button><button data-shop="clearBackground">Clear Background</button><label class="ts-shop-size">Portrait size <output>'+Number(s.portraitScale??92)+'%</output><input type="range" min="10" max="200" step="1" value="'+Number(s.portraitScale??92)+'" data-portrait-size></label><button data-shop="reset">Reset Portrait Position & Size</button><button data-shop="inventory"><i class="fas fa-boxes-stacked"></i> Manage Inventory</button></aside>':"";
  const soundSettings=draft&&soundEditor?'<aside class="ts-shop-artwork ts-shop-sound-editor"><h2><i class="fas fa-volume-high"></i> Shop Sounds</h2>'+Object.entries(SHOP_SOUND_CUES).map(([key,cue])=>{
   const r=shopSounds(draft.sounds)[key];
   return '<section class="ts-shop-sound-row" data-cue="'+key+'"><strong>'+esc(cue.label)+'</strong><div class="ts-shop-sound-controls"><select data-sound-mode aria-label="'+esc(cue.label)+' sound">'+Object.entries(SHOP_SOUND_PRESETS).map(([value,name])=>'<option value="'+value+'" '+(r.mode===value?"selected":"")+'>'+esc(name)+'</option>').join("")+'</select><button type="button" data-shop="previewSound" data-cue-key="'+key+'" title="Preview sound" aria-label="Preview '+esc(cue.label)+'"><i class="fas fa-play"></i></button></div>'+(r.mode==="custom"?'<div class="ts-shop-sound-controls"><input type="text" data-sound-path value="'+esc(r.path)+'" placeholder="Audio file path" aria-label="'+esc(cue.label)+' file"><button type="button" data-shop="pickSound" data-cue-key="'+key+'" title="Browse audio files"><i class="fas fa-folder-open"></i></button></div>':'')+'<label class="ts-shop-sound-volume">Volume <output>'+r.volume+'%</output><input type="range" min="0" max="100" step="5" data-sound-volume value="'+r.volume+'"></label></section>';
  }).join("")+'<button type="button" data-shop="resetSounds"><i class="fas fa-undo"></i> Reset Sounds</button></aside>':"";
  root.innerHTML='<div class="ts-shop-backdrop"></div><div class="ts-shop-veil"></div>'+(portrait?'<img class="ts-shop-portrait" draggable="false" src="'+esc(portrait)+'" alt="">':"")+'<header class="ts-shop-toolbar"><span class="ts-shop-window-grip" data-shop-window-move title="Drag to move the shop window" aria-label="Move shop window"><i class="fas fa-grip"></i></span><div class="ts-shop-header-tools">'+tools+'<button data-shop="close" aria-label="Close shop"><i class="fas fa-times"></i></button></div></header>'+panel("title",title)+panel("funds",funds)+panel("categories",categories)+(tokenVendor(s)?"":panel("barter",barter)+panel("sell",sell))+(draft?'<div class="ts-shop-edit-hint">Drag the labeled handles to move panels. Drag a corner to resize. Drag the portrait to reposition it.</div>':"")+art+soundSettings;
  const b=root.querySelector(".ts-shop-backdrop");if(bg)b.style.backgroundImage='url("'+bg.replace(/["\\\n\r]/g,"")+'")';
  positionPortrait(s);positionPanels(s);
  const field=root.querySelector("[data-vendor-search]");
  if(field){
   field.value=wareQuery;
   field.oninput=()=>{
    wareQuery=field.value;
    const counts=new Map();
    for(const r of s.stock)if(r.quantity>0&&matchesWare(r.name,wareQuery)){
     const key=stockCategory(s,r);counts.set(key,(counts.get(key)||0)+1);
    }
    for(const card of root.querySelectorAll(".ts-shop-category-card")){
     const count=counts.get(card.dataset.shop)||0;
     card.hidden=!count;
     card.querySelector("small").textContent=count+(count===1?" item type":" item types");
    }
    root.querySelector("[data-no-wares]").hidden=!!counts.size;
   };
   field.oninput();
  }
 }
 function positionPortrait(s){const img=root.querySelector(".ts-shop-portrait");if(img){img.style.left=(s.portraitX??25)+"%";img.style.top=(s.portraitY??100)+"%";img.style.height=(s.portraitScale??92)+"%";}}
 function positionPanels(s){for(const [key,r] of Object.entries(shopLayout(s.layout))){const node=root.querySelector('[data-shop-panel="'+key+'"]');if(node)Object.assign(node.style,{left:r.x+"%",top:r.y+"%",width:r.w+"%",height:r.h+"%"});}}
 root.addEventListener("pointerdown",e=>{
  if(busy||e.button!==0)return;
  const grip=e.target.closest("[data-shop-window-move]");
  if(grip){e.preventDefault();const rect=root.getBoundingClientRect();drag={id:e.pointerId,window:true,x:e.clientX,y:e.clientY,left:rect.left,top:rect.top};grip.setPointerCapture(e.pointerId);return;}
  if(!game.user.isGM||!draft)return;
  const handle=e.target.closest("[data-panel-move],[data-panel-resize]"),img=e.target.closest(".ts-shop-portrait");if(!handle&&!img)return;
  e.preventDefault();const rect=root.getBoundingClientRect();if(!rect.width||!rect.height)return;
  if(handle){const key=handle.dataset.panelMove??handle.dataset.panelResize;drag={id:e.pointerId,x:e.clientX,y:e.clientY,w:rect.width,h:rect.height,key,resize:!!handle.dataset.panelResize,initial:{...draft.layout[key]}};handle.setPointerCapture(e.pointerId);}
  else{drag={id:e.pointerId,x:e.clientX,y:e.clientY,w:rect.width,h:rect.height,px:Number(draft.portraitX??25),py:Number(draft.portraitY??100)};img.setPointerCapture(e.pointerId);}
 });
 root.addEventListener("pointermove",e=>{
  if(!drag||drag.id!==e.pointerId)return;
  if(drag.window){placeWindow(drag.left+e.clientX-drag.x,drag.top+e.clientY-drag.y);return;}
  if(!draft)return;const dx=100*(e.clientX-drag.x)/drag.w,dy=100*(e.clientY-drag.y)/drag.h;
  if(drag.key){draft.layout[drag.key]=dragShopPanel(drag.key,drag.initial,dx,dy,drag.resize);positionPanels(draft);}
  else{draft.portraitX=Math.round(clamp(drag.px+dx,-100,200));draft.portraitY=Math.round(clamp(drag.py+dy,-100,200));positionPortrait(draft);}
 });
 for(const name of ["pointerup","pointercancel","lostpointercapture"])root.addEventListener(name,e=>{if(drag?.id===e.pointerId)drag=null;});
 root.addEventListener("change",e=>{if(!game.user.isGM||!draft)return;const row=e.target.closest("[data-cue]");if(!row)return;const key=row.dataset.cue;if(!Object.hasOwn(SHOP_SOUND_CUES,key))return;draft.sounds=shopSounds(draft.sounds);if(e.target.matches("[data-sound-mode]")){draft.sounds[key].mode=e.target.value;render();}else if(e.target.matches("[data-sound-path]"))draft.sounds[key].path=safeShopAudioPath(e.target.value);});
 root.addEventListener("input",e=>{if(!game.user.isGM||!draft)return;
  if(e.target.matches("[data-sound-volume]")){const row=e.target.closest("[data-cue]"),key=row?.dataset.cue;if(!Object.hasOwn(SHOP_SOUND_CUES,key))return;draft.sounds=shopSounds(draft.sounds);draft.sounds[key].volume=Number(e.target.value);row.querySelector("output").textContent=e.target.value+"%";return;}
  if(e.target.matches("[data-sound-path]")){const key=e.target.closest("[data-cue]")?.dataset.cue;if(Object.hasOwn(SHOP_SOUND_CUES,key)){draft.sounds=shopSounds(draft.sounds);draft.sounds[key].path=safeShopAudioPath(e.target.value);}return;}
  if(!e.target.matches("[data-portrait-size]"))return;draft.portraitScale=Number(e.target.value);root.querySelector(".ts-shop-size output").textContent=draft.portraitScale+"%";positionPortrait(draft);});
 async function chooseImage(key,soundKey=null){
  if(!game.user.isGM||!draft)return;
  if(picker){await picker.close();picker=null;}
  const Picker=foundry.applications.apps.FilePicker.implementation;
  picker=new Picker({type:soundKey?"audio":"image",current:soundKey?shopSounds(draft.sounds)[soundKey].path:draft[key]||"",classes:["ts-shop-filepicker"],callback:path=>{if(!closed&&draft){if(soundKey){draft.sounds=shopSounds(draft.sounds);draft.sounds[soundKey]={...draft.sounds[soundKey],mode:"custom",path:safeShopAudioPath(path)};}else draft[key]=visualPath(path);render();}}});
  const instance=picker;
  // Native file pickers can live inside a separate Foundry stacking context.
  // Suspend the shop's topmost layer until this picker actually closes.
  const restoreLayer=()=>{if(picker===instance){picker=null;root.classList.remove("selecting-art");}};
  const nativeClose=instance.close.bind(instance);
  instance.close=async(...args)=>{try{return await nativeClose(...args);}finally{restoreLayer();}};
  root.classList.add("selecting-art");
  try{
   const v2=instance instanceof foundry.applications.api.ApplicationV2;
   await instance.render(v2?{force:true}:true);
   const el=instance.element?.[0]??instance.element;
   el?.classList?.add("ts-shop-filepicker");
   instance.bringToTop?.();
  }catch(e){try{await instance.close();}finally{restoreLayer();}throw e;}
 }
 root.addEventListener("click",async e=>{
  const button=e.target.closest("button[data-shop]");if(!button||busy)return;const k=button.dataset.shop;
  if(k==="close"){if(draft&&!await confirmShop("Discard Appearance Changes?","<p>Close without saving the shop appearance?</p>","Discard"))return;close(true);return;}
  if(["edit","cancel","save","portrait","background","clearPortrait","clearBackground","reset","inventory","artwork","resetLayout","sounds","previewSound","pickSound","resetSounds"].includes(k)){
   if(!game.user.isGM)return;
   try{
    if(k==="edit"){baseline=shopVisuals(cfg(tile));draft={...clone(baseline),...compactShopAppearance(baseline),sounds:shopSounds(baseline.sounds)};artwork=false;soundEditor=false;render();return;}
    if(k==="cancel"){await picker?.close();picker=null;draft=null;baseline=null;render();return;}
    if(k==="portrait"||k==="background"){await chooseImage(k);return;}
    if(!draft&&k!=="inventory")return;
    if(k==="artwork"){artwork=!artwork;soundEditor=false;render();return;}
    if(k==="sounds"){soundEditor=!soundEditor;artwork=false;render();return;}
    if(k==="resetSounds"){draft.sounds=shopSounds();render();return;}
    if(k==="previewSound"){playShopCue(draft.sounds,button.dataset.cueKey);return;}
    if(k==="pickSound"){const key=button.dataset.cueKey;if(Object.hasOwn(SHOP_SOUND_CUES,key))await chooseImage(null,key);return;}
    if(k==="resetLayout"){draft.layout=shopLayout();draft.layoutVersion=SHOP_LAYOUT_VERSION;render();return;}
    if(k==="clearPortrait"){draft.portrait="";render();return;}
    if(k==="clearBackground"){draft.background="";render();return;}
    if(k==="reset"){Object.assign(draft,{portraitX:25,portraitY:100,portraitScale:92});render();return;}
    busy=true;
    if(k==="save"){await saveShopFields(tile,baseline,shopVisuals(draft));await picker?.close();picker=null;draft=null;baseline=null;ui.notifications.info("Shop appearance and sounds saved.");}
    if(k==="inventory"){root.classList.add("browsing");await manageInventory(tile);}
   }catch(err){ui.notifications.warn(err.message);}finally{busy=false;root.classList.remove("browsing");render();}
   return;
  }
  if(draft)return;
  if(k==="barter"){
   const live=refreshedShop(cfg(tile),now());if(!live||live.friendly||!canBarter(live,actor.uuid,now())){render();return;}
   busy=true;try{
    if(!await confirmShop("Barter with "+live.name,"<p>Make a Persuasion check to negotiate favorable buying and selling prices for 24 game hours. You can attempt this once per 24 hours, whether you succeed or fail.</p>","Negotiate"))return;
    const r=await request(actor,tile,{action:"barter"});ui.notifications.info(r.success?"Barter successful. Favorable prices are active.":"Barter failed. Try again in 24 game hours.");
   }catch(err){ui.notifications.warn(err.message);}finally{busy=false;render();}
   return;
  }
  busy=true;root.classList.add("browsing");playShopCue(cfg(tile)?.sounds,"categoryOpen");try{await browse(actor,tile,k,request,k==="sell"?"":wareQuery);}catch(err){ui.notifications.warn(err.message);}finally{if(!closed)playShopCue(cfg(tile)?.sounds,"categoryClose");busy=false;root.classList.remove("browsing");render();}
 });
 hook=Hooks.on("canvasTearDown",()=>close());updateHook=Hooks.on("updateTile",t=>{if(t.uuid===tile.uuid&&!busy&&!draft)render();});deleteHook=Hooks.on("deleteTile",t=>{if(t.uuid===tile.uuid)close();});fronts.set(actor.uuid,root);document.body.append(root);render();if(storefrontPosition)placeWindow(storefrontPosition.x,storefrontPosition.y);if(!closed)playShopCue(cfg(tile)?.sounds,"enter");
}

function actorBackground(actor){return actor?.getFlag("the-system","professions")?.backgroundTraining?.id;}
function backgroundShopQuote(base,deal,actor,shop){if(tokenVendor(shop))return {buy:1,sell:0};const q=shopQuote(base,deal),id=actorBackground(actor);if(id==="merchant"){q.buy=Math.max(1,Math.ceil(q.buy*.95));q.sell=Math.max(1,Math.floor(q.sell*1.05));}if(id==="criminal"&&shop?.vendor==="fence")q.sell=Math.max(1,Math.floor(q.sell*1.15));if(id==="guild-retainer"&&shop?.guildAffiliated===true)q.buy=Math.max(1,Math.ceil(q.buy*.95));return q;}
