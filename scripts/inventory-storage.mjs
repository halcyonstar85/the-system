// Slot storage. Embedded item documents stay authoritative; bank entries are
// stored separately and transferred in the actor's bulk update.
const ID="the-system",LOC="inventoryLocation",BAG="inventoryBag",EQUIP="inventoryBagEquipped",INIT="inventoryInitialized",BANK="inventoryVault";
export const BAG_TIERS=["common","uncommon","rare","veryRare","legendary","artifact"];
export const BAG_NAMES=["Common","Uncommon","Rare","Epic","Legendary","Mythic"];
export const SPECIAL_BAGS={harvesting:"Harvester's Satchel",mining:"Miner's Ore Sack",fishing:"Angler's Tackle Bag",cooking:"Chef's Supply Bag",alchemy:"Alchemist's Satchel",blacksmithing:"Smith's Tool Bag",enchanting:"Enchanter's Pouch",tailoring:"Tailor's Sewing Bag",leatherworking:"Leatherworker's Bag",archaeology:"Relic Case"};
const flag=(i,k)=>i?.getFlag?.(ID,k)??i?.flags?.[ID]?.[k];
const id=i=>i?.id??i?._id;
const clone=x=>foundry.utils.deepClone(x);
const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const setting=(k,fallback)=>{try{return game.settings.get(ID,k)??fallback;}catch{return fallback;}};
export function bagSlots(a){const s=a?.system?.abilities?.str??{},n=Number(s.mod??Math.floor((Number(s.value??10)-10)/2));return Math.max(1,Math.min(20,Number.isFinite(n)?Math.floor(n):1));}
export function isStorageBag(i){return !!flag(i,BAG);}
export function isInventoryItem(i){return ["weapon","equipment","consumable","loot","container","tool","backpack"].includes(i?.type)&&i.system?.identifier!=="unarmed-strike";}
function tier(i){const raw=i.system?.rarities?.first?.()??(i.system?.rarities instanceof Set?[...i.system.rarities][0]:Array.isArray(i.system?.rarities)?i.system.rarities[0]:undefined)??flag(i,"craftRarity")??i.system?.rarity??flag(i,BAG)?.tier??"common";return ({epic:"veryRare",mythic:"artifact",veryrare:"veryRare"})[raw]??raw;}
export function bagCapacity(i){const b=flag(i,BAG);if(!b)return 0;const rank=Math.max(0,BAG_TIERS.indexOf(tier(i)));return (rank+1)*(b.profession?24:16);}
export function bagData(rank=0,profession=null){const r=BAG_TIERS[rank]??"common",label=BAG_NAMES[rank]??"Common",name=profession?label+" "+SPECIAL_BAGS[profession]:label+" Backpack",capacity=(rank+1)*(profession?24:16);return {name,type:"loot",img:"icons/svg/item-bag.svg",system:{quantity:1,source:{rules:"2014"},rarity:r,rarities:[r],description:{value:"<p>"+capacity+" inventory slots. "+(profession?"Only compatible "+profession+" materials and tools.":"General-purpose packed storage.")+"</p>"}},flags:{[ID]:{[BAG]:{tier:r,profession}}}};}
export function stackSize(i){if(isStorageBag(i)||["weapon","equipment","container","backpack","tool"].includes(i.type)||flag(i,"consumable"))return 1;const tags=flag(i,"materialDefinition")?.tags??[],n=String(i.name??"").toLowerCase();if(/ammunition|arrow|bolt/.test(n)||i.system?.type?.value==="ammo")return 50;if(tags.some(t=>["food","fish","bait","edible"].includes(t))||/bait|ration/.test(n)||flag(i,"meal"))return 20;if(i.type==="consumable")return 10;return i.type==="loot"?50:1;}
export function slotCost(i){return Math.ceil(Math.max(0,Number(i.system?.quantity??1)||0)/stackSize(i));}
export function compatible(bag,item,api=globalThis.game?.modules?.get(ID)?.api){
 if(isStorageBag(item))return false;
 const p=flag(bag,BAG)?.profession;if(!p)return true;
 if(flag(item,"artisanKit")===p)return true;
 const material=flag(item,"material"),m=flag(item,"materialDefinition"),tags=m?.tags??[],n=String(item.name??"").toLowerCase();
 if(p==="fishing"&&(flag(item,"fishingGear")||flag(item,"artificialFly")||flag(item,"tinkerBait")||/fishing (rod|pole|tackle|bait)|\bfish(?:ing)? bait\b/.test(n)||tags.some(t=>["fish","bait"].includes(t))))return true;
 if(p==="harvesting"&&material&&(m?.origin||tags.some(t=>["organic","herb","botanical","plant","raw-hide","bone","meat","fang","fiber"].includes(t))))return true;
 if(p==="mining"&&material&&tags.some(t=>["ore","metal","gem","stone","mineral","forge-metal","uncut-jewel"].includes(t)))return true;
 if(p==="cooking"&&material&&tags.some(t=>["food","edible","fish","meat"].includes(t)))return true;
 if(material){try{if(api?.materialUses?.(material,m)?.some(x=>x.profession===p))return true;}catch{}}
 const toolNames={harvesting:/harvest|skinning|herbalism/,mining:/pickaxe|mining/,fishing:/fishing|angler/,cooking:/cook|chef/,alchemy:/alchem/,blacksmithing:/smith/,enchanting:/enchant|jewel/,tailoring:/tailor|weav|sewing/,leatherworking:/leatherwork/,archaeology:/archaeolog|excavat/};
 return item.type==="tool"&&!!toolNames[p]?.test(n);
}
export function inventoryView(a,options={}){
 const cap=Math.max(1,Number(options.prepared??setting("preparedInventorySlots",12))||12),bankCap=Math.max(1,Number(options.bank??setting("inventoryBankSlots",120))||120);
 const items=Array.from(a?.items??[]).filter(isInventoryItem),bags=items.filter(isStorageBag),equipped=bags.filter(i=>flag(i,EQUIP)).sort((a,b)=>String(id(a)).localeCompare(String(id(b))));
 const active=equipped.slice(0,bagSlots(a)),inactive=equipped.slice(bagSlots(a)),zones=new Map([["prepared",{name:"Prepared Inventory",capacity:cap,used:0,items:[]}],...active.map(i=>[id(i),{name:i.name,bag:i,capacity:bagCapacity(i),used:0,items:[]}])]),where=new Map(),overflow=[];
 const place=(i,key)=>{const z=zones.get(key),n=slotCost(i);if(!z||z.used+n>z.capacity||z.bag&&!compatible(z.bag,i,options.api))return false;z.items.push(i);z.used+=n;where.set(id(i),key);return true;};
 const pending=[];
 for(const i of items){if(equipped.includes(i)){where.set(id(i),"bag");continue;}if(i.system?.equipped&&!isStorageBag(i)){where.set(id(i),"equipped");continue;}const loc=flag(i,LOC);if(loc){if(!place(i,loc)){overflow.push(i);where.set(id(i),"overflow");}}else pending.push(i);}
 for(const i of pending){const keys=flag(a,INIT)?[...active.map(id),"prepared"]:["prepared",...active.map(id)];if(!keys.some(k=>place(i,k))){overflow.push(i);where.set(id(i),"overflow");}}
 const bank=Object.entries(flag(a,BANK)??{}).map(([key,item])=>({...item,_id:key}));return {zones,where,overflow,bags:active,inactive,maxBags:bagSlots(a),bank,bankCapacity:bankCap,bankUsed:bank.reduce((n,i)=>n+slotCost(i),0)};
}
export function inventoryAvailable(item){
 if(!isInventoryItem(item)||!item?.actor||item.actor.type!=="character"||!flag(item.actor,INIT))return true;
 const loc=inventoryView(item.actor).where.get(id(item));return loc==="prepared"||loc==="equipped";
}
export function requirePrepared(item){if(item&&!inventoryAvailable(item))throw Error("Unpack this item into prepared inventory before using or equipping it.");}
const busy=new Set(),jobs=new Map();
export function inventoryJob(a){return jobs.get(a.uuid);}
function ensure(a){if(!a?.isOwner||a.type!=="character")throw Error("Owned character required.");}
export async function initializeInventory(a){
 ensure(a);if(flag(a,INIT)||busy.has(a.uuid))return;busy.add(a.uuid);
 try{
  let bag=Array.from(a.items).find(isStorageBag);if(!bag){const data=bagData();data.flags[ID][EQUIP]=true;[bag]=await a.createEmbeddedDocuments("Item",[data]);if(!bag)throw Error("Starter bag could not be created.");}else if(!Array.from(a.items).some(i=>isStorageBag(i)&&flag(i,EQUIP)))await bag.setFlag(ID,EQUIP,true);
  const view=inventoryView(a),updates=[];for(const i of a.items){const loc=view.where.get(id(i));if(["prepared","overflow",...view.bags.map(id)].includes(loc)&&!flag(i,LOC))updates.push({_id:id(i),["flags."+ID+"."+LOC]:loc});}
  if(updates.length)await a.updateEmbeddedDocuments("Item",updates);await a.setFlag(ID,INIT,true);
 }finally{busy.delete(a.uuid);}
}
function combatHere(){return !!game.combat?.started&&(!game.combat.scene||game.combat.scene.id===canvas?.scene?.id);}
function safe(a){const ctx=game.modules.get(ID)?.api?.inventorySafe?.(a);return !!ctx?.safe&&!ctx?.combat;}
export function atGuildBank(a){return !!canvas?.ready&&!!canvas.scene?.getFlag(ID,"inventoryBankHall")&&!combatHere()&&(canvas.tokens?.placeables??[]).some(t=>t.actor?.uuid===a.uuid&&(!t.document?.hidden||game.user.isGM));}
function checkTarget(a,item,destination){const v=inventoryView(a),z=v.zones.get(destination),from=v.where.get(id(item));if(!z||from==="bag"||from==="equipped")throw Error("Unequip this item first.");if(from===destination)return false;if(z.bag&&!compatible(z.bag,item))throw Error("This profession bag cannot hold that item.");if(z.used+slotCost(item)>z.capacity)throw Error("Not enough free inventory slots.");return true;}
export async function moveInventory(a,itemId,destination,refresh=()=>{}){
 ensure(a);if(busy.has(a.uuid))throw Error("Another inventory operation is in progress.");let item=a.items.get(itemId);if(!item||!isInventoryItem(item))throw Error("Item unavailable.");if(!checkTarget(a,item,destination))return;
 const from=inventoryView(a).where.get(itemId),unpack=destination==="prepared"&&from!=="prepared";
 if(unpack&&!safe(a))throw Error("Unpacking requires a designated safe crafting area outside combat.");if(combatHere())throw Error("Cannot rearrange packed inventory during combat.");
 busy.add(a.uuid);
 try{
  if(unpack){const ms=Math.max(0,Number(setting("inventoryUnpackSeconds",30))||0)*1000,start=Date.now(),original=JSON.stringify(item.toObject());jobs.set(a.uuid,{name:item.name,start,end:start+ms});refresh();
   while(Date.now()<start+ms){await new Promise(resolve=>setTimeout(resolve,Math.min(500,Math.max(0,start+ms-Date.now()))));if(!safe(a))throw Error("Unpacking interrupted. Item retained.");refresh();}
   item=a.items.get(itemId);if(!item||JSON.stringify(item.toObject())!==original||!safe(a))throw Error("Unpacking interrupted. Item retained.");if(!checkTarget(a,item,destination))return;
  }
  await item.setFlag(ID,LOC,destination);
 }finally{jobs.delete(a.uuid);busy.delete(a.uuid);refresh();}
}
export async function toggleStorageBag(a,itemId){
 ensure(a);if(busy.has(a.uuid))throw Error("Inventory is busy.");const i=a.items.get(itemId),v=inventoryView(a);if(!isStorageBag(i))throw Error("Bag unavailable.");if(!safe(a)&&!game.user.isGM)throw Error("Change bags inside a safe crafting area.");busy.add(a.uuid);
 try{
 if(flag(i,EQUIP)){if(Array.from(a.items).some(x=>flag(x,LOC)===itemId)||v.zones.get(itemId)?.items.length)throw Error("Empty the bag before removing it.");const p=v.zones.get("prepared");if(p.used+slotCost(i)>p.capacity)throw Error("Make room in prepared inventory for the bag.");await i.update({["flags."+ID+"."+EQUIP]:false,["flags."+ID+"."+LOC]:"prepared"});}
 else{if(v.bags.length>=v.maxBags)throw Error("All available bag slots are occupied.");if(Number(i.system.quantity??1)!==1)throw Error("Separate stacked bags before equipping.");await i.setFlag(ID,EQUIP,true);}
 }finally{busy.delete(a.uuid);}
}
function cleanData(i){const d=clone(i.toObject());for(const k of ["_id","_stats","sort","folder","ownership"])delete d[k];d.system??={};if("equipped" in d.system)d.system.equipped=false;delete d.system.container;d.flags??={};d.flags[ID]??={};delete d.flags[ID][LOC];delete d.flags[ID][EQUIP];delete d.flags[ID].gearSlot;return d;}
function bankActor(a,vault){const d=a.toObject();delete d.items;d.flags??={};d.flags[ID]??={};d.flags[ID][BANK]=vault;return d;}
export async function bankDeposit(a,itemId){
 ensure(a);if(busy.has(a.uuid))throw Error("Inventory is busy.");const i=a.items.get(itemId),v=inventoryView(a),loc=v.where.get(itemId);if(!i||!isInventoryItem(i)||["bag","equipped"].includes(loc)||i.system.attuned)throw Error("Unequip and unattune this item before depositing.");if(Object.values(a.getFlag(ID,"professions")?.fishingEquipment??{}).includes(itemId))throw Error("Remove this item from the fishing loadout before depositing.");if(i.system.container||Array.from(a.items).some(x=>x.system?.container===itemId))throw Error("Empty containers and remove their contents before banking.");if(v.bankUsed+slotCost(i)>v.bankCapacity)throw Error("Bank is full.");
 busy.add(a.uuid);try{const vault=clone(flag(a,BANK)??{});const key=foundry.utils.randomID();vault[key]=cleanData(i);await a.performBulkUpdate({actor:bankActor(a,vault),create:[],item:[],delete:[itemId]},{updateOptions:{diff:false,recursive:false}});if(a.items.get(itemId)||!flag(a,BANK)?.[key])throw Error("Deposit could not be verified. Inspect the inventory and bank before retrying.");}finally{busy.delete(a.uuid);}
}
export async function bankWithdraw(a,key,destination){
 ensure(a);if(!atGuildBank(a))throw Error("Withdrawals require the guild hall bank location.");if(busy.has(a.uuid))throw Error("Inventory is busy.");const vault=clone(flag(a,BANK)??{}),item=vault[key],v=inventoryView(a),z=v.zones.get(destination);if(!item||!z)throw Error("Bank item or destination unavailable.");if(z.bag&&!compatible(z.bag,item)||z.used+slotCost(item)>z.capacity)throw Error("That inventory cannot accept this item.");busy.add(a.uuid);
 try{delete vault[key];item.flags??={};item.flags[ID]??={};item.flags[ID][LOC]=destination;await a.performBulkUpdate({actor:bankActor(a,vault),create:[item],item:[],delete:[]},{updateOptions:{diff:false,recursive:false}});if(flag(a,BANK)?.[key])throw Error("Withdrawal could not be verified. Inspect the inventory and bank before retrying.");}finally{busy.delete(a.uuid);}
}
export async function configureGuildBank(){if(!game.user.isGM||!canvas.scene)throw Error("GM: open the guild hall scene.");const s=canvas.scene,on=!!s.getFlag(ID,"inventoryBankHall");const ok=await foundry.applications.api.DialogV2.confirm({window:{title:"Guild Bank Withdrawal Location"},content:"<p>"+(on?"Remove":"Designate")+" "+esc(s.name)+" as a guild bank withdrawal location?</p>"});if(!ok)return;if(on)await s.unsetFlag(ID,"inventoryBankHall");else await s.setFlag(ID,"inventoryBankHall",true);ui.notifications.info(on?"Bank withdrawal access removed.":"Guild bank withdrawal access enabled.");}
export function inventoryTabs(w,v){const current=w.storage??"prepared",tabs=[["prepared","Prepared"],["packed","Packed"],["bank","Bank"],...(v.overflow.length||v.inactive.length?[["overflow","Overflow"]]:[])];return '<nav class="ts-inv-tabs">'+tabs.map(([k,n])=>'<button type="button" data-do="storage:'+k+'" class="'+(current===k?"selected":"")+'">'+n+'</button>').join("")+'</nav>';}
export function inventoryBagBar(w,v){return '<div class="ts-inv-bags"><small>BAG SLOTS · '+v.bags.length+' / '+v.maxBags+'</small><div>'+Array.from({length:v.maxBags},(_,n)=>{const b=v.bags[n];return b?'<div class="ts-inv-bag-slot"><button type="button" data-do="storagebag:'+esc(id(b))+'" class="'+(w.bagId===id(b)?"selected":"")+'" title="'+esc(b.name)+'"><img src="'+esc(b.img)+'"><small>'+v.zones.get(id(b)).used+'/'+bagCapacity(b)+'</small></button><button type="button" data-do="togglebag:'+esc(id(b))+'" title="Remove bag">×</button></div>':'<div class="ts-inv-bag-slot empty" title="Available bag slot"><i class="fas fa-bag-shopping"></i></div>';}).join("")+'</div>'+(v.inactive.length?'<p>'+v.inactive.length+' bag(s) exceed current Strength capacity. Contents are preserved in overflow.</p>':"")+'</div>';}
export function chooseStorage(w,v){if(w.storage==="bank")return {key:"bank",items:v.bank,used:v.bankUsed,capacity:v.bankCapacity,name:"Personal Guild Bank"};if(w.storage==="overflow")return {key:"overflow",items:[...v.overflow,...v.inactive],used:v.overflow.reduce((n,i)=>n+slotCost(i),0),capacity:0,name:"Recovery Overflow"};if(w.storage==="packed"){if(!v.bags.some(b=>id(b)===w.bagId))w.bagId=id(v.bags[0]);return {key:w.bagId,...(v.zones.get(w.bagId)??{items:[],used:0,capacity:0,name:"No bag equipped"})};}return {key:"prepared",...v.zones.get("prepared")};}
export function storageTargets(v,item,from){return [...v.zones].filter(([k,z])=>k!==from&&(!z.bag||compatible(z.bag,item))&&z.used+slotCost(item)<=z.capacity);}
globalThis.Hooks?.once("init",()=>{for(const [k,name,hint,def] of [["preparedInventorySlots","Prepared inventory slots","Immediately accessible item slots.",12],["inventoryBankSlots","Personal bank slots","Maximum slots per character vault.",120],["inventoryUnpackSeconds","Unpacking time (seconds)","Real-world seconds required to unpack a stack in a safe area.",30]])game.settings.register(ID,k,{name,hint,scope:"world",config:true,type:Number,default:def,range:{min:k==="inventoryUnpackSeconds"?0:1,max:k==="inventoryBankSlots"?1000:k==="inventoryUnpackSeconds"?300:100,step:1}});});
