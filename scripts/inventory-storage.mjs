import {EXTERNAL_GEAR,externalGearKey,expeditionStackLimit} from "./expedition-gear.mjs";
import {packBagIcon,packBeltIcon} from "./profession-icon-pack.mjs";
import {GIZZARD_BAIT_ID} from "./gizzard-bait.mjs";
import {isFishingStorageBag,fishingStorageBagData,fishingTackle,fishingBait,tackleBoxData,tackleBoxCapacity,tackleBoxArtwork,tackleNeedsSource,originalTackleSource} from "./fishing-equipment.mjs";
import {professionItemUses} from "./profession-item-storage.mjs";
import {fishingSpecialRod} from "./fishing-equipment.mjs";
import {cookedStackKey} from "./profession-stacking.mjs";
import {fishArtwork,applyPreparedFishArtwork} from "./fish-artwork.mjs";
// Slot storage. Embedded item documents stay authoritative; bank entries are
// stored separately and transferred in the actor's bulk update.
const ID="the-system",LOC="inventoryLocation",BAG="inventoryBag",EQUIP="inventoryBagEquipped",INIT="inventoryInitialized",BANK="inventoryVault",BASE="inventoryBaseBackpack",SLOT="inventoryBagSlot",CATCH="inventoryCatchProfession",ENCUMBERED="inventoryOverencumbered";
export const PACKED_KEY="packed",PACKED_CAPACITY=20,OBELISK_FLAG="guildObelisk",POTION_BELT_KEY="potion-belt";
const BELT="potionBelt",BELT_ISSUED="potionBeltIssued",POSITION="inventorySlotPosition";
const GUILD_BANK="sharedGuildBank",BANK_RECEIPT="guildBankReceipt",BANK_BAG="guildBankBag";
export const GUILD_BAG_COUNT=10;
export const BAG_TIERS=["common","uncommon","rare","veryRare","legendary","artifact"];
export const BAG_NAMES=["Common","Uncommon","Rare","Epic","Legendary","Mythic"];
export const BASE_BACKPACK_CAPACITY=12;
const STARTER_BACKPACK="inventoryStarterBackpack";
export const DEFAULT_PACKING_SECONDS=15;
export function isStarterBackpack(i){return flag(i,STARTER_BACKPACK)===true||(/^Base Backpack$/i.test(String(i?.name??""))&&isStorageBag(i)&&!isProfessionBag(i))||(isBaseBackpack(i)&&flag(i,STARTER_BACKPACK)!==false);}
// Prior releases allowed ordinary backpacks as secondary bags. Preserve the
// already-equipped legacy extras (and their contents) as universal bags.
export function legacyUniversalBag(i){const b=flag(i,BAG);return !!b&&!b.profession&&!b.kind&&!b.utilityBackpack&&!isBaseBackpack(i)&&!isStarterBackpack(i)&&flag(i,EQUIP)===true&&flag(i,STARTER_BACKPACK)===undefined;}
export function isPrimaryBackpack(i){
 if(!isStorageBag(i)||isProfessionBag(i))return false;
 const b=flag(i,BAG);
 if(isBaseBackpack(i)||isStarterBackpack(i)||utilityBackpack(i))return true;
 return b?.kind!=="universal"&&!legacyUniversalBag(i);
}
export function isBackpackReplacement(i){return isPrimaryBackpack(i)&&!isEquippedStorageBag(i);}
export function utilityBackpack(i){const b=flag(i,BAG);return !!b&&!b.profession&&b.utilityBackpack===true;}
export function backpackCapacity(i){return !i||isStarterBackpack(i)||utilityBackpack(i)&&flag(i,BAG).basicUtility===true?BASE_BACKPACK_CAPACITY:BASE_BACKPACK_CAPACITY+tierBagCapacity(BAG_TIERS.indexOf(tier(i)));}
export function tierBagCapacity(rank=0,profession=null){return (profession?12:4)+2*Math.max(0,Math.min(BAG_TIERS.length-1,Math.floor(Number(rank)||0)));}
export const SPECIAL_BAGS={harvesting:"Harvesting Bag",mining:"Miner's Ore Sack",fishing:"Angler's Tackle Bag",cooking:"Chef's Supply Bag",alchemy:"Alchemist's Satchel",blacksmithing:"Smith's Tool Bag",enchanting:"Enchanter's Pouch",tailoring:"Tailor's Sewing Bag",leatherworking:"Leatherworker's Bag",archaeology:"Relic Case"};
const flag=(i,k)=>i?.getFlag?.(ID,k)??i?.flags?.[ID]?.[k];
const id=i=>i?.id??i?._id;
const clone=x=>foundry.utils.deepClone(x);
const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const setting=(k,fallback)=>{try{return game.settings.get(ID,k)??fallback;}catch{return fallback;}};
function strengthModifier(a){const s=a?.system?.abilities?.str??{},n=Number(s.mod??Math.floor((Number(s.value??10)-10)/2));return Number.isFinite(n)?Math.floor(n):0;}
export function bagSlots(a){const primary=Array.from(a?.items??[]).find(isBaseBackpack);return Math.max(1,Math.min(20,strengthModifier(a)))+(utilityBackpack(primary)?1:0);}
export function packedBagCapacity(a){return PACKED_CAPACITY+10*Math.max(0,strengthModifier(a));}
export function isStorageBag(i){return !!flag(i,BAG)||!!fishingTackle(i);}
export function isBaseBackpack(i){return isStorageBag(i)&&flag(i,BASE)===true;}
export function isProfessionBag(i){return isStorageBag(i)&&!!(flag(i,BAG)?.profession||fishingTackle(i));}
export function bagSlotAccepts(i,slot){return isStorageBag(i)&&!isPrimaryBackpack(i)&&(slot!==0||isProfessionBag(i));}
export function isEquippedStorageBag(i){return isStorageBag(i)&&(isBaseBackpack(i)||!!flag(i,EQUIP));}
export function isInventoryItem(i){return ["weapon","equipment","consumable","loot","container","tool","backpack"].includes(i?.type)&&i.system?.identifier!=="unarmed-strike";}
function tier(i){const raw=i.system?.rarities?.first?.()??(i.system?.rarities instanceof Set?[...i.system.rarities][0]:Array.isArray(i.system?.rarities)?i.system.rarities[0]:undefined)??flag(i,"craftRarity")??i.system?.rarity??flag(i,BAG)?.tier??"common";return ({epic:"veryRare",mythic:"artifact",veryrare:"veryRare"})[raw]??raw;}
export function isPotion(i){
 if(i?.type!=="consumable"||flag(i,"meal"))return false;
 const type=i.system?.type?.value??i.system?.consumableType;
 return flag(i,"potion")===true||type==="potion"||/\b(potion|elixir|antitoxin)\b/i.test(String(i.name??""));
}
export function isPotionBelt(i){return i?.type==="equipment"&&!!flag(i,BELT);}
export function potionBeltCapacity(i){if(!isPotionBelt(i))return 0;return Math.max(1,Math.min(6,Number(flag(i,BELT)?.slots)||1));}
export function potionBeltData(rank=0,equipped=false){
 const n=Math.max(0,Math.min(5,Math.floor(Number(rank)||0))),r=BAG_TIERS[n],name=n===0?"Basic Potion Belt":BAG_NAMES[n]+" Potion Belt",slots=n+1;
 return {name,type:"equipment",img:packBeltIcon(n)??"modules/the-system/assets/potion-belt.svg",effects:[],system:{identifier:"potion-belt-"+r,description:{value:"<p>Holds "+slots+" individual potion"+(slots===1?"":"s")+" in immediately accessible waist storage. Potions kept in the packed bag must be transferred to an equipped potion belt before use.</p>"},type:{value:"trinket"},quantity:1,equipped,attuned:false,attunement:"",properties:[],activities:{},weight:{value:0.5},price:{value:[2,10,40,100,250,600][n],denomination:"gp"},rarity:r,rarities:[r]},flags:{[ID]:{[BELT]:{slots},...(equipped?{gearSlot:"waist"}:{})}}};
}
function waistEquipment(i){return i?.system?.equipped&&(flag(i,"gearSlot")==="waist"||!flag(i,"gearSlot")&&/belt|girdle|sash/i.test(i.name??""));}
export function equippedPotionBelt(items){const worn=Array.from(items??[]).filter(waistEquipment),belt=worn.find(i=>flag(i,"gearSlot")==="waist")??worn[0];return isPotionBelt(belt)?belt:null;}
export function zoneAccepts(zone,item,api){if(!zone)return false;if(zone.external)return zone.external===externalGearKey(item);if(zone.potionBelt)return isPotion(item);if(zone.prepared&&isPotion(item))return false;return !zone.bag||compatible(zone.bag,item,api);}
export function bagCapacity(i){if(isPrimaryBackpack(i))return backpackCapacity(i);if(fishingTackle(i))return tackleBoxCapacity(i);const b=flag(i,BAG);if(!b)return 0;return tierBagCapacity(BAG_TIERS.indexOf(tier(i)),b.profession);}
export function primaryStorageDescription(i){return "<p>"+backpackCapacity(i)+" inventory slots. Equip only in the primary backpack slot."+(utilityBackpack(i)?" Grants one additional universal bag slot while equipped.":"")+"</p>";}
export function universalStorageDescription(i){return "<p>"+tierBagCapacity(BAG_TIERS.indexOf(tier(i)))+" inventory slots. General-purpose prepared storage. Equip in a universal bag slot; cannot replace the primary backpack.</p>";}
const BAG_ART_ROOT="modules/the-system/assets/bags/";
export const BAG_ART=Object.freeze(Object.fromEntries(["backpack","packed","overflow","coin-purse","fishing","harvesting","cooking","alchemy","blacksmithing","enchanting"].map(k=>[k,BAG_ART_ROOT+k+".webp"])));
export function bagArtwork(profession=null,rank=0){return packBagIcon(profession,rank)??BAG_ART[profession??"backpack"]??"icons/svg/item-bag.svg";}
export function storageItemArtwork(item){
 if(!isStorageBag(item))return fishArtwork(item)??"icons/svg/item-bag.svg";
 if(isFishingStorageBag(item))return bagArtwork("fishing");
 if(fishingTackle(item))return tackleBoxArtwork(item);
 const old=item.img;
 // Preserve deliberately customized bag artwork; replace the former default.
 return !old||old==="icons/svg/item-bag.svg"||Object.values(BAG_ART).includes(old)?bagArtwork(flag(item,BAG)?.profession,BAG_TIERS.indexOf(tier(item))):old;
}
export function bagData(rank=0,profession=null){const r=BAG_TIERS[rank]??"common",label=BAG_NAMES[rank]??"Common",name=profession?label+" "+SPECIAL_BAGS[profession]:label+" Backpack",capacity=profession?tierBagCapacity(rank,profession):BASE_BACKPACK_CAPACITY+tierBagCapacity(rank);return {name,type:"loot",img:bagArtwork(profession,rank),system:{quantity:1,source:{rules:"2014"},rarity:r,rarities:[r],description:{value:"<p>"+capacity+" inventory slots. "+(profession==="harvesting"?"Prepared storage for harvesting rewards, tools and consumables. Equip in an additional bag slot.":profession?"Prepared storage for tools, consumables and materials used by "+profession+(profession==="fishing"?" and fishing catches; storage only, does not replace a Tackle Box":"")+". Equip in an additional bag slot.":"Equip only in the primary backpack slot.")+"</p>"}},flags:{[ID]:{[BAG]:{tier:r,profession,...(!profession?{kind:"backpack"}:{}),...(profession==="fishing"?{storageOnly:true}:{})}}}};}
export function universalBagData(rank=0){
 const n=Math.max(0,Math.min(BAG_TIERS.length-1,Math.floor(Number(rank)||0))),data=bagData(n);
 data.name=BAG_NAMES[n]+" Universal Bag";data.flags[ID][BAG].kind="universal";
 data.system.description.value=universalStorageDescription(data);return data;
}
export function utilityBackpackData(rank=0,{basic=false}={}){
 const n=basic?0:Math.max(0,Math.min(BAG_TIERS.length-1,Math.floor(Number(rank)||0))),data=bagData(n);
 data.name=(basic?"Basic":BAG_NAMES[n])+" Utility Backpack";
 data.flags[ID][BAG]={...data.flags[ID][BAG],utilityBackpack:true,basicUtility:basic};
 data.system.description.value="<p>"+backpackCapacity(data)+" inventory slots. Grants one additional universal bag slot while equipped as your primary backpack. Accepts any otherwise compatible storage bag in the extra slot. Cannot be equipped as an additional bag.</p>";
 return data;
}
// Plain bait has one fishing function regardless of whether it was crafted as a
// material or imported as the native fishing module's consumable.
function basicFishingBait(i){
 if(!i||!["loot","consumable"].includes(i.type)||String(i.name??"").trim().toLowerCase()!=="fishing bait")return false;
 const material=flag(i,"material"),m=flag(i,"materialDefinition")??{};
 if(material&&material!=="bait"&&m.baseId!=="bait")return false;
 if(flag(i,"artificialFly")||flag(i,"tinkerBait")||flag(i,"caughtBeastBait")||flag(i,"fishingCatch")||flag(i,"craftedRecipe")&&flag(i,"craftedRecipe")!=="fishing-bait")return false;
 return !isPotion(i)&&!isStorageBag(i)&&!flag(i,"meal");
}
export const BAIT_STACK_LIMIT=100;
export function stackSize(i){
 if(flag(i,"systemCache"))return 1;
 const expeditionLimit=expeditionStackLimit(i);if(expeditionLimit)return expeditionLimit;
 if(basicFishingBait(i))return BAIT_STACK_LIMIT;
 if(isPotion(i)||isStorageBag(i)||["weapon","equipment","container","backpack","tool"].includes(i.type)||flag(i,"consumable"))return 1;
 const tags=flag(i,"materialDefinition")?.tags??[],n=String(i.name??"").toLowerCase();
 if(tags.includes("bait")||flag(i,"material")==="bait"||flag(i,"materialDefinition")?.baseId==="bait"||flag(i,"artificialFly")||flag(i,"tinkerBait")||/\bbait\b/.test(n))return BAIT_STACK_LIMIT;
 if(/ammunition|arrow|bolt/.test(n)||i.system?.type?.value==="ammo")return 50;
 if(tags.some(t=>["food","fish","edible"].includes(t))||/ration/.test(n)||flag(i,"meal"))return 20;
 if(i.type==="consumable")return 10;return i.type==="loot"?50:1;
}
// Storage and transfer metadata are not part of an item's identity.
const stackStable=v=>Array.isArray(v)?v.map(stackStable):v instanceof Set?[...v].sort().map(stackStable):v&&typeof v==="object"?Object.fromEntries(Object.keys(v).sort().filter(k=>v[k]!==undefined).map(k=>[k,stackStable(v[k])])):v;
// Ignore document provenance, not gameplay data. Pack-generated, crafted and purchased
// copies of the same material may carry different import and catalog bookkeeping.
function stackFlags(raw){
 const flags=Object.fromEntries(Object.entries(raw??{}).map(([scope,value])=>[scope,value&&typeof value==="object"?{...value}:value]));
 const f=flags[ID]??={};
 for(const k of [LOC,POSITION,CATCH,BANK_BAG,"guildBankTransfer","craftWriteId","professionPackKey"])delete f[k];
 for(const [scope,keys] of [["core",["sourceId"]],["dnd5e",["sourceId","itemOrigin","cachedFor"]]]){
  if(!flags[scope]||typeof flags[scope]!=="object")continue;
  for(const k of keys)delete flags[scope][k];
 }
 for(const scope of Object.keys(flags))if(scope!==ID&&flags[scope]&&typeof flags[scope]==="object"&&!Object.keys(flags[scope]).length)delete flags[scope];
 return flags;
}
function stackPrice(price){
 const n=Number(typeof price==="number"?price:price?.value??0);
 if(!Number.isFinite(n)||!n)return null;
 const denomination=price?.denomination??"gp",rates={cp:1,sp:10,ep:50,gp:100,pp:1000};
 return Object.hasOwn(rates,denomination)?{copper:n*rates[denomination]}:{value:n,denomination};
}
export function inventoryStackKey(item){
 if(!item||stackSize(item)<=1||item.system?.equipped||item.system?.attuned||item.system?.container||item.effects?.length)return null;
 const data=item.toObject?.()??item,s={...data.system},flags=stackFlags(data.flags),f=flags[ID];
 delete s.quantity;
 // Match generated meals by their recipe, effects and consumption behavior,
 // excluding acquisition bookkeeping.
 if(f.craftedRecipe&&!f.material&&data.type==="consumable"&&(f.meal||s.type?.value==="food")){
  const cooked=cookedStackKey(data,{[f.craftedRecipe]:{profession:"cooking"}});
  if(cooked)return "cooked:"+cooked;
 }
 if(basicFishingBait(item)){
  const m=f.materialDefinition??{},rawTier=tier(item)||m.rarity||"common";
  // Use the actual fishing behavior, not the item document type, provenance,
  // displayed description, or vendor/source price. Special bait stays separate.
  return JSON.stringify(stackStable({kind:"basic-fishing-bait",rarity:rawTier,identified:s.identified!==false,
   masterwork:!!m.masterwork,origin:m.origin??null,potency:m.potencyTier??null,
   level:Number(m.level??0)||0,uses:Number(s.uses?.max??0)>1?s.uses:null}));
 }
 if(f.material){
  const definition=f.materialDefinition??{};delete f.materialDefinition;
  // An explicit baseId equal to the material ID is the same as an omitted baseId.
  return JSON.stringify(stackStable({type:data.type,name:data.name,rarity:tier(item),material:f.material,origin:definition.origin??null,baseId:definition.baseId??f.material,potency:definition.potencyTier??null,masterwork:!!definition.masterwork,preparedFish:preparedFishMeat(item),identified:s.identified!==false,flags,price:stackPrice(s.price)}));
 }
 return JSON.stringify(stackStable({type:data.type,name:data.name,rarity:tier(item),system:s,flags}));
}
export function sameInventoryStack(a,b){const key=inventoryStackKey(a);return !!key&&key===inventoryStackKey(b);}
export function fishingInventory(a){const v=inventoryView(a);return Array.from(a.items??[]).filter(i=>!isInventoryItem(i)||isPreparedLocation(v,v.where.get(id(i)))||v.where.get(id(i))==="equipped"||v.extras.includes(i)&&!!fishingTackle(i));}
export function requireResourceInventory(a){if(hasOverflow(a))throw Error("Empty your Overflow Pouch before gathering or fishing.");}
export function slotCost(i){return Math.ceil(Math.max(0,Number(i.system?.quantity??1)||0)/stackSize(i));}
export function preparedFishMeat(i){
 const m=flag(i,"materialDefinition"),material=flag(i,"material"),tags=m?.tags??[];
 return !!material&&(m?.preparedFish===true||tags.includes("meat")&&[material,m?.baseId].some(k=>String(k??"").startsWith("io-fish-")));
}
export function fishingCatch(i){
 if(preparedFishMeat(i))return false;
 const m=flag(i,"materialDefinition"),tags=m?.tags??[];
 return flag(i,CATCH)==="fishing"||!!flag(i,"fishingCatch")||tags.includes("fish")||["fish","cavefish","icefish","feyfish","planarfish","inferfish"].includes(flag(i,"material"));
}
export function harvestedReward(i){
 if(preparedFishMeat(i)||fishingCatch(i)||flag(i,"craftedRecipe")||flag(i,"meal"))return false;
 if(flag(i,CATCH)==="harvesting")return true;
 // Recognize unmarked materials from older creature and botanical nodes.
 const m=flag(i,"materialDefinition"),tags=m?.tags??[];
 return !!flag(i,"material")&&!!(m?.origin||m?.plantType||m?.resourceMaterial&&tags.includes("botanical"));
}
export function markHarvestReward(item){item.flags??={};item.flags[ID]??={};item.flags[ID][CATCH]="harvesting";return item;}
export function compatible(bag,item,api=globalThis.game?.modules?.get(ID)?.api){
 if(isStorageBag(item)||isPotion(item))return false;
 const p=flag(bag,BAG)?.profession??(fishingTackle(bag)?"fishing":null);if(!p)return true;
 const material=flag(item,"material"),m=flag(item,"materialDefinition"),tags=m?.tags??[];
 if(p==="fishing"&&preparedFishMeat(item))return false;
 if(professionItemUses(item,api).has(p))return true;
 if(p==="harvesting")return harvestedReward(item);
 if(p==="fishing"&&(fishingCatch(item)||fishingBait(item,"")||fishingSpecialRod(item)))return true;
 // Unrelated finished goods remain in ordinary storage. Materials follow their existing routing.
 if(!material)return false;
 if(p==="fishing")return material==="bait"||m?.baseId==="bait"||tags.includes("bait");
 if(p==="mining"&&tags.some(t=>["ore","gem","stone","mineral","uncut-jewel","forge-metal"].includes(t)))return true;
 if(p==="archaeology"&&tags.includes("relic"))return true;
 if(material){try{if(api?.materialUses?.(material,m)?.some(x=>x.profession===p))return true;}catch{}}
 return false;
}
export function acquisitionTargets(v,item,api=globalThis.game?.modules?.get(ID)?.api){
 if(isPotion(item))return [POTION_BELT_KEY,PACKED_KEY];
 // Preparation creates cooking components in the main backpack, regardless of
 // where the whole fish was stored. The fish tag remains usable by recipes.
 if(preparedFishMeat(item))return ["prepared"];
 const matches=v.extras.filter(b=>isProfessionBag(b)&&compatible(b,item,api));
 if(fishingCatch(item)||flag(item,"material")===GIZZARD_BAIT_ID)return [...matches.filter(b=>flag(b,BAG)?.profession==="fishing"||fishingTackle(b)).map(id),"prepared"];
 if(harvestedReward(item))return [...matches.filter(b=>flag(b,BAG)?.profession==="harvesting").map(id),"prepared"];
 return [...matches.map(id),...(externalGearKey(item)?[externalGearKey(item)]:[]),"prepared",...v.extras.filter(b=>!isProfessionBag(b)&&compatible(b,item,api)).map(id)];
}
export function markFishingCatch(item){item.flags??={};item.flags[ID]??={};item.flags[ID][CATCH]="fishing";return item;}
// Stable equipment positions: legacy bags without a slot are assigned the
// first vacant position. Bags outside Strength capacity retain their identity.
export function equippedBagSlots(bags,capacity){
 const slots=Array(capacity).fill(null),unassigned=[],inactive=[];
 // If older characters equipped multiple tackle boxes, activate only the
 // earliest equipped slot. Keep extra documents and contents recoverable.
 const boxes=bags.filter(fishingTackle).sort((a,b)=>(flag(a,SLOT)??99)-(flag(b,SLOT)??99)||String(id(a)).localeCompare(String(id(b))));
 const chosen=boxes[0];
 for(const bag of bags){
  if(fishingTackle(bag)&&bag!==chosen){inactive.push(bag);continue;}
  const n=flag(bag,SLOT);if(Number.isInteger(n)&&n>=0&&n<capacity&&bagSlotAccepts(bag,n)&&!slots[n])slots[n]=bag;else unassigned.push(bag);
 }
 // Preserve valid existing positions; move a legacy general bag out of slot 0
 // into a vacant Strength slot. If none exists, retain bag and contents in overflow.
 for(const bag of unassigned.sort((a,b)=>Number(isProfessionBag(b))-Number(isProfessionBag(a)))){
  const n=slots.findIndex((current,index)=>!current&&bagSlotAccepts(bag,index));
  if(n<0)inactive.push(bag);else slots[n]=bag;
 }
 return {slots,inactive};
}
export function inventoryView(a,options={}){
 const items=Array.from(a?.items??[]).filter(isInventoryItem),bags=items.filter(isStorageBag),base=bags.find(isBaseBackpack),equipped=bags.filter(i=>i!==base&&flag(i,EQUIP)).sort((a,b)=>String(id(a)).localeCompare(String(id(b))));
 const cap=Math.max(1,Number(options.prepared??backpackCapacity(base))||BASE_BACKPACK_CAPACITY);
 const {slots,inactive}=equippedBagSlots(equipped,bagSlots(a)),extras=slots.filter(Boolean),active=[...(base?[base]:[]),...extras];
 const belt=equippedPotionBelt(items);
 const zones=new Map([["prepared",{name:base?.name??"Base Backpack",capacity:cap,used:0,items:[],prepared:true}],...extras.map(i=>[id(i),{name:i.name,bag:i,capacity:bagCapacity(i),used:0,items:[],prepared:true}]),...(belt?[[POTION_BELT_KEY,{name:belt.name,capacity:potionBeltCapacity(belt),used:0,items:[],prepared:true,potionBelt:true}]]:[]),...EXTERNAL_GEAR.map(([key,name])=>[key,{name,capacity:1,used:0,items:[],prepared:true,external:key}]),[PACKED_KEY,{name:"Packed Bag",capacity:packedBagCapacity(a),used:0,items:[],prepared:false}]]),where=new Map(),overflow=[];
 const place=(i,key)=>{const z=zones.get(key),n=slotCost(i);if(!zoneAccepts(z,i,options.api)||z.used+n>z.capacity)return false;z.items.push(i);z.used+=n;where.set(id(i),key);return true;};
 const spill=i=>{overflow.push(i);where.set(id(i),"overflow");};
 const pending=[];
 // Honor existing placements first. Overflow is sticky, not a hidden reserve
 // that automatically moves into the next free slot.
 for(const i of items){if(i===base||equipped.includes(i)){where.set(id(i),"bag");continue;}if(i.system?.equipped&&!isStorageBag(i)&&!isPotion(i)){where.set(id(i),"equipped");continue;}const raw=flag(i,LOC),loc=base&&raw===id(base)?PACKED_KEY:raw;if(loc){const z=zones.get(loc);if(loc!=="overflow"&&(isPotion(i)&&loc!==PACKED_KEY&&loc!==POTION_BELT_KEY||isPotion(i)&&loc===POTION_BELT_KEY&&!z||z&&!zoneAccepts(z,i,options.api))){pending.push(i);continue;}if(!place(i,loc)){if(isPotion(i)&&loc===POTION_BELT_KEY)pending.push(i);else spill(i);}}else pending.push(i);}
 // Auto-route only to prepared storage: matching profession bags, the base backpack, then general bags.
 for(const i of pending){const keys=acquisitionTargets({extras},i,options.api);if(!keys.some(k=>place(i,k)))spill(i);}
 return {zones,where,overflow,base,belt,extras,slots,bags:active,inactive,maxBags:bagSlots(a)};
}
// Slot positions are independent of bag equipment slots and stack identity.
export function storageSlotLayout(zone){
 const cells=Array.from({length:zone?.capacity??0},()=>null),positions=new Map(),pending=[];
 const ordered=[...(zone?.items??[])].sort((a,b)=>String(a.name??"").localeCompare(String(b.name??""))||String(id(a)).localeCompare(String(id(b))));
 const assign=(item,index)=>{
  const size=slotCost(item);if(!Number.isInteger(index)||index<0||!size||index+size>cells.length||cells.slice(index,index+size).some(Boolean))return false;
  positions.set(id(item),index);
  for(let n=0;n<size;n++)cells[index+n]={item,primary:n===0};
  return true;
 };
 for(const item of ordered){const index=flag(item,POSITION);if(!assign(item,index))pending.push(item);}
 for(const item of pending){
  let placed=false;
  for(let index=0;index<cells.length;index++){if(assign(item,index)){placed=true;break;}}
  // Oversized legacy stacks may be fragmented until stack normalization splits them.
  if(!placed){let left=slotCost(item);for(let index=0;index<cells.length&&left>0;index++){if(cells[index])continue;const primary=!positions.has(id(item));if(primary)positions.set(id(item),index);cells[index]={item,primary};left--;}}
 }
 return {cells,positions};
}
export function storageSlotMovePlan(zone,itemId,index){
 const {cells,positions}=storageSlotLayout(zone),item=zone?.items.find(i=>id(i)===itemId);
 if(!item||!Number.isInteger(index)||index<0||index+slotCost(item)>cells.length)throw Error("Choose an empty inventory slot.");
 if(positions.get(itemId)===index)return [];
 if(cells.slice(index,index+slotCost(item)).some(c=>c&&id(c.item)!==itemId))throw Error("Choose an empty inventory slot.");
 positions.set(itemId,index);
 return [...positions].flatMap(([key,n])=>flag(zone.items.find(i=>id(i)===key),POSITION)===n?[]:[{_id:key,["flags."+ID+"."+POSITION]:n}]);
}
// Explicit slot drops preserve the receiving stack ID and leave excess in the source.
export function storageSlotDropPlan(view,item,destination,index,targetId=null){
 const itemId=id(item),from=view.where.get(itemId),source=view.zones.get(from),zone=view.zones.get(destination);
 const sameBag=source===zone,layout=storageSlotLayout(zone),src=sameBag?layout:storageSlotLayout(source);
 if(!zone||["bag","equipped"].includes(from)||!Number.isInteger(index)||index<0||index>=layout.cells.length)throw Error("Choose a valid inventory slot.");
 const other=layout.cells[index]?.item;
 if(targetId!==null&&id(other)!==targetId)throw Error("That inventory slot changed. Try again.");
 if(id(other)===itemId)return {patches:[],deletes:[],mergedInto:null};
 if(!zoneAccepts(zone,item))throw Error("This storage cannot hold that item.");
 const patches=new Map(),deletes=[];
 const patch=(key,values)=>patches.set(key,{_id:key,...patches.get(key),...values});
 const position=(key,n)=>patch(key,{["flags."+ID+"."+POSITION]:n});
 for(const [z,l] of sameBag?[[zone,layout]]:[[source,src],[zone,layout]])for(const [key,n] of l.positions){
  if(flag(z.items.find(i=>id(i)===key),POSITION)!==n)position(key,n);
 }
 const q=Number(item.system.quantity??1);
 if(other&&sameInventoryStack(item,other)){
  const n=Math.min(q,Math.max(0,stackSize(other)-Number(other.system.quantity??1)));
  if(!n)return {patches:[],deletes:[],mergedInto:null};
  patch(id(other),{"system.quantity":Number(other.system.quantity??1)+n});
  if(n===q){deletes.push(itemId);patches.delete(itemId);}else patch(itemId,{"system.quantity":q-n});
  return {patches:[...patches.values()],deletes,mergedInto:n===q?id(other):null};
 }
 if(slotCost(item)!==1||other&&slotCost(other)!==1)throw Error("Organize oversized item stacks before moving them.");
 if(other){
  if(!source||!zoneAccepts(source,other))throw Error("The other item cannot be stored in the original bag.");
  const original=src.positions.get(itemId);
  if(!Number.isInteger(original))throw Error("The original inventory slot is unavailable.");
  position(id(other),original);
  if(!sameBag)patch(id(other),{["flags."+ID+"."+LOC]:from});
 }else if(!sameBag&&zone.used+slotCost(item)>zone.capacity)throw Error("Not enough free inventory slots.");
 position(itemId,index);
 if(!sameBag)patch(itemId,{["flags."+ID+"."+LOC]:destination});
 return {patches:[...patches.values()],deletes,mergedInto:null};
}
export function isPreparedLocation(v,loc){return v.zones.get(loc)?.prepared===true;}
export function overflowItem(i){const a=i?.actor??i?.parent;return !!(a?.type==="character"&&inventoryView(a).where.get(id(i))==="overflow");}
export function inventorySupplyAvailable(i){const a=i?.actor??i?.parent;if(!isInventoryItem(i)||a?.type!=="character")return true;const v=inventoryView(a),loc=v.where.get(id(i));return isPotion(i)?loc===POTION_BELT_KEY:loc!=="overflow"&&(loc!==PACKED_KEY||bagsOpen(a));}
export function acquisitionPlan(v,item,quantity,stacks=[],same=()=>false,{preparedOnly=false}={}){
 let remaining=quantity;const merges=[],creates=[];
 const keys=acquisitionTargets(v,item).filter(key=>{const z=v.zones.get(key);return z&&(!preparedOnly||z.prepared);});
 // Fill compatible existing stacks before allocating a new inventory slot.
 for(const key of keys){
  for(const row of stacks){if(remaining<=0)break;if(v.where.get(id(row))!==key||!same(row))continue;
   const n=Math.min(remaining,Math.max(0,stackSize(row)-Number(row.system?.quantity??0)));
   if(n){merges.push({row,quantity:n});remaining-=n;}
  }
  if(!remaining)break;
 }
 for(const key of keys){
  if(!remaining)break;
  const zone=v.zones.get(key),free=Math.max(0,zone.capacity-zone.used),n=Math.min(remaining,free*stackSize(item));
  if(n){creates.push({location:key,quantity:n});remaining-=n;}
 }
 if(remaining>0)creates.push({location:"overflow",quantity:remaining});
 return {merges,creates};
}
export function routeInventoryWrites(a,creates,updates,deletes=new Set()){
 // Route the post-transaction inventory with existing slots reserved before
 // newly acquired items. Assign actual location flags as part of the write.
 const rows=Array.from(a.items??[]).filter(i=>!deletes.has(id(i))).map(i=>updates.get(id(i))??i.toObject());
 const incoming=creates.map((row,n)=>({...row,id:undefined,_id:"incoming-"+n}));
 const view=inventoryView({items:[...rows,...incoming],system:a.system,flags:a.flags,getFlag:(m,k)=>a.getFlag(m,k)});
 const positions=new Map();for(const zone of view.zones.values())for(const [key,n] of storageSlotLayout(zone).positions)positions.set(key,n);
 const apply=(row,key)=>{
  const loc=view.where.get(key);if(!loc||["equipped","bag"].includes(loc))return false;
  const position=positions.get(key)??null;
  if(flag(row,LOC)===loc&&(flag(row,POSITION)??null)===position)return false;
  row.flags??={};row.flags[ID]??={};row.flags[ID][LOC]=loc;row.flags[ID][POSITION]=position;return true;
 };
 for(const row of rows)if(isInventoryItem(row)&&apply(row,id(row)))updates.set(id(row),row);
 for(let n=0;n<creates.length;n++)apply(creates[n],"incoming-"+n);
}
export function inventoryAvailable(item,view=null){
 if(!isInventoryItem(item)||!item?.actor||item.actor.type!=="character"||!flag(item.actor,INIT)&&!isPotion(item))return true;
 const v=view??inventoryView(item.actor),loc=v.where.get(id(item));return isPotion(item)?loc===POTION_BELT_KEY:isPreparedLocation(v,loc)||loc==="equipped";
}
// A fresh, lazy snapshot for one synchronous render/list-building pass only.
// Never retain this for an action, transaction or across document updates.
export function inventoryAvailabilityCheck(actor,build=inventoryView){
 let view=null;
 return item=>{
  if(!isInventoryItem(item)||!item?.actor||item.actor.type!=="character"||!flag(item.actor,INIT)&&!isPotion(item))return true;
  if(item.actor!==actor)return inventoryAvailable(item);
  return inventoryAvailable(item,view??=build(actor));
 };
}
export function requirePrepared(item){if(item&&!inventoryAvailable(item))throw Error(isPotion(item)?"Transfer this potion to an equipped potion belt before using it.":"Unpack this item into prepared inventory before using or equipping it.");}
// Each slot is a real item document. Keep the first document's ID so hotbar,
// equipment, fishing and container references remain valid after splitting.
export function stackQuantities(quantity,limit){
 const q=Number(quantity),max=Math.max(1,Math.floor(Number(limit)||1));
 if(!Number.isSafeInteger(q)||q<=0)return [];
 const full=Math.floor(q/max),rest=q%max;
 return [...Array(full).fill(max),...(rest?[rest]:[])];
}
function splitCopy(source,quantity,{newLocation}={}){
 const row=clone(source);for(const key of ["_id","id","_stats","sort","folder","ownership"])delete row[key];
 row.system??={};row.system.quantity=quantity;
 if("equipped" in row.system)row.system.equipped=false;
 if("attuned" in row.system)row.system.attuned=false;
 row.flags??={};row.flags[ID]??={};for(const key of [BASE,EQUIP,SLOT,POSITION,"gearSlot","craftWriteId"])delete row.flags[ID][key];
 if(newLocation!==undefined){if(newLocation===null)delete row.flags[ID][LOC];else row.flags[ID][LOC]=newLocation;}
 return row;
}
export function splitStackWrites(creates,updates,deletes=new Set()){
 // Split transactional writes before persistence, rather than allowing a
 // merge to create a temporarily oversized item during crafting or shopping.
 const extra=[];
 for(const row of updates.values()){
  if(deletes.has(row._id)||!isInventoryItem(row))continue;
  const parts=stackQuantities(row.system?.quantity,stackSize(row));if(parts.length<2)continue;
  row.system.quantity=parts[0];for(const n of parts.slice(1))extra.push(splitCopy(row,n,{newLocation:null}));
 }
 const result=[];
 for(const row of creates){
  if(!isInventoryItem(row)){result.push(row);continue;}
  const parts=stackQuantities(row.system?.quantity,stackSize(row));if(parts.length<2){result.push(row);continue;}
  row.system.quantity=parts[0];result.push(row,...parts.slice(1).map(n=>splitCopy(row,n)));
 }
 creates.splice(0,creates.length,...result,...extra);
}
// Normalizing an existing inventory never combines established stacks.
 // Only newly acquired documents may contribute quantity to existing stacks.
export function stackNormalizationPlan(a,{acquiredIds=[],tackleSources=new Map()}={}){
 const updates=[],creates=[],deletes=[];
 const v=inventoryView(a),quantities=new Map(),incoming=new Set(acquiredIds);
 const selected=a.getFlag?.(ID,"professions")?.fishingEquipment?.bait;
 const rows=Array.from(a.items??[]).sort((x,y)=>Number(incoming.has(id(x)))-Number(incoming.has(id(y)))||Number(id(y)===selected)-Number(id(x)===selected));
 const targets=[];
 for(const item of rows){
  const key=inventoryStackKey(item),loc=v.where.get(id(item)),count=Number(item.system?.quantity??1);
  if(!key||count<=0)continue;
  let remaining=count;
  if(incoming.has(id(item))&&id(item)!==selected){
   const allowed=loc===PACKED_KEY?[PACKED_KEY]:acquisitionTargets(v,item).filter(k=>v.zones.get(k)?.prepared);
   for(const destination of allowed){
    for(const target of targets){
     if(v.where.get(id(target))!==destination||!sameInventoryStack(item,target))continue;
     const current=quantities.get(id(target))??Number(target.system.quantity??1),n=Math.min(remaining,Math.max(0,stackSize(target)-current));
     if(!n)continue;quantities.set(id(target),current+n);remaining-=n;if(!remaining)break;
    }
    if(!remaining)break;
   }
  }
  if(!remaining){deletes.push(id(item));continue;}
  if(remaining!==count)quantities.set(id(item),remaining);
  if(v.zones.has(loc))targets.push(item);
 }
 for(const item of rows){
  if(deletes.includes(id(item)))continue;
  if(!isInventoryItem(item))continue;
  const quantity=quantities.get(id(item))??item.system?.quantity,parts=stackQuantities(quantity,stackSize(item)),img=storageItemArtwork(item),patch={_id:id(item)};
  if(quantity!==item.system?.quantity)patch["system.quantity"]=quantity;
  if(isStorageBag(item)){
   if(img!==item.img)patch.img=img;
   if(isFishingStorageBag(item)){
    const bag=fishingStorageBagData(item.toObject?.()??item),f=bag.flags[ID];
    if(bag.name!==item.name)patch.name=bag.name;
    if(bag.img!==item.img)patch.img=bag.img;
    if(JSON.stringify(f.inventoryBag)!==JSON.stringify(flag(item,BAG)))patch["flags."+ID+"."+BAG]=f.inventoryBag;
    if(flag(item,"fishingGear"))patch["flags."+ID+".fishingGear"]=null;
    if(bag.system.description.value!==item.system?.description?.value)patch["system.description.value"]=bag.system.description.value;
   }else if(fishingTackle(item)){
    const box=tackleBoxData(item.toObject?.()??item,tackleSources.get(id(item))),f=box.flags[ID];
    if(box.img!==item.img)patch.img=box.img;else delete patch.img;
    if(box.name!==item.name)patch.name=box.name;
    if(JSON.stringify(f.inventoryBag)!==JSON.stringify(flag(item,BAG)))patch["flags."+ID+"."+BAG]=f.inventoryBag;
    if(JSON.stringify(f.fishingGear)!==JSON.stringify(flag(item,"fishingGear")))patch["flags."+ID+".fishingGear"]=f.fishingGear;
    if(box.system.description?.value!==item.system?.description?.value)patch["system.description.value"]=box.system.description.value;
    if(item.system?.equipped)patch["system.equipped"]=false;
   }
   if(legacyUniversalBag(item)){
    const b=flag(item,BAG);patch["flags."+ID+"."+BAG]={...b,kind:"universal"};
    patch.name=/\bBackpack\b/i.test(item.name)?item.name.replace(/\bBackpack\b/i,"Universal Bag"):item.name;
   }else if(isPrimaryBackpack(item)&&flag(item,BAG)?.kind!=="backpack"){
    patch["flags."+ID+"."+BAG]={...flag(item,BAG),kind:"backpack"};
   }
   const activeSlot=v.slots.indexOf(item);
   if(activeSlot>=0&&flag(item,SLOT)!==activeSlot)patch["flags."+ID+"."+SLOT]=activeSlot;
   const description=item.system?.description?.value;
   if(isPrimaryBackpack(item)||legacyUniversalBag(item)||flag(item,BAG)?.kind==="universal"){
    const updated=isPrimaryBackpack(item)?primaryStorageDescription(item):universalStorageDescription(item);
    if(updated!==description)patch["system.description.value"]=updated;
   }else if(typeof description==="string"&&!fishingTackle(item)&&!isFishingStorageBag(item)){
    const updated=description.replace(/\b\d+ inventory slots\./,bagCapacity(item)+" inventory slots.");
    if(updated!==description)patch["system.description.value"]=updated;
   }
  }
  if(parts.length<2){if(Object.keys(patch).length>1)updates.push(patch);continue;}
  const source=item.toObject(),location=flag(item,LOC);if(isStorageBag(item)){source.img=img;if("system.description.value" in patch)source.system.description.value=patch["system.description.value"];}
  updates.push({...patch,"system.quantity":parts[0]});
  for(const n of parts.slice(1))creates.push(splitCopy(source,n,{newLocation:source.system?.equipped||flag(item,EQUIP)?"prepared":location}));
 }
 return {updates,creates,deletes};
}

export function hasOverflow(a,v=inventoryView(a)){return [...v.overflow,...v.inactive].some(i=>Number(i.system?.quantity??1)>0);}
export function overencumberedEffectData(){
 return {name:"Overencumbered",img:"icons/svg/item-bag.svg",type:"base",transfer:false,disabled:false,showIcon:1,description:"<p>Movement speed is halved while the Overflow Pouch contains items.</p>",system:{magical:false,changes:[{key:"system.attributes.movement.multiplier",type:"multiply",value:"0.5",phase:"initial",priority:50}]},flags:{[ID]:{[ENCUMBERED]:true}}};
}
const overflowSync=new Set(),overflowTimers=new Map();
function overflowAuthority(a){
 if(game.users?.activeGM)return game.users.activeGM.id===game.user.id;
 const owners=Array.from(game.users??[]).filter(u=>u.active&&(u.isGM||a.testUserPermission?.(u,"OWNER"))).sort((x,y)=>x.id.localeCompare(y.id));
 return owners.length?owners[0].id===game.user.id:!!a.isOwner;
}
export async function syncOverflowEffect(a){
 if(!a?.isOwner||a.type!=="character"||flag(a,"draft")||!flag(a,INIT)||overflowSync.has(a.uuid))return;
 overflowSync.add(a.uuid);
 try{
  const effects=Array.from(a.effects??[]).filter(e=>flag(e,ENCUMBERED)),needed=hasOverflow(a);
  if(!needed){if(effects.length)await a.deleteEmbeddedDocuments("ActiveEffect",effects.map(id));return;}
  const existing=effects[0];if(!existing){await a.createEmbeddedDocuments("ActiveEffect",[overencumberedEffectData()]);return;}
  if(existing.disabled)await existing.update({disabled:false});
  if(effects.length>1)await a.deleteEmbeddedDocuments("ActiveEffect",effects.slice(1).map(id));
 }finally{overflowSync.delete(a.uuid);}
}
export function queueOverflowEffect(a){
 if(!a?.uuid||!a.isOwner||a.type!=="character"||flag(a,"draft")||!flag(a,INIT)||!overflowAuthority(a))return;
 clearTimeout(overflowTimers.get(a.uuid));
 overflowTimers.set(a.uuid,setTimeout(async()=>{overflowTimers.delete(a.uuid);if(busy.has(a.uuid)||normalizing.has(a.uuid)||game.modules.get(ID)?.api?.inventoryProfessionBusy?.(a)||overflowSync.has(a.uuid)){queueOverflowEffect(a);return;}try{await syncOverflowEffect(a);}catch(e){console.error(ID,"Overflow movement effect",e);}},180));
}
function refreshOverflowEffects(){
 const actors=new Map();for(const a of [...(game.actors??[]),...(canvas?.tokens?.placeables??[]).map(t=>t.actor).filter(Boolean)])if(a?.uuid)actors.set(a.uuid,a);
 for(const a of actors.values()){queueOverflowEffect(a);if(a.type==="character"&&a.isOwner&&!flag(a,"draft")&&(!flag(a,BELT_ISSUED)||!flag(a,"professionSlotMigration")||Array.from(a.items??[]).some(i=>tackleNeedsSource(i)||isFishingStorageBag(i)&&(flag(i,"fishingGear")||!flag(i,BAG)?.storageOnly)||legacyUniversalBag(i)||isPrimaryBackpack(i)&&(flag(i,BAG)?.kind!=="backpack"||i.system?.description?.value!==primaryStorageDescription(i))||flag(i,BAG)?.kind==="universal"&&i.system?.description?.value!==universalStorageDescription(i)))&&overflowAuthority(a))initializeInventory(a).catch(e=>console.error(ID,"Starter potion belt",e));}
}
globalThis.Hooks?.once("ready",refreshOverflowEffects);
globalThis.Hooks?.on("canvasReady",refreshOverflowEffects);
globalThis.Hooks?.on("updateUser",refreshOverflowEffects);
globalThis.Hooks?.on("userConnected",refreshOverflowEffects);
for(const event of ["createItem","updateItem","deleteItem"])globalThis.Hooks?.on(event,i=>queueOverflowEffect(i.actor??i.parent));
globalThis.Hooks?.on("updateActor",(a,changes)=>{if(changes.system?.abilities?.str||Object.keys(changes).some(k=>k.startsWith("system.abilities.str"))||changes.flags?.[ID]?.[INIT])queueOverflowEffect(a);});
for(const event of ["createActiveEffect","updateActiveEffect","deleteActiveEffect"])globalThis.Hooks?.on(event,e=>{if(flag(e,ENCUMBERED)||e.parent?.type==="character")queueOverflowEffect(e.parent);});
const normalizing=new Map(),stackTimers=new Map(),pendingAcquisitions=new Map();
export const inventoryStackBusy=a=>normalizing.has(a.uuid);
export function normalizeInventoryStacks(a){
 if(!a?.isOwner||a.type!=="character")return Promise.resolve(false);
 const active=normalizing.get(a.uuid);if(active)return active;
 const operation=(async()=>{
  const acquiredIds=pendingAcquisitions.get(a.uuid)??new Set();
  pendingAcquisitions.delete(a.uuid);
  const tackleSources=new Map();
  // Fetch original compendium artwork only for items overwritten by v0.1.336.
  const affected=Array.from(a.items??[]).filter(tackleNeedsSource);
  const sources=new Map();
  for(const item of affected){
   const g=fishingTackle(item),key=g.family+":"+g.bonus;
   if(!sources.has(key))sources.set(key,await originalTackleSource(item));
   if(sources.get(key))tackleSources.set(id(item),sources.get(key));
  }
  const p=stackNormalizationPlan(a,{acquiredIds,tackleSources});
  const writes=new Map(p.updates.map(patch=>{const row=a.items.get(patch._id).toObject();if("system.quantity" in patch)row.system.quantity=patch["system.quantity"];if("img" in patch)row.img=patch.img;if("system.description.value" in patch){row.system.description??={};row.system.description.value=patch["system.description.value"];}if("name" in patch)row.name=patch.name;if("system.equipped" in patch)row.system.equipped=patch["system.equipped"];for(const key of [BAG,SLOT,"fishingGear"]){const path="flags."+ID+"."+key;if(path in patch){row.flags??={};row.flags[ID]??={};if(key==="fishingGear"&&patch[path]===null)delete row.flags[ID][key];else row.flags[ID][key]=patch[path];}}return [patch._id,row];}));
  routeInventoryWrites(a,p.creates,writes,new Set(p.deletes));
  if(!writes.size&&!p.creates.length&&!p.deletes.length)return false;
  if(game.modules.get(ID)?.api?.inventoryProfessionBusy?.(a))throw Error("Finish the current profession operation before organizing inventory stacks.");
  const actor=a.toObject();delete actor.items;
  // The existing dnd5e bulk update writes reductions and new documents together.
  // Use full item snapshots, matching the profession transaction contract.
  const items=[...writes.values()];
  await a.performBulkUpdate({actor,create:p.creates,item:items,delete:p.deletes},{updateOptions:{diff:false,recursive:false,tsStackNormalization:true}});
  if(Array.from(a.items??[]).some(i=>isInventoryItem(i)&&Number(i.system?.quantity)>stackSize(i)))throw Error("Some inventory stacks could not be split. Inspect the inventory before retrying.");
  return true;
 })();
 normalizing.set(a.uuid,operation);
 return operation.finally(()=>{normalizing.delete(a.uuid);queueOverflowEffect(a);});
}
function queueStackNormalization(item,options,userId){
 const a=item?.actor??item?.parent;if(!a?.isOwner||a.type!=="character"||flag(a,"draft")||!isInventoryItem(item)||options?.tsStackNormalization||userId!==game.user.id||normalizing.has(a.uuid))return;
 clearTimeout(stackTimers.get(a.uuid));
 stackTimers.set(a.uuid,setTimeout(()=>{stackTimers.delete(a.uuid);if(busy.has(a.uuid)||game.modules.get(ID)?.api?.inventoryProfessionBusy?.(a)){queueStackNormalization(item,{},game.user.id);return;}initializeInventory(a).catch(e=>{console.error(ID,"Inventory routing",e);ui.notifications.warn(e.message);});},350));
}
globalThis.Hooks?.on("createItem",(item,options,userId)=>{
 const a=item?.actor??item?.parent;
 // Profession/loot/bank operations already perform acquisition stacking in
 // their own transaction. Only external newly-created inventory items need it.
 if(a?.isOwner&&a.type==="character"&&!flag(a,"draft")&&isInventoryItem(item)&&!options?.tsStackNormalization&&!normalizing.has(a.uuid)&&!busy.has(a.uuid)&&!game.modules.get(ID)?.api?.inventoryProfessionBusy?.(a)&&userId===game.user.id){
  const ids=pendingAcquisitions.get(a.uuid)??new Set();ids.add(id(item));pendingAcquisitions.set(a.uuid,ids);
 }
 queueStackNormalization(item,options,userId);
});
globalThis.Hooks?.on("updateItem",(item,changes,options,userId)=>queueStackNormalization(item,options,userId));
function queueCapacityCheck(a,options,userId){
 if(!a?.isOwner||a.type!=="character"||!flag(a,INIT)||flag(a,"draft")||options?.tsStackNormalization||userId!==game.user.id)return;
 const item=Array.from(a.items??[]).find(isBaseBackpack)??Array.from(a.items??[]).find(isInventoryItem);
 if(item)queueStackNormalization(item,options,userId);
}
globalThis.Hooks?.on("updateActor",(a,changes,options,userId)=>{
 if(changes.system?.abilities?.str||Object.keys(changes).some(k=>k.startsWith("system.abilities.str")))queueCapacityCheck(a,options,userId);
});
globalThis.Hooks?.on("deleteItem",(i,options,userId)=>queueCapacityCheck(i.actor??i.parent,options,userId));
globalThis.Hooks?.on("preDeleteItem",(i)=>{if(isBaseBackpack(i)&&!game.user.isGM){ui.notifications.warn("Your base backpack cannot be removed.");return false;}});


const busy=new Set(),packingTimers=new Map(),packingTransitions=new Set();
const PACK="packingBag";
export function packingEffect(a){return Array.from(a?.effects??[]).find(e=>!e.disabled&&["unpacking","open","packing"].includes(flag(e,PACK)?.phase));}
export function packingState(a){const e=packingEffect(a);return e?flag(e,PACK):{phase:"closed"};}
export function inventoryJob(a){const s=packingState(a);return ["unpacking","packing"].includes(s.phase)?s:null;}
export function bagsOpen(a){return packingState(a).phase==="open";}
export function packedAccess(a){return bagsOpen(a)&&safe(a);}
export function requirePackedAccess(a){if(!packedAccess(a))throw Error("Unpack the packed bag in a safe crafting area before accessing packed items.");}
export function packedItemAccess(i,checkSafe=true){
 const a=i?.actor??i?.parent;if(!isInventoryItem(i)||a?.type!=="character"||!flag(a,INIT))return true;
 const v=inventoryView(a),loc=v.where.get(id(i));return isPreparedLocation(v,loc)||loc==="equipped"||loc===PACKED_KEY&&(checkSafe?packedAccess(a):bagsOpen(a));
}
export function packingMovementBlocked(a,changes){return !!packingEffect(a)&&["x","y","elevation"].some(k=>Object.hasOwn(changes??{},k));}
function duration(){return Math.max(0,Number(setting("inventoryUnpackSeconds",DEFAULT_PACKING_SECONDS))||0)*1000;}
function phaseData(phase){const start=Date.now();return {phase,start,end:start+duration(),userId:game.user.id};}
export function packingEffectData(phase=phaseData("unpacking")){
 return {name:"Packing bag",img:"icons/svg/item-bag.svg",type:"base",transfer:false,disabled:false,showIcon:1,description:"<p>Movement is disabled while your bags are unpacked. Pack your bags to resume movement.</p>",system:{magical:false,changes:[{key:"system.attributes.movement.multiplier",type:"multiply",value:"0",phase:"initial",priority:50}]},flags:{[ID]:{[PACK]:phase}}};
}
function authority(a){
 const initiator=game.users?.get?.(packingState(a).userId);if(initiator?.active&&(initiator.isGM||a.testUserPermission?.(initiator,"OWNER")))return initiator.id===game.user.id;
 if(game.users?.activeGM)return game.users.activeGM.id===game.user.id;
 const owners=Array.from(game.users??[]).filter(u=>u.active&&(u.isGM||a.testUserPermission?.(u,"OWNER"))).sort((x,y)=>x.id.localeCompare(y.id));
 return owners.length?owners[0].id===game.user.id:!!a.isOwner;
}
export async function finishPackingPhase(a,now=Date.now()){
 const e=packingEffect(a),s=e&&flag(e,PACK);
 if(!e||!["unpacking","packing"].includes(s.phase)||now<s.end||packingTransitions.has(a.uuid))return false;
 packingTransitions.add(a.uuid);
 try{if(s.phase==="packing")await e.delete();else await e.setFlag(ID,PACK,{phase:"open"});return true;}
 finally{packingTransitions.delete(a.uuid);}
}
function schedulePacking(a){
 if(!a?.uuid)return;clearTimeout(packingTimers.get(a.uuid));packingTimers.delete(a.uuid);
 const s=inventoryJob(a);if(!s||!authority(a)||!a.isOwner)return;
 const timer=setTimeout(async()=>{packingTimers.delete(a.uuid);try{await finishPackingPhase(a);}catch(e){console.error(ID,"Packing timer",e);ui.notifications.warn("Bag timer could not finish. Reopen inventory or ask the GM to remove the Packing bag effect.");}},Math.max(0,Math.min(2147483647,Number(s.end)-Date.now())));
 packingTimers.set(a.uuid,timer);
}
export async function startBagPhase(a){
 ensure(a);if(busy.has(a.uuid))throw Error("Another inventory operation is in progress.");
 const state=packingState(a);if(state.phase!=="closed"&&state.phase!=="open")return;
 if(state.phase==="closed"&&!safe(a))throw Error("Unpack the packed bag in a designated safe crafting area outside combat.");
 
 busy.add(a.uuid);
 try{
  if(state.phase==="closed"){const [e]=await a.createEmbeddedDocuments("ActiveEffect",[packingEffectData()]);if(!e)throw Error("Packing bag effect could not be created.");}
  else await packingEffect(a).setFlag(ID,PACK,phaseData("packing"));
  if(duration()===0)await finishPackingPhase(a);
  schedulePacking(a);
 }finally{busy.delete(a.uuid);}
}
function resumePacking(){const actors=new Map();for(const a of [...(game.actors??[]),...(canvas?.tokens?.placeables??[]).map(t=>t.actor).filter(Boolean)])if(a?.uuid)actors.set(a.uuid,a);if(game.user.isGM)for(const scene of game.scenes??[])for(const token of scene.tokens??[])if(!token.actorLink&&token.actor?.uuid&&packingEffect(token.actor))actors.set(token.actor.uuid,token.actor);for(const a of actors.values())schedulePacking(a);}
globalThis.Hooks?.once("ready",resumePacking);
globalThis.Hooks?.on("canvasReady",resumePacking);
globalThis.Hooks?.on("updateUser",resumePacking);
globalThis.Hooks?.on("userConnected",resumePacking);
for(const hook of ["createActiveEffect","updateActiveEffect","deleteActiveEffect"])globalThis.Hooks?.on(hook,e=>{if(flag(e,PACK))schedulePacking(e.parent);});
globalThis.Hooks?.on("preUpdateToken",(token,changes)=>{if(packingMovementBlocked(token.actor,changes)){ui.notifications.warn("Pack your bags before moving.");return false;}});
globalThis.Hooks?.on("preMoveToken",token=>{if(packingEffect(token?.actor??token?.document?.actor)){ui.notifications.warn("Pack your bags before moving.");return false;}});
export function preparedRoom(a,item,replacing=null){
 const p=inventoryView(a).zones.get("prepared"),used=p.used-(replacing&&p.items.some(i=>id(i)===id(replacing))?slotCost(replacing):0);
 return used+slotCost(item)<=p.capacity;
}
export function unequipPatch(a,item,replacing=null){
 if(isPotionBelt(item)&&id(equippedPotionBelt(a.items))===id(item)){
  const used=inventoryView(a).zones.get(POTION_BELT_KEY)?.used??0,capacity=potionBeltCapacity(replacing);
  if(used>capacity)throw Error("Remove potions from the belt before unequipping it or equipping a smaller belt.");
 }
 if(flag(a,INIT)&&!preparedRoom(a,item,replacing))throw Error("Make room in prepared inventory before unequipping this item.");
 return {_id:id(item),"system.equipped":false,["flags."+ID+".-="+"gearSlot"]:null,["flags."+ID+"."+LOC]:"prepared"};
}
export function packingControls(a){
 const state=packingState(a),phase=state.phase,job=inventoryJob(a);
 if(job){const left=Math.max(0,Math.ceil((job.end-Date.now())/1000)),pct=Math.max(0,Math.min(100,100*(Date.now()-job.start)/Math.max(1,job.end-job.start)));return '<div class="ts-inv-job"><span>'+(phase==="packing"?"Packing":"Unpacking")+' bag · '+left+'s</span><progress max="100" value="'+pct+'"></progress><small>Movement locked</small></div>';}
 return '<div class="ts-inv-pack-control"><span>'+(phase==="open"?"Bag unpacked · Movement locked":"Bag packed")+'</span><button type="button" data-do="packmode" '+(phase==="closed"&&!safe(a)?"disabled":"")+' title="'+(phase==="open"?"Pack bags to resume movement":"Unpack bags in a safe crafting area")+'"><i class="fas fa-'+(phase==="open"?"box":"box-open")+'"></i> '+(phase==="open"?"Pack Bag":"Unpack Bag")+'</button></div>';
}

function ensure(a){if(!a?.isOwner||a.type!=="character")throw Error("Owned character required.");}
async function issueStarterBelt(a){
 if(flag(a,BELT_ISSUED))return;
 if(!Array.from(a.items??[]).some(isPotionBelt)){
  const equipped=!Array.from(a.items??[]).some(waistEquipment),[belt]=await a.createEmbeddedDocuments("Item",[potionBeltData(0,equipped)]);
  if(!belt)throw Error("Starter potion belt could not be issued.");
 }
 await a.setFlag(ID,BELT_ISSUED,true);
}
// One-time migration of legacy equipped tackle. Never delete or replace a bag
// document; contents remain associated with their original storage ID.
async function migrateProfessionSlot(a){
 if(flag(a,"professionSlotMigration"))return;
 const v=inventoryView(a),stored=flag(a,"professions")?.fishingEquipment??{},selected=a.items.get(stored.tackle??stored.gear??"");
 if(!v.slots[0]&&selected&&fishingTackle(selected)&&!isEquippedStorageBag(selected)&&Number(selected.system?.quantity??1)===1&&isPreparedLocation(v,v.where.get(id(selected)))){
  await selected.update({["flags."+ID+"."+EQUIP]:true,["flags."+ID+"."+SLOT]:0},{tsStackNormalization:true});
 }
 await a.setFlag(ID,"professionSlotMigration",true);
}
export async function initializeInventory(a){
 ensure(a);if(game.modules.get(ID)?.api?.inventoryProfessionBusy?.(a))throw Error("Finish the current profession operation before organizing inventory.");if(flag(a,INIT)&&flag(a,BELT_ISSUED)&&Array.from(a.items).some(isBaseBackpack)){await migrateProfessionSlot(a);await normalizeInventoryStacks(a);queueOverflowEffect(a);return;}if(busy.has(a.uuid))return;busy.add(a.uuid);
 try{
  let bag=Array.from(a.items).find(isBaseBackpack);if(!bag){bag=Array.from(a.items).find(i=>isStorageBag(i)&&!isProfessionBag(i)&&flag(i,EQUIP)&&tier(i)==="common"&&i.name==="Common Backpack");if(bag)await bag.update({["flags."+ID+"."+BASE]:true,["flags."+ID+"."+EQUIP]:true});else{const data=bagData();data.name="Base Backpack";data.flags[ID][BASE]=true;data.flags[ID][EQUIP]=true;data.flags[ID][STARTER_BACKPACK]=true;data.system.description.value=primaryStorageDescription(data);[bag]=await a.createEmbeddedDocuments("Item",[data]);if(!bag)throw Error("Starter bag could not be created.");}}
  await issueStarterBelt(a);if(!flag(a,INIT))await a.setFlag(ID,INIT,true);await migrateProfessionSlot(a);await normalizeInventoryStacks(a);
 }finally{busy.delete(a.uuid);}
}
function combatHere(){return !!game.combat?.started&&(!game.combat.scene||game.combat.scene.id===canvas?.scene?.id);}
function safe(a){const ctx=game.modules.get(ID)?.api?.inventorySafe?.(a);return !!ctx?.safe&&!ctx?.combat;}
export function obeliskInRange(token,tile,user){
 return !!(token&&tile&&flag(tile,OBELISK_FLAG)&&!tile.hidden&&!token.hidden&&token.parent?.id===tile.parent?.id&&token.actor?.testUserPermission?.(user,"OWNER"));
}
export function nearbyObelisk(a,tile=null){
 if(!globalThis.canvas?.ready||!canvas.scene||!a?.isOwner||combatHere())return null;
 for(const t of canvas.scene.tiles??[]){if(tile&&tile.id!==t.id)continue;
  for(const token of canvas.scene.tokens??[])if(token.actor?.uuid===a.uuid&&obeliskInRange(token,t,game.user))return {tile:t,token};
 }return null;
}
export function atGuildBank(a){return !!nearbyObelisk(a);}
// Obelisk transfers do not require unpacking; normal field access is unchanged.
export function packedTransferAccess(a){return !inventoryJob(a)&&(packedAccess(a)||atGuildBank(a));}
export function requirePackedTransferAccess(a){if(!packedTransferAccess(a))throw Error("Enter a scene with an Obelisk or unpack the packed bag in a safe crafting area first.");}
export const INVENTORY_DRAG_MIME="application/x-the-system-inventory",BANK_DRAG_MIME="application/x-the-system-bank";
export function readStorageDrag(event,mime){
 try{const raw=event.dataTransfer?.getData(mime);if(raw)return JSON.parse(raw);
 const data=JSON.parse(event.dataTransfer?.getData("text/plain")||"null");
 return mime===BANK_DRAG_MIME&&data?.type==="TheSystemBankItem"?data:null;}catch{return null;}
}
export function inventoryDropDestination(w,v,target){
 if(target.closest("[data-potion-belt-drop]"))return v.zones.has(POTION_BELT_KEY)?POTION_BELT_KEY:null;
 if(target.closest("[data-bag-equip-slot]"))return null;
 const bag=target.closest('[data-do^="storagebag:"]');if(bag){const key=bag.dataset.do.slice("storagebag:".length);return v.zones.has(key)?key:null;}
 const section=target.closest("[data-inventory-zone]");
 if(section){const key=section.dataset.inventoryZone;return v.zones.has(key)?key:null;}
 return target.closest(".ccs-bag-grid")&&v.zones.has(chooseStorage(w,v).key)?chooseStorage(w,v).key:null;
}
export function bankDepositAllowed(a,item,v=inventoryView(a),near=atGuildBank(a)){
 if(!item||!isInventoryItem(item)||item.system?.attuned||inventoryJob(a))return false;
 const loc=v.where.get(id(item));
 if(!isPreparedLocation(v,loc)&&!(loc===PACKED_KEY&&near))return false;
 if(Object.values(a.getFlag(ID,"professions")?.fishingEquipment??{}).includes(id(item)))return false;
 return !item.system?.container&&!Array.from(a.items).some(x=>x.system?.container===id(item));
}
function checkObeliskRequest(a,user,sceneId,tileId,tokenId){
 const scene=game.scenes.get(sceneId),tile=scene?.tiles.get(tileId),token=scene?.tokens.get(tokenId);
 if(token?.actor?.uuid!==a.uuid||!obeliskInRange(token,tile,user)||Array.from(game.combats??[]).some(c=>c.started&&(!c.scene||c.scene.id===sceneId)))throw Error("Enter a scene with an Obelisk outside combat to withdraw from the guild bank.");
 return true;
}
function checkTarget(a,item,destination){const v=inventoryView(a),z=v.zones.get(destination),from=v.where.get(id(item));if(destination==="overflow"||!z||from==="bag"||from==="equipped")throw Error("Unequip this item first.");if(from===destination)return false;if(!zoneAccepts(z,item))throw Error(isPotion(item)?"Potions can only be stored on an equipped potion belt or in the packed bag.":"This storage cannot hold that item.");if(z.used+slotCost(item)>z.capacity)throw Error("Not enough free inventory slots.");return true;}
export async function moveInventorySelection(a,itemIds,destination){
 ensure(a);if(normalizing.has(a.uuid))await normalizing.get(a.uuid);
 if(busy.has(a.uuid)||inventoryJob(a)||game.modules.get(ID)?.api?.inventoryProfessionBusy?.(a))throw Error("Another inventory operation is in progress.");
 const v=inventoryView(a),zone=v.zones.get(destination),ids=[...new Set(itemIds)],items=ids.map(k=>a.items.get(k));
 if(!zone||!ids.length||items.some(i=>!i||!isInventoryItem(i)))throw Error("Selection changed.");
 let used=zone.used;const patches=[];
 for(const item of items){const from=v.where.get(id(item));if(from===destination)continue;
  if(["bag","equipped"].includes(from)||!zoneAccepts(zone,item))throw Error("One or more selected items cannot be moved to that storage.");
  if(from===PACKED_KEY||destination===PACKED_KEY)requirePackedTransferAccess(a);
  used+=slotCost(item);if(used>zone.capacity)throw Error("Not enough free slots for all selected items.");
  patches.push({_id:id(item),["flags."+ID+"."+LOC]:destination,["flags."+ID+"."+POSITION]:null});
 }
 if(patches.length){busy.add(a.uuid);try{await a.updateEmbeddedDocuments("Item",patches);}finally{busy.delete(a.uuid);queueOverflowEffect(a);}}
}
export async function moveInventory(a,itemId,destination,refresh=()=>{},slot=null,targetId=null){
 ensure(a);if(normalizing.has(a.uuid))await normalizing.get(a.uuid);if(busy.has(a.uuid)||game.modules.get(ID)?.api?.inventoryProfessionBusy?.(a))throw Error("Another inventory operation is in progress.");const item=a.items.get(itemId);if(!item||!isInventoryItem(item))throw Error("Item unavailable.");
 const view=inventoryView(a),from=view.where.get(itemId);
 // An occupied cell carries its stable document ID even if a filtered or
 // re-rendered inventory omits the visual slot number.
 if(targetId!==null){
  const actual=storageSlotLayout(view.zones.get(destination)).positions.get(targetId);
  if(!Number.isInteger(actual))throw Error("That inventory stack changed. Try again.");
  slot=actual;
 }
 if(slot!==null){
  if(from===PACKED_KEY||destination===PACKED_KEY)requirePackedTransferAccess(a);
  if(inventoryJob(a))throw Error("Wait until the bag timer finishes.");
  const plan=storageSlotDropPlan(view,item,destination,slot,targetId);
  if(!plan.patches.length&&!plan.deletes.length)return;
  busy.add(a.uuid);
  try{
   if(!plan.deletes.length)await a.updateEmbeddedDocuments("Item",plan.patches,{tsStackNormalization:true});
   else{
    const actor=a.toObject();delete actor.items;
    if(plan.mergedInto&&actor.flags?.[ID]?.professions?.fishingEquipment?.bait===itemId)actor.flags[ID].professions.fishingEquipment.bait=plan.mergedInto;
    const updates=plan.patches.map(p=>{const row=a.items.get(p._id).toObject();for(const [key,value] of Object.entries(p))if(key!=="_id")foundry.utils.setProperty(row,key,value);return row;});
    await a.performBulkUpdate({actor,create:[],item:updates,delete:plan.deletes},{updateOptions:{diff:false,recursive:false,tsStackNormalization:true}});
   }
  }finally{busy.delete(a.uuid);queueOverflowEffect(a);refresh();}
  return;
 }
 if(from===destination)return;
 if(!checkTarget(a,item,destination))return;if(from===PACKED_KEY||destination===PACKED_KEY)requirePackedTransferAccess(a);busy.add(a.uuid);
 try{
  // Moving to a bag or its header is organization, not acquisition.
  await a.updateEmbeddedDocuments("Item",[{_id:itemId,["flags."+ID+"."+LOC]:destination,["flags."+ID+"."+POSITION]:null}],{tsStackNormalization:true});
 }finally{busy.delete(a.uuid);queueOverflowEffect(a);refresh();}
}
// A deliberate split must reserve a real empty slot in the original bag.
export function inventorySplitPlan(view,item,quantity){
 const itemId=id(item),location=view.where.get(itemId),zone=view.zones.get(location),total=Number(item.system?.quantity??1),n=Number(quantity);
 if(!zone||!inventoryStackKey(item)||!Number.isSafeInteger(n)||n<1||n>=total||n>stackSize(item)||total-n>stackSize(item))throw Error("Choose a valid quantity to split.");
 const layout=storageSlotLayout(zone),slot=layout.cells.findIndex(cell=>!cell);
 if(slot<0)throw Error("Not enough free inventory slots to split this stack.");
 return {location,slot,remaining:total-n,quantity:n};
}
export async function splitInventoryStack(a,itemId,quantity,refresh=()=>{}){
 ensure(a);
 if(normalizing.has(a.uuid))await normalizing.get(a.uuid);
 if(busy.has(a.uuid)||game.modules.get(ID)?.api?.inventoryProfessionBusy?.(a)||inventoryJob(a))throw Error("Another inventory operation is in progress.");
 const item=a.items.get(itemId);if(!item)throw Error("Item unavailable.");
 const plan=inventorySplitPlan(inventoryView(a),item,quantity);
 if(plan.location===PACKED_KEY)requirePackedTransferAccess(a);
 busy.add(a.uuid);
 try{
  const row=item.toObject(),copy=splitCopy(row,plan.quantity,{newLocation:plan.location});
  copy.flags[ID][POSITION]=plan.slot;row.system.quantity=plan.remaining;
  const actor=a.toObject();delete actor.items;
  await a.performBulkUpdate({actor,create:[copy],item:[row],delete:[]},{updateOptions:{diff:false,recursive:false,tsStackNormalization:true}});
 }finally{busy.delete(a.uuid);queueOverflowEffect(a);refresh();}
}
// Keep the stable prepared zone; return the old backpack to the vacated slot.
export function backpackSwapPlan(a,itemId){
 const v=inventoryView(a),old=v.base,item=Array.from(a.items??[]).find(i=>id(i)===itemId);
 if(!old)throw Error("Initialize your backpack first.");
 if(!isBackpackReplacement(item))throw Error("Choose an unequipped general-purpose backpack, not a profession bag.");
 if(Number(item.system?.quantity??1)!==1)throw Error("Separate stacked backpacks before equipping.");
 const from=v.where.get(itemId),zone=v.zones.get(from);
 if(!zone||!["prepared",PACKED_KEY].includes(from))throw Error("Move this backpack into prepared or accessible packed storage first.");
 const capacity=backpackCapacity(item),prepared=v.zones.get("prepared");
 const used=prepared.used+(from==="prepared"?slotCost(old)-slotCost(item):0);
 if(used>capacity||zone.used-slotCost(item)+slotCost(old)>(from==="prepared"?capacity:zone.capacity))throw Error("The replacement backpack is too small. Free inventory slots before swapping.");
 const position=storageSlotLayout(zone).positions.get(itemId)??null;
 const oldFlags={[BASE]:false,[EQUIP]:false,[SLOT]:null,[STARTER_BACKPACK]:isStarterBackpack(old),[LOC]:from,[POSITION]:position};
 const newFlags={[BASE]:true,[EQUIP]:true,[SLOT]:null,[STARTER_BACKPACK]:isStarterBackpack(item),[LOC]:null,[POSITION]:null};
 const changes=new Map([[id(old),oldFlags],[itemId,newFlags]]);
 for(const row of a.items??[])if(!changes.has(id(row))&&flag(row,LOC)===id(old))changes.set(id(row),{[LOC]:PACKED_KEY});
 const projected=Array.from(a.items??[]).map(i=>{
  const row=i.toObject?.()??i,patch=changes.get(id(i));
  return patch?{...row,_id:id(i),flags:{...row.flags,[ID]:{...row.flags?.[ID],...patch}}}:row;
 });
 const after=inventoryView({items:projected,system:a.system});
 const priorOverflow=new Set([...v.overflow,...v.inactive].map(id));
 if(after.inactive.some(i=>!priorOverflow.has(id(i))))throw Error("The replacement backpack has fewer bag slots. Unequip an additional bag before swapping.");
 if(id(after.base)!==itemId||after.overflow.some(i=>!priorOverflow.has(id(i))))throw Error("Replacing this backpack would overencumber you. Free inventory slots first.");
 return {from,capacity,patches:[...changes].map(([key,flags])=>({_id:key,...Object.fromEntries(Object.entries(flags).map(([k,value])=>["flags."+ID+"."+k,value]))}))};
}
export async function replacePrimaryBackpack(a,itemId){
 ensure(a);if(normalizing.has(a.uuid))await normalizing.get(a.uuid);
 if(busy.has(a.uuid)||inventoryJob(a)||game.modules.get(ID)?.api?.inventoryProfessionBusy?.(a))throw Error("Another inventory operation is in progress.");
 if(combatHere())throw Error("Change equipped bags outside combat.");
 const plan=backpackSwapPlan(a,itemId);
 if(plan.from===PACKED_KEY)requirePackedTransferAccess(a);
 busy.add(a.uuid);
 try{await a.updateEmbeddedDocuments("Item",plan.patches,{tsStackNormalization:true});return "prepared";}
 finally{busy.delete(a.uuid);queueOverflowEffect(a);}
}
export function canEquipAdditionalBag(item,v){
 return !isPrimaryBackpack(item)&&(!fishingTackle(item)||!v.extras.some(b=>fishingTackle(b))&&!v.inactive.some(b=>fishingTackle(b)));
}
export function availableStorageBags(a,v=inventoryView(a),slot=null){
 return Array.from(a.items??[]).filter(i=>isStorageBag(i)&&!isEquippedStorageBag(i)&&isPreparedLocation(v,v.where.get(id(i)))&&Number(i.system?.quantity??1)===1&&canEquipAdditionalBag(i,v)&&(slot===null?v.slots.some((b,n)=>!b&&bagSlotAccepts(i,n)):bagSlotAccepts(i,slot)));
}
export async function equipStorageBag(a,itemId,slot=null){
 ensure(a);if(normalizing.has(a.uuid))await normalizing.get(a.uuid);if(busy.has(a.uuid))throw Error("Inventory is busy.");
 const i=a.items.get(itemId),v=inventoryView(a);
 if(!isStorageBag(i)||isEquippedStorageBag(i))throw Error("Choose an unequipped storage bag.");
 if(isPrimaryBackpack(i))throw Error("Backpacks can only be equipped in the primary backpack slot.");
 if(!canEquipAdditionalBag(i,v))throw Error("Only one Tackle Box may be equipped. Remove the other Tackle Box first.");
 if(!isPreparedLocation(v,v.where.get(itemId)))throw Error("Move this bag into prepared inventory first.");
 if(Number(i.system?.quantity??1)!==1)throw Error("Separate stacked bags before equipping.");
 const n=slot===null?v.slots.findIndex((b,n)=>!b&&bagSlotAccepts(i,n)):Number(slot);
 if(!Number.isInteger(n)||n<0||n>=v.maxBags||v.slots[n])throw Error("Choose an empty compatible bag slot.");
 if(!bagSlotAccepts(i,n))throw Error("The first extra bag slot accepts profession bags only.");
 if(combatHere())throw Error("Change equipped bags outside combat.");busy.add(a.uuid);
 try{
  // Persist inferred legacy positions too, so equipping cannot reorder them.
  const updates=v.slots.flatMap((bag,k)=>bag&&flag(bag,SLOT)!==k?[{_id:id(bag),["flags."+ID+"."+SLOT]:k}]:[]);
  updates.push({_id:itemId,["flags."+ID+"."+EQUIP]:true,["flags."+ID+"."+SLOT]:n});
  await a.updateEmbeddedDocuments("Item",updates);return itemId;
 }finally{busy.delete(a.uuid);}
}
export async function toggleStorageBag(a,itemId){
 ensure(a);const i=a.items.get(itemId);if(!isStorageBag(i)||isBaseBackpack(i))throw Error("The base backpack cannot be removed.");
 if(!isEquippedStorageBag(i))return equipStorageBag(a,itemId);
 if(normalizing.has(a.uuid))await normalizing.get(a.uuid);if(busy.has(a.uuid))throw Error("Inventory is busy.");
 const v=inventoryView(a);if(combatHere())throw Error("Change equipped bags outside combat.");busy.add(a.uuid);
 try{
  if(Array.from(a.items).some(x=>flag(x,LOC)===itemId)||v.zones.get(itemId)?.items.length)throw Error("Empty the bag before removing it.");
  const p=v.zones.get("prepared");if(p.used+slotCost(i)>p.capacity)throw Error("Make room in prepared inventory for the bag.");
  await i.update({["flags."+ID+"."+EQUIP]:false,["flags."+ID+".-="+SLOT]:null,["flags."+ID+"."+LOC]:"prepared"});return null;
 }finally{busy.delete(a.uuid);}
}
function cleanData(i){const d=clone(i.toObject());for(const k of ["_id","_stats","sort","folder","ownership"])delete d[k];d.system??={};if("equipped" in d.system)d.system.equipped=false;delete d.system.container;d.flags??={};d.flags[ID]??={};delete d.flags[ID][LOC];delete d.flags[ID][POSITION];delete d.flags[ID][EQUIP];delete d.flags[ID][SLOT];delete d.flags[ID][BANK_BAG];delete d.flags[ID].guildBankTransfer;delete d.flags[ID].gearSlot;return applyPreparedFishArtwork(d);}
// One world-wide bank, with one authoritative GM writer. The pending journal
// bridges the actor update and bank update; recovery never grants both copies.
function sharedBankState(){
 const v=setting(GUILD_BANK,{entries:{},pending:null});
 return {entries:v?.entries??{},pending:v?.pending??null,bagNames:Array.from({length:GUILD_BAG_COUNT},(_,n)=>String(v?.bagNames?.[n]??"Bag "+(n+1)))};
}
export function validBankBag(value){return Number.isInteger(value)&&value>=0&&value<=GUILD_BAG_COUNT;}
export function bankBagOf(item){const n=flag(item,BANK_BAG);return validBankBag(n)?n:0;}
export function guildBankView(){const state=sharedBankState(),bags=[{key:0,name:"Main Vault",items:[],used:0},...state.bagNames.map((name,i)=>({key:i+1,name,items:[],used:0}))];for(const [key,row] of Object.entries(state.entries)){const b=bags[bankBagOf(row)];const img=fishArtwork(row);b.items.push({...row,_id:key,...(img&&img!==row.img?{img}:{})});b.used+=slotCost(row);}return {bags,used:bags.reduce((sum,b)=>sum+b.used,0),pending:!!state.pending};}
export function organizeBankState(state,op,args){const next=clone(state);if(next.pending)throw Error("Bank transfer pending.");if(!validBankBag(args.bag))throw Error("Invalid bank bag.");if(op==="organize"){const row=next.entries[args.key];if(!row)throw Error("Bank item no longer available.");row.flags??={};row.flags[ID]??={};row.flags[ID][BANK_BAG]=args.bag;}else if(op==="rename"){if(args.bag===0)throw Error("The main vault cannot be renamed.");const name=String(args.name??"").trim().slice(0,32);if(!name)throw Error("Enter a bag name.");next.bagNames[args.bag-1]=name;}else throw Error("Invalid bank organization operation.");return next;}
const bankGM=()=>game.users?.activeGM??Array.from(game.users??[]).find(u=>u.active&&u.isGM);
let bankQueue=Promise.resolve();
const pendingBankRequests=new Map(),BANK_CHANNEL="module."+ID;
function serializedBank(fn){const next=bankQueue.then(fn,fn);bankQueue=next.catch(()=>{});return next;}
async function writeBank(state){await game.settings.set(ID,GUILD_BANK,state);}
function bankSnapshot(a,receipt,legacy=false){
 const d=a.toObject();delete d.items;d.flags??={};d.flags[ID]??={};d.flags[ID][BANK_RECEIPT]=receipt;
 if(legacy)d.flags[ID][BANK]={};
 return d;
}
export function settleBankState(state,committed){
 const next=clone(state),p=next.pending;if(!p)return next;
 if(committed){if(p.kind==="withdraw")delete next.entries[p.key];else Object.assign(next.entries,p.entries);}
 next.pending=null;return next;
}
async function recoverBank(){
 const state=sharedBankState(),p=state.pending;if(!p)return;
 const a=await fromUuid(p.actor);
 if(!a)throw Error("A guild bank transfer needs GM recovery: the original actor is unavailable.");
 const receipt=flag(a,BANK_RECEIPT)===p.id;
 // Never discard a reservation if the physical transfer is uncertain.
 if(p.kind==="deposit"&&(!a.items.get(p.itemId))!==receipt)throw Error("A guild bank deposit needs GM recovery: actor inventory and receipt disagree.");
 if(p.kind==="withdraw"&&!!a.items.find(i=>flag(i,"guildBankTransfer")===p.id)!==receipt)throw Error("A guild bank withdrawal needs GM recovery: actor inventory and receipt disagree.");
 if(p.kind==="migration"&&(!Object.keys(flag(a,BANK)??{}).length)!==receipt)throw Error("A legacy bank migration needs GM recovery: actor vault and receipt disagree.");
 await writeBank(settleBankState(state,receipt));
}
function splitBankRows(rows){
 const result={};for(const item of rows){const parts=stackQuantities(item.system?.quantity??1,stackSize(item));for(const n of parts){const row=clone(item);row.system.quantity=n;delete row._id;delete row.id;result[foundry.utils.randomID()]=row;}}
 return result;
}
async function migrateLegacyBank(a){
 const legacy=flag(a,BANK)??{};if(!Object.keys(legacy).length)return;
 const state=sharedBankState(),id=foundry.utils.randomID(24),entries=splitBankRows(Object.values(legacy));
 const pending={id,kind:"migration",actor:a.uuid,entries};
 await writeBank({...state,pending});
 try{await a.update({["flags."+ID+"."+BANK_RECEIPT]:id,["flags."+ID+".-="+BANK]:null},{recursive:true});}
 finally{await recoverBank();}
}
async function executeBankRequest(req){
 if(bankGM()?.id!==game.user.id)throw Error("An active GM must process guild bank transfers.");
 await recoverBank();
 const user=game.users.get(req.user),a=await fromUuid(req.actor);
 if(!user?.active||!a||a.type!=="character"||!a.testUserPermission(user,"OWNER"))throw Error("Owned character required.");
 if(normalizing.has(a.uuid)||busy.has(a.uuid)||game.modules.get(ID)?.api?.inventoryProfessionBusy?.(a))throw Error("Inventory is busy. Retry after the current operation.");
 busy.add(a.uuid);
 try{
  await migrateLegacyBank(a);
  if(req.op==="migrate")return true;
  const state=sharedBankState(),v=inventoryView(a),transfer=foundry.utils.randomID(24);
  if(inventoryJob(a))throw Error("Wait until the bag timer finishes.");
  if(req.op==="deposit"){
   const item=a.items.get(req.itemId),loc=v.where.get(req.itemId);
   const local=req.scene!=null||req.tile!=null||req.token!=null;
   if(local)checkObeliskRequest(a,user,req.scene,req.tile,req.token);
   const bag=req.bag??0;if(!validBankBag(bag)||!local&&bag!==0)throw Error("Choose a valid bank bag at the Obelisk.");
   if(!bankDepositAllowed(a,item,v,local))throw Error("Deposit an unequipped, unattuned item from prepared storage, or approach the Obelisk to deposit packed items. Remove any fishing loadout or container restrictions first.");
   const data=cleanData(item);data.flags[ID][BANK_BAG]=bag;
   const entries=splitBankRows([data]),pending={id:transfer,kind:"deposit",actor:a.uuid,itemId:item.id,entries};
   await writeBank({...state,pending});
   try{await a.performBulkUpdate({actor:bankSnapshot(a,transfer),create:[],item:[],delete:[item.id]},{updateOptions:{diff:false,recursive:false}});}
   finally{await recoverBank();}
  }else if(req.op==="withdraw"){
   checkObeliskRequest(a,user,req.scene,req.tile,req.token);
   const source=state.entries[req.key];if(!source)throw Error("Bank item unavailable.");
   const destination=req.destination==null||req.destination==="auto"?bankWithdrawalDestination(v,source):req.destination,zone=v.zones.get(destination);if(!zone)throw Error("No compatible inventory space available. The item remains in the guild bank.");
   if(!storageFits(zone,source))throw Error("That inventory cannot accept this item.");
   const item=applyPreparedFishArtwork(clone(source));item.flags??={};item.flags[ID]??={};delete item.flags[ID][BANK_BAG];item.flags[ID][LOC]=destination;item.flags[ID].guildBankTransfer=transfer;
   const pending={id:transfer,kind:"withdraw",actor:a.uuid,key:req.key};
   await writeBank({...state,pending});
   try{
    let remaining=Number(item.system.quantity??1);const updates=[];
    for(const target of zone.items.filter(i=>sameInventoryStack(i,item))){const row=target.toObject(),n=Math.min(remaining,stackSize(target)-Number(row.system.quantity??1));if(n<=0)continue;row.system.quantity+=n;remaining-=n;row.flags??={};row.flags[ID]??={};row.flags[ID].guildBankTransfer=transfer;updates.push(row);if(!remaining)break;}
    item.system.quantity=remaining;
    await a.performBulkUpdate({actor:bankSnapshot(a,transfer),create:remaining?[item]:[],item:updates,delete:[]},{updateOptions:{diff:false,recursive:false}});
   }
   finally{await recoverBank();}
  }else if(req.op==="organize"||req.op==="rename"){
   checkObeliskRequest(a,user,req.scene,req.tile,req.token);
   await writeBank(organizeBankState(state,req.op,req));return true;
  }else throw Error("Invalid bank operation.");
  if(flag(a,BANK_RECEIPT)!==transfer)throw Error("Bank transfer was not committed.");
  return true;
 }finally{busy.delete(a.uuid);queueOverflowEffect(a);}
}
function requestBank(a,op,args={}){
 ensure(a);const gm=bankGM();if(!gm)throw Error("Guild bank transfers require an active GM.");
 const req={type:"guildBankRequest",id:foundry.utils.randomID(24),op,actor:a.uuid,user:game.user.id,...args};
 if(gm.id===game.user.id)return serializedBank(()=>executeBankRequest(req));
 return (async()=>{
 const wait=new Promise((resolve,reject)=>{const timer=setTimeout(()=>{pendingBankRequests.delete(req.id);reject(Error("No GM response. Inspect the shared bank and inventory before retrying."));},30000);pendingBankRequests.set(req.id,{resolve,reject,timer});});
 wait.catch(()=>{});
 try{await foundry.documents.ChatMessage.create({content:"Guild bank request",whisper:[gm.id],flags:{[ID]:{guildBankRequest:req}}});}catch(e){const p=pendingBankRequests.get(req.id);if(p){clearTimeout(p.timer);pendingBankRequests.delete(req.id);p.reject(e);}throw e;}
 return wait;
 })();
}
async function bankSocket(message){
 if(message?.type==="guildBankResponse"&&message.user===game.user.id){const pending=pendingBankRequests.get(message.id);if(!pending)return;clearTimeout(pending.timer);pendingBankRequests.delete(message.id);if(message.error)pending.reject(Error(message.error));else pending.resolve(true);return;}
}
globalThis.Hooks?.on("createChatMessage",async(message,_options,userId)=>{
 const req=message.getFlag(ID,"guildBankRequest");if(!req||bankGM()?.id!==game.user.id)return;
 const response={type:"guildBankResponse",id:req.id,user:userId};
 try{await serializedBank(()=>executeBankRequest({...req,user:userId}));}catch(e){response.error=e.message??String(e);}
 game.socket.emit(BANK_CHANNEL,response);try{await message.delete();}catch(e){console.warn(ID,"Bank request cleanup",e);}
});
globalThis.Hooks?.once("ready",()=>{
 game.socket?.on(BANK_CHANNEL,bankSocket);
 if(bankGM()?.id===game.user.id)serializedBank(async()=>{await recoverBank();const actors=new Map(Array.from(game.actors??[]).map(a=>[a.uuid,a]));for(const scene of game.scenes??[])for(const token of scene.tokens??[])if(!token.actorLink&&token.actor)actors.set(token.actor.uuid,token.actor);for(const a of actors.values())if(a.type==="character"&&Object.keys(flag(a,BANK)??{}).length)await migrateLegacyBank(a);}).catch(e=>{console.error(ID,"Guild bank recovery",e);ui.notifications.warn(e.message);});
});
export async function bankDeposit(a,itemId,bag=null){
 if(bag!==null)return bankNearRequest(a,"deposit",{itemId,bag});
 const item=a.items.get(itemId),v=inventoryView(a);if(v.where.get(itemId)===PACKED_KEY)return bankNearRequest(a,"deposit",{itemId,bag:0});
 return requestBank(a,"deposit",{itemId});
}
export async function bankWithdraw(a,key,destination="auto"){
 const near=nearbyObelisk(a);if(!near)throw Error("Enter a scene with an Obelisk to withdraw from the guild bank.");
 return requestBank(a,"withdraw",{key,destination,scene:near.tile.parent.id,tile:near.tile.id,token:near.token.id});
}
function bankNearRequest(a,op,args){
 const near=nearbyObelisk(a);if(!near)throw Error("Enter a scene with an Obelisk to access the guild bank.");
 return requestBank(a,op,{...args,scene:near.tile.parent.id,tile:near.tile.id,token:near.token.id});
}
export function moveGuildBankItem(a,key,bag){return bankNearRequest(a,"organize",{key,bag});}
export function renameGuildBankBag(a,bag,name){return bankNearRequest(a,"rename",{bag,name});}
export async function migrateOwnedLegacyBank(a){if(Object.keys(flag(a,BANK)??{}).length&&bankGM())return requestBank(a,"migrate");}
export function inventoryTabs(){return "";}
export function inventoryBagBar(w,v){
 const selected=key=>w.storage==="bag"?key===w.bagId:key===w.storage;
 const openButton=(key,name,img,used,capacity,extra="")=>'<button type="button" data-do="storagebag:'+esc(key)+'" class="'+(selected(key)?"selected":"")+'" aria-pressed="'+selected(key)+'" title="'+esc(name+" · "+used+" / "+capacity+" slots")+'">'+img+'<small>'+used+'/'+capacity+'</small>'+extra+'</button>';
 const base=v.zones.get("prepared"),packed=v.zones.get(PACKED_KEY);
 const cell=(bag,n)=>bag?'<div class="ts-inv-bag-slot'+(n===0?' ts-inv-profession-slot':'')+'">'+openButton(id(bag),(n===0?"Profession · ":"")+bag.name,'<img src="'+esc(storageItemArtwork(bag))+'">',v.zones.get(id(bag)).used,bagCapacity(bag))+'<button type="button" data-do="togglebag:'+esc(id(bag))+'" title="Remove bag">×</button></div>':'<div class="ts-inv-bag-slot empty'+(n===0?' ts-inv-profession-slot':'')+'" data-bag-equip-slot="'+n+'"><button type="button" data-do="equipbagslot:'+n+'" title="'+(n===0?'Profession bag only':'Equip a bag in slot '+(n+1))+'" aria-label="'+(n===0?'Profession bag only':'Equip bag in slot '+(n+1))+'"><i class="fas '+(n===0?'fa-toolbox':'fa-bag-shopping')+'"></i><small>'+(n===0?'PROF':'+')+'</small></button></div>';
 return '<div class="ts-inv-bags"><div class="ts-inv-bag-row"><div class="ts-inv-bag-scroll"><div class="ts-inv-bag-slot ts-inv-base-bag">'+openButton("prepared",base.name,'<img src="'+esc(v.base?storageItemArtwork(v.base):BAG_ART.backpack)+'">',base.used,base.capacity)+'<button type="button" data-do="replacebackpack" title="Replace primary backpack" aria-label="Replace primary backpack">↔</button></div>'+v.slots.map(cell).join("")+'<div class="ts-inv-bag-slot ts-inv-packed-bag">'+openButton(PACKED_KEY,"Packed Bag",'<img src="'+BAG_ART.packed+'" alt="">',packed.used,packed.capacity,'<span class="ts-inv-packed-label">PACKED</span>')+'</div>'+(v.overflow.length||v.inactive.length?'<div class="ts-inv-bag-slot ts-inv-overflow-bag"><button type="button" data-do="storage:overflow" class="'+(selected("overflow")?"selected":"")+'" aria-pressed="'+selected("overflow")+'" title="Overflow Pouch" aria-label="Overflow Pouch"><img src="'+BAG_ART.overflow+'" alt=""><small>'+(v.overflow.length+v.inactive.length)+'</small></button></div>':"")+'</div><button type="button" class="ts-inv-coin-button '+(selected("coins")?"selected":"")+'" data-do="storage:coins" aria-pressed="'+selected("coins")+'" title="Coin balance" aria-label="Open coin balance"><i class="fas fa-coins" aria-hidden="true"></i></button></div>'+(v.inactive.length?'<p>'+v.inactive.length+' bag(s) cannot fit current bag slots or exceed the one Tackle Box limit. Contents are preserved in overflow.</p>':"")+'</div>';
}
export function chooseStorage(w,v){
 if(w.storage==="coins")return {key:"coins",items:[],used:0,capacity:0,name:"Coin Purse"};
 if(w.storage==="overflow")return {key:"overflow",items:[...v.overflow,...v.inactive],used:[...v.overflow,...v.inactive].reduce((n,i)=>n+slotCost(i),0),capacity:0,name:"Overflow Pouch"};
 if(w.storage==="packed")return {key:PACKED_KEY,...v.zones.get(PACKED_KEY)};
 if(w.storage===POTION_BELT_KEY&&v.zones.has(POTION_BELT_KEY))return {key:POTION_BELT_KEY,...v.zones.get(POTION_BELT_KEY)};
 if(w.storage==="bag"&&(v.extras.some(b=>id(b)===w.bagId)||v.zones.get(w.bagId)?.external))return {key:w.bagId,...v.zones.get(w.bagId)};
 w.storage="prepared";w.bagId=null;return {key:"prepared",...v.zones.get("prepared")};
}
// The main backpack view includes active equipped bags, but never packed
// storage, potion belt, inactive bags, or overflow. Each zone keeps its slot IDs.
// Accelerate smoothly towards either edge of the scrollable slot area.
export function highlightInventoryDragSlot(root,target,previous=null){
 const candidate=target?.closest?.(".ts-inv-card,.ts-inv-empty-slot");
 const next=candidate&&root.contains(candidate)?candidate:null;
 if(previous!==next){previous?.classList.remove("ts-inv-drag-target");next?.classList.add("ts-inv-drag-target");}
 return next;
}
// Work in the inventory window's own coordinate system, not screen coordinates.
export function inventoryActionPosition(anchor,popup,bounds){
 const margin=6, gap=5;
 const clamp=(v,min,max)=>Math.max(min,Math.min(Math.max(min,max),v));
 const x=clamp((anchor.left+anchor.right-popup.width)/2,bounds.left+margin,bounds.right-popup.width-margin);
 const above=anchor.top-popup.height-gap,below=anchor.bottom+gap;
 const y=clamp(above>=bounds.top+margin?above:below,bounds.top+margin,bounds.bottom-popup.height-margin);
 return {left:x,top:y};
}
export function inventoryDragScrollVelocity(y,top,bottom){
 const height=bottom-top;if(!Number.isFinite(y)||!Number.isFinite(height)||height<=0)return 0;
 const edge=Math.min(76,height/3);
 if(y<top+edge)return -Math.round(880*Math.min(1,(top+edge-y)/edge)**1.5);
 if(y>bottom-edge)return Math.round(880*Math.min(1,(y-bottom+edge)/edge)**1.5);
 return 0;
}
export function displayedInventoryZones(w,v){
 const zone=chooseStorage(w,v);
 if(zone.key!=="prepared")return [zone];
 return [zone,...v.extras.map(b=>({key:id(b),...v.zones.get(id(b))})).filter(z=>v.zones.has(z.key)),...EXTERNAL_GEAR.map(([key])=>({key,...v.zones.get(key)}))];
}
export function stackRoom(zone,item){return (zone?.items??[]).filter(i=>sameInventoryStack(i,item)).reduce((n,i)=>n+Math.max(0,stackSize(i)-Number(i.system.quantity??1)),0);}
export function storageFits(zone,item,api){return zoneAccepts(zone,item,api)&&zone.used+Math.ceil(Math.max(0,Number(item.system?.quantity??1)-stackRoom(zone,item))/stackSize(item))<=zone.capacity;}
export function storageTargets(v,item,from){return [...v.zones].filter(([k,z])=>k!==from&&zoneAccepts(z,item)&&z.used+slotCost(item)<=z.capacity);}
// Keep bank stacks intact, and use the same profession/potion priorities as
// normal acquisitions. At an Obelisk, packed storage is also a safe fallback.
export function bankWithdrawalDestination(v,item,api=globalThis.game?.modules?.get(ID)?.api){
 const preferred=[...new Set([...acquisitionTargets(v,item,api),...v.extras.filter(b=>!isProfessionBag(b)).map(id),PACKED_KEY])];
 return preferred.find(key=>{const z=v.zones.get(key);return storageFits(z,item,api);})??null;
}
globalThis.Hooks?.once("init",()=>{game.settings.register(ID,GUILD_BANK,{scope:"world",config:false,type:Object,default:{entries:{},pending:null,bagNames:[]},onChange:()=>Hooks.callAll("tsGuildBankChanged")});game.settings.register(ID,"inventoryBankSlots",{scope:"world",config:false,type:Number,default:120});game.settings.register(ID,"packing15Migration",{scope:"world",config:false,type:Boolean,default:false});for(const [k,name,hint,def] of [["inventoryUnpackSeconds","Unpacking time (seconds)","Real-world seconds for unpacking or repacking the packed bag.",DEFAULT_PACKING_SECONDS]])game.settings.register(ID,k,{name,hint,scope:"world",config:true,type:Number,default:def,range:{min:k==="inventoryUnpackSeconds"?0:1,max:k==="inventoryBankSlots"?1000:k==="inventoryUnpackSeconds"?300:100,step:1}});});

globalThis.Hooks?.once("ready",async()=>{
 if(game.users?.activeGM?.id!==game.user.id||setting("packing15Migration",false))return;
 try{if(setting("inventoryUnpackSeconds",DEFAULT_PACKING_SECONDS)===30)await game.settings.set(ID,"inventoryUnpackSeconds",DEFAULT_PACKING_SECONDS);await game.settings.set(ID,"packing15Migration",true);}
 catch(e){console.error(ID,"Packing duration migration",e);}
});

