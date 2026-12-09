import {COINS,SETTLEMENTS,GRADES,VENDORS,CATEGORIES,PHYSICAL,walletValue,changeWallet,rarityTier,itemCategory,marketPrice,shopQuote,showMoney,refreshedShop,currentDeal,canBarter,generateStock} from "./shop-economy.mjs";
import {placeNewTile,moveMapTile} from "./map-placement.mjs";
import {tileContains,tileBounds} from "./map-geometry.mjs";
import {withinLootRange} from "./corpse-loot-tables.mjs";
const ID="the-system",FLAG="shop",ICON="modules/the-system/assets/professions/shop-marker.svg";
const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const clone=x=>foundry.utils.deepClone(x),now=()=>Number(game.time.worldTime??0);
const cfg=t=>t?.getFlag?.(ID,FLAG),field=(n,b)=>'<div class="form-group"><label>'+esc(n)+'</label><div class="form-fields">'+b+'</div></div>';
const select=(n,choices,value)=>'<select name="'+n+'">'+choices.map(([id,label])=>'<option value="'+esc(id)+'" '+(String(value)===String(id)?"selected":"")+'>'+esc(label)+'</option>').join("")+'</select>';
const input=(n,value,type="text")=>'<input name="'+n+'" type="'+type+'" value="'+esc(value)+'">';
const check=(n,value)=>'<input name="'+n+'" type="checkbox" '+(value?"checked":"")+'>';
const int=(x,min,max)=>{const n=Number(x);if(!Number.isSafeInteger(n)||n<min||n>max)throw Error("Invalid shop setting: "+x);return n;};
async function dialog(title,content,keys,action="Continue",width=520){
 return foundry.applications.api.DialogV2.wait({classes:["ts-holographic-dialog"],window:{title},position:{width},content,buttons:[{action:"ok",label:action,callback:(_e,b)=>Object.fromEntries(keys.map(k=>[k,b.form.elements[k]?.type==="checkbox"?b.form.elements[k].checked:b.form.elements[k]?.value]))},{action:"cancel",label:"Cancel",callback:()=>null}],close:()=>null});
}
async function confirmShop(title,content,action="Confirm"){
 return foundry.applications.api.DialogV2.wait({classes:["ts-holographic-dialog","ts-shop-category","ts-shop-confirm"],window:{title},position:{width:440},content,buttons:[{action:"confirm",label:action,callback:()=>true},{action:"cancel",label:"Cancel",callback:()=>false,default:true}],close:()=>false});
}
function cleanItem(d){const data=clone(d.toObject?d.toObject():d);for(const k of ["_id","_stats","folder","ownership","sort"])delete data[k];data.system??={};data.system.quantity=1;if("equipped" in data.system)data.system.equipped=false;if("attuned" in data.system)data.system.attuned=false;if("container" in data.system)data.system.container=null;return data;}
const packNames=new Set(["ts-prof-materials","ts-prof-crafted","ts-prof-kits","ts-prof-training","ts-recipes-trainer","ts-standard-ascensions","ts-extended-ascensions","ts-fishing-ascensions","ts-general-books","ts-class-books"]);
async function stockSources(config){
 const result=[],seen=new Set(),missing=[];
 const add=d=>{if(!PHYSICAL.includes(d.type)||d.system?.source?.rules==="2024"||d.system?.identified===false)return;const key=d.name.toLowerCase()+":"+d.type+":"+rarityTier(d);if(seen.has(key))return;seen.add(key);result.push(d);};
 const packs=[...game.packs].filter(p=>p.documentName==="Item"&&(p.collection.startsWith("dnd5e.")&&!/2024|2025/i.test(p.collection)||p.collection.startsWith("io-wsd-fishing.")&&/equipment/i.test(p.collection)||p.collection.startsWith("world.ts-")&&packNames.has(p.collection.slice(6))||config.extraPacks?.includes(p.collection)));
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
 const first=await dialog("Shop Configuration",field("Shop name",input("name",old?.name??""))+field("Vendor",select("vendor",Object.entries(VENDORS).map(([k,v])=>[k,v.name]),old?.vendor??"general"))+field("Settlement",select("settlement",Object.entries(SETTLEMENTS).map(([k,v])=>[k,v.name]),old?.settlement??"town"))+field("Vendor grade",select("grade",GRADES.map((n,i)=>[i,n]),old?.grade??0))+field("Shopkeeper",select("keeper",[["","No NPC"],...[...game.actors].filter(a=>a.type==="npc").sort((a,b)=>a.name.localeCompare(b.name)).map(a=>[a.id,a.name])],old?.keeper??""))+field("Friendly (guaranteed barter)",check("friendly",old?.friendly??false)),["name","vendor","settlement","grade","keeper","friendly"]);
 if(!first)return;const size=SETTLEMENTS[first.settlement];if(!size||!VENDORS[first.vendor])throw Error("Invalid vendor settings.");
 const keeper=game.actors.get(first.keeper),grade=int(first.grade,0,4);
 const same=old&&old.settlement===first.settlement;
 const second=await dialog("Shopfront & Economy",field("Daily reserve (gp)",input("reserve",same?old.reserve/100:size.gold,"number"))+field("Current shop funds (gp)",input("cash",old?old.gold/100:size.gold,"number"))+field("Barter DC",input("dc",same?old.dc:size.dc,"number"))+field("Distinct stock entries",input("stockCount",same?old.stockCount??size.stock:size.stock,"number"))+field("Background image path",input("background",old?.background??""))+field("Shopkeeper image path",input("portrait",old?.portrait??keeper?.img??""))+field("Portrait horizontal position (%)",input("portraitX",old?.portraitX??25,"number"))+field("Portrait vertical position (%)",input("portraitY",old?.portraitY??100,"number"))+field("Portrait height (%)",input("portraitScale",old?.portraitScale??92,"number"))+field("Additional item compendium IDs (comma-separated)",input("extraPacks",old?.extraPacks?.join(",")??""))+field("Generate / replace stock",check("generate",!old))+field("Hidden from players",check("hidden",tile?.hidden??false)),["reserve","cash","dc","stockCount","background","portrait","portraitX","portraitY","portraitScale","extraPacks","generate","hidden"],old?"Save Shop":"Place Shop",580);
 if(!second)return;
 const reserve=int(second.reserve,0,1000000)*100,cash=int(Math.round(Number(second.cash)*100),0,100000000);
 const shop={name:first.name.trim()||VENDORS[first.vendor].name,vendor:first.vendor,settlement:first.settlement,grade,keeper:first.keeper,friendly:first.friendly,reserve,dc:int(second.dc,5,35),stockCount:int(second.stockCount,1,200),background:second.background.trim(),portrait:second.portrait.trim(),portraitX:int(second.portraitX,-100,200),portraitY:int(second.portraitY,-100,200),portraitScale:int(second.portraitScale,10,200),extraPacks:second.extraPacks.split(",").map(s=>s.trim()).filter(Boolean),gold:cash,lastRefill:old?.lastRefill??now(),barter:old?.barter??{},stock:old?.stock??[],pending:null};
 if(second.generate){if(old&&!await confirmShop("Replace Stock","<p>Replace the current inventory, including items sold by players?</p>","Replace Stock"))return;shop.stock=generateStock(await stockSources(shop),shop).map(r=>({...r,id:foundry.utils.randomID()}));if(!shop.stock.length)ui.notifications.warn("No matching inventory. Build the relevant compendiums or add item sources.");}
 if(canvas.scene?.id!==scene.id)throw Error("Scene changed.");
 if(tile){if(cfg(tile)?.pending||JSON.stringify(cfg(tile))!==JSON.stringify(old))throw Error("Shop changed while editing. Reopen settings.");await tile.update({hidden:second.hidden,"flags.the-system.shop":shop});}
 else{const g=Number(scene.grid?.size)||100;if(!await placeNewTile(scene,{width:g,height:g,hidden:second.hidden,texture:{src:ICON},flags:{[ID]:{[FLAG]:shop}}},shop.name))return;}
 ui.notifications.info(shop.name+" saved · "+shop.stock.length+" stock entries.");
}
async function manageInventory(tile){
 const old=cfg(tile);const answer=await dialog("Inventory · "+old.name,field("Stock entry",select("id",[["new","Add item by UUID"],...old.stock.map(r=>[r.id,r.name+" ×"+r.quantity+" · "+showMoney(r.base)])],"new"))+field("Item UUID (new item only)",input("uuid",""))+field("Quantity (0 removes existing entry)",input("quantity",1,"number"))+field("Unit value in cp (0 uses market value)",input("price",0,"number")),["id","uuid","quantity","price"],"Save Stock");
 if(!answer)return;const q=int(answer.quantity,0,100000),base=int(answer.price,0,100000000),next=clone(old);
 if(answer.id==="new"){const d=await fromUuid(answer.uuid.trim());if(!d||d.documentName!=="Item"||!PHYSICAL.includes(d.type)||!q)throw Error("Enter a valid item UUID and positive quantity.");next.stock.push({id:foundry.utils.randomID(),uuid:d.uuid,name:d.name,img:d.img,type:d.type,category:itemCategory(d),tier:rarityTier(d),base:base||marketPrice(d),quantity:q});}
 else{const row=next.stock.find(r=>r.id===answer.id);if(!row)throw Error("Stock entry missing.");if(!q)next.stock=next.stock.filter(r=>r.id!==row.id);else{row.quantity=q;if(base)row.base=base;}}
 if(JSON.stringify(cfg(tile))!==JSON.stringify(old))throw Error("Shop changed while editing.");await tile.setFlag(ID,FLAG,next);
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
 const quantity=check.itemId?Number(actor.items.get(check.itemId)?.system.quantity??0):[...actor.items].filter(i=>i.name===check.name&&i.type===check.type).reduce((n,i)=>n+Number(i.system.quantity??0),0);
 return {wallet:walletValue(actor.system.currency),quantity};
}
const matches=(a,b)=>!!a&&!!b&&a.wallet===b.wallet&&a.quantity===b.quantity;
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
export async function resolveShopAction(actor,tile,requester,request,atomic){
 if(!requester?.active||!actor?.testUserPermission(requester,"OWNER")||actor.type!=="character"||!shopInRange(actor,tile,requester)||requester.viewedScene&&requester.viewedScene!==tile.parent.id)throw Error("Select your character near the shop.");
 if(locks.has(tile.uuid))throw Error("Shop is processing another transaction. Try again.");
 locks.add(tile.uuid);
 try{
  if(cfg(tile)?.pending)await recoverShop(tile);
  const old=cfg(tile);
  const shop=clone(refreshedShop(old,now())),key=actor.uuid;
  if(request.action==="barter"){
   if(shop.friendly)return {success:true,total:null};
   if(!canBarter(shop,key,now()))throw Error("You have already bartered here in the last 24 hours.");
   const rolls=await actor.rollSkill({skill:"per",ability:"cha"},{configure:false,options:{chooseAbility:false}},{data:{flavor:"Barter · "+shop.name+" · DC "+shop.dc}}),roll=Array.isArray(rolls)?rolls[0]:rolls;
   if(!Number.isFinite(roll?.total))throw Error("Barter cancelled.");
   if(JSON.stringify(cfg(tile))!==JSON.stringify(old)||!shopInRange(actor,tile,requester))throw Error("Shop changed during negotiation.");
   shop.barter??={};shop.barter[key]={at:now(),success:roll.total>=shop.dc};await tile.setFlag(ID,FLAG,shop);return {success:roll.total>=shop.dc,total:roll.total};
  }
  if(request.action==="refresh"){if(JSON.stringify(old)!==JSON.stringify(shop))await tile.setFlag(ID,FLAG,shop);return {};}
  if(!["buy","sell"].includes(request.action))throw Error("Invalid shop action.");
  const q=int(request.quantity,1,10000),deal=currentDeal(shop,key,now()),buy=request.action==="buy";
  let row,item,data,base;
  if(buy){row=shop.stock.find(r=>r.id===request.id);if(!row||row.quantity<q)throw Error("Not enough stock.");base=row.base;const source=row.data??await fromUuid(row.uuid);if(!source)throw Error("Source item missing. Ask the GM to restock.");data=cleanItem(source);}
  else{item=actor.items.get(request.id);if(!item||!PHYSICAL.includes(item.type)||Number(item.system.quantity)<q)throw Error("Item unavailable.");if(actor.items.some(i=>i.system.container===item.id))throw Error("Empty the container before selling it.");data=cleanItem(item);base=marketPrice(item);}
  const unit=shopQuote(base,deal)[buy?"buy":"sell"],total=unit*q;if(!Number.isSafeInteger(total)||unit!==request.unit)throw Error("Price changed. Reopen the offer.");
  if(buy&&walletValue(actor.system.currency)<total)throw Error("Not enough money.");if(!buy&&shop.gold<total)throw Error("The shopkeeper cannot afford this sale.");
  const next=clone(shop);
  if(buy){next.stock.find(r=>r.id===row.id).quantity-=q;next.gold+=total;}
  else{next.gold-=total;next.stock.push({id:foundry.utils.randomID(),name:data.name,img:data.img,type:data.type,category:itemCategory(data),tier:rarityTier(data),base,quantity:q,data});}
  // Preserve the exact sale/buy price basis across resales, including books and crystals.
  data.system.price={value:base/100,denomination:"gp"};
  const id=foundry.utils.randomID(24),check={name:data.name,type:data.type,itemId:buy?null:item.id};
  check.before=actorTradeState(actor,check);check.after={wallet:check.before.wallet+(buy?-total:total),quantity:check.before.quantity+(buy?q:-q)};
  const pending={id,actor:actor.uuid,description:(buy?"Buy ":"Sell ")+q+" × "+data.name+" for "+showMoney(total),before:shop,after:next,check};
  if(JSON.stringify(cfg(tile))!==JSON.stringify(old)||!shopInRange(actor,tile,requester))throw Error("Shop changed. Reopen the offer.");
  await tile.setFlag(ID,FLAG,{...shop,pending});
  try{await atomic(actor,tx=>{
    if(buy){tx.shopMoney(-total);tx.add(data,q);}else{const live=tx.items.find(i=>i._id===item.id);if(!live||Number(live.system.quantity)<q||marketPrice(live)!==base)throw Error("Item changed.");tx.shopMoney(total);tx.take(live,q);}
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
  try{await clearPending(tile,next);}catch(e){
   console.warn(ID,"Trade saved; shop synchronization will retry",id,e);
   // The actor receipt is saved. Never ask the player to repeat a completed trade.
  }
  return {name:data.name,quantity:q,total};
 }finally{locks.delete(tile.uuid);}
}
const fronts=new Map();
function visualPath(s){const v=String(s??"");return /^(?:javascript|data:text\/html):/i.test(v)?"":v;}
function visibleName(i){return i.system?.identified===false?i.system.unidentified?.name||"Unidentified item":i.name;}
function rarityColor(t){return ["#c1c5c9","#6bd28a","#75b0ff","#d39aff","#ffbe59","#ff7379"][t]??"#c1c5c9";}
async function browse(actor,tile,category,request){
 while(tile.parent?.tiles?.get(tile.id)&&shopInRange(actor,tile)){
  if(cfg(tile)?.pending){try{await request(actor,tile,{action:"refresh"});}catch(e){ui.notifications.warn(e.message);return;}if(cfg(tile)?.pending){ui.notifications.warn("Shop is synchronizing. Reopen to retry.");return;}}
  const s=refreshedShop(cfg(tile),now()),deal=currentDeal(s,actor.uuid,now()),sell=category==="sell",rows=sell?[...actor.items].filter(i=>PHYSICAL.includes(i.type)&&Number(i.system.quantity)>0).map(i=>({id:i.id,name:visibleName(i),img:i.img,tier:i.system.identified===false?0:rarityTier(i),quantity:i.system.quantity,base:marketPrice(i)})):s.stock.filter(r=>r.category===category&&r.quantity>0);
  const html='<div class="ts-shop-ledger"><span>Your funds <b>'+showMoney(walletValue(actor.system.currency))+'</b></span><span>Shop funds <b>'+showMoney(s.gold)+'</b></span></div><div class="ts-shop-list">'+(rows.length?rows.map(r=>{const unit=shopQuote(r.base,deal)[sell?"sell":"buy"];return '<label class="ts-shop-row"><input type="radio" name="item" value="'+esc(r.id)+'"><img style="border-color:'+rarityColor(r.tier)+'" src="'+esc(r.img||"icons/svg/item-bag.svg")+'" alt=""><span><b style="color:'+rarityColor(r.tier)+'">'+esc(r.name)+'</b><small>In stock: '+r.quantity+'</small></span><strong>'+showMoney(unit)+'</strong></label>';}).join(""):"<p>No items available.</p>")+'</div>'+field("Quantity",input("quantity",1,"number"))+(deal?'<p class="ts-shop-deal">Favorable prices active</p>':"");
  const v=await foundry.applications.api.DialogV2.wait({classes:["ts-holographic-dialog","ts-shop-category"],window:{title:sell?"Sell Items":CATEGORIES[category]},position:{width:520},content:html,buttons:[{action:"trade",label:sell?"Sell":"Buy",callback:(_e,b)=>({action:"trade",id:b.form.querySelector('input[name="item"]:checked')?.value,quantity:Number(b.form.elements.quantity.value)})},{action:"barter",label:"Barter",callback:()=>({action:"barter"})},{action:"close",label:"Back",callback:()=>null}],close:()=>null});
  if(!v)return;
  try{
   if(v.action==="barter"){const r=await request(actor,tile,{action:"barter"});ui.notifications.info(r.success?"Barter successful. Better prices available.":"Barter failed.");continue;}
   const row=rows.find(r=>r.id===v.id);if(!row)throw Error("Select an item.");const q=int(v.quantity,1,row.quantity),unit=shopQuote(row.base,deal)[sell?"sell":"buy"];
   if(!await confirmShop("Confirm "+(sell?"Sale":"Purchase"),'<div class="ts-shop-trade-summary"><img src="'+esc(row.img||"icons/svg/item-bag.svg")+'" alt=""><div><b style="color:'+rarityColor(row.tier)+'">'+esc(row.name)+'</b><small>Quantity: '+q+'</small></div><strong>'+showMoney(unit*q)+'</strong></div>',sell?"Sell":"Purchase"))continue;
   await request(actor,tile,{action:sell?"sell":"buy",id:row.id,quantity:q,unit});ui.notifications.info((sell?"Sold ":"Purchased ")+row.name+" ×"+q+".");
  }catch(e){ui.notifications.warn(e.message);}
 }
}
export async function openShop(actor,tile,request){
 if(!shopInRange(actor,tile))throw Error("Move within two grid squares of the shop.");
 if(fronts.has(actor.uuid)){fronts.get(actor.uuid).querySelector('[data-shop="close"]')?.click();if(fronts.has(actor.uuid))return;}
 try{await request(actor,tile,{action:"refresh"});}catch(e){ui.notifications.warn(e.message);}
 const root=document.createElement("section");root.className="ts-shop-front";root.setAttribute("role","dialog");root.setAttribute("aria-label","Shop");
 let busy=false,closed=false,hook;
 const close=()=>{closed=true;root.remove();if(fronts.get(actor.uuid)===root)fronts.delete(actor.uuid);if(hook!==undefined)Hooks.off("canvasTearDown",hook);window.removeEventListener("keydown",key);};
 const key=e=>{if(e.key==="Escape"&&!busy){e.preventDefault();close();}};window.addEventListener("keydown",key);
 function render(){if(closed)return;const s=refreshedShop(cfg(tile),now());if(!s){close();return;}const keeper=game.actors.get(s.keeper),portrait=visualPath(s.portrait||keeper?.img),bg=visualPath(s.background);
  root.innerHTML='<div class="ts-shop-backdrop"></div><div class="ts-shop-veil"></div>'+(portrait?'<img class="ts-shop-portrait" src="'+esc(portrait)+'" alt="">':"")+'<header><div><small>'+esc(GRADES[s.grade])+' · '+esc(VENDORS[s.vendor]?.name)+'</small><h1>'+esc(s.name)+'</h1><span>'+esc(keeper?.name??"Shopkeeper")+'</span></div><button data-shop="close" aria-label="Close shop"><i class="fas fa-times"></i></button></header><aside class="ts-shop-menu"><div class="ts-shop-balances"><span>Your funds <b>'+showMoney(walletValue(actor.system.currency))+'</b></span><span>Shop funds <b>'+showMoney(s.gold)+'</b></span></div>'+(s.friendly?'<p class="ts-shop-deal">Friendly · Guaranteed favorable prices</p>':currentDeal(s,actor.uuid,now())?'<p class="ts-shop-deal">Favorable prices active</p>':"")+'<h2>Browse wares</h2>'+Object.entries(CATEGORIES).filter(([k])=>s.stock.some(r=>r.category===k&&r.quantity>0)).map(([k,label])=>'<button data-shop="'+k+'">'+esc(label)+'<span>'+s.stock.filter(r=>r.category===k&&r.quantity>0).length+'</span></button>').join("")+'<button class="ts-shop-sell" data-shop="sell">Sell items <i class="fas fa-coins"></i></button></aside>';
  const b=root.querySelector(".ts-shop-backdrop");if(bg)b.style.backgroundImage='url("'+bg.replace(/["\\\n\r]/g,"")+'")';
  const img=root.querySelector(".ts-shop-portrait");if(img){img.style.left=s.portraitX+"%";img.style.top=s.portraitY+"%";img.style.height=s.portraitScale+"%";}
 }
 root.addEventListener("click",async e=>{const button=e.target.closest("button[data-shop]");if(!button||busy)return;const k=button.dataset.shop;if(k==="close"){close();return;}busy=true;root.classList.add("browsing");try{await browse(actor,tile,k,request);}catch(err){ui.notifications.warn(err.message);}finally{busy=false;root.classList.remove("browsing");render();}});
 hook=Hooks.on("canvasTearDown",close);fronts.set(actor.uuid,root);document.body.append(root);render();
}
