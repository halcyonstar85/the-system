import {cacheArtwork} from "./cache-artwork.mjs";
import {isPotion,stackSize,sameInventoryStack,isInventoryItem,isEquippedStorageBag} from "./inventory-storage.mjs";
import {itemRarity,setNativeRarity,normalizeRarity} from "./item-rarity-frame.mjs";
export const ID="the-system",CACHE_FLAG="systemCache",ACH_FLAG="systemAchievements",ERROR_CAPACITY=12;
export const TIERS=["common","uncommon","rare","epic","legendary","mythic"];
export const KINDS={custom:"Curated Cache",equipment:"Equipment Cache",weapon:"Weapon Cache",armor:"Armor Cache",accessory:"Accessory Cache",consumable:"Consumable Cache",potion:"Potion Cache",food:"Provision Cache",tool:"Tool Cache",bag:"Storage Bag Cache",kit:"Artisan Kit Cache",scroll:"Spell Scroll Cache",rune:"Rune Cache",loot:"Item Cache",material:"Material Cache",recipe:"Recipe Cache",book:"Skill Book Cache",ascension:"Ascension Cache",error:"Error Cache"};
export const title=s=>String(s||"").replace(/^./,c=>c.toUpperCase());
export const clone=v=>JSON.parse(JSON.stringify(v));
export const flag=(i,k)=>i?.getFlag?.(ID,k)??i?.flags?.[ID]?.[k];
export const quantity=i=>Number(i?.system?.quantity??1);
export const cacheFlag=i=>flag(i,CACHE_FLAG);
export const cleanItem=(item,q=1)=>{
 if(!isInventoryItem(item)||flag(item,"gmOnly"))throw Error("Only ordinary inventory items can be stored or awarded.");
 const d=clone(item.toObject?.()??item);
 for(const k of ["_id","id","_stats","folder","sort","ownership"])delete d[k];
 d.system??={};d.system.quantity=q;const tier=itemRarity(item,true);if(tier&&d.system.rarity&&!Array.isArray(d.system.rarities))setNativeRarity(d.system,tier);if("equipped" in d.system)d.system.equipped=false;if("attuned" in d.system)d.system.attuned=false;delete d.system.container;
 d.flags??={};d.flags[ID]??={};for(const k of ["inventoryLocation","inventorySlotPosition","inventoryBagEquipped","inventoryBagSlot","inventoryBaseBackpack","inventoryStarterBackpack","guildBankBag","guildBankTransfer","gearSlot"])delete d.flags[ID][k];
 return d;
};
export function checkedQuantity(value,max=1000){const n=Number(value);if(!Number.isSafeInteger(n)||n<1||n>max)throw Error("Choose a valid positive quantity.");return n;}
export function cacheSpec(raw={}){
 const kind=String(raw.kind??"custom");if(!Object.hasOwn(KINDS,kind))throw Error("Unknown cache type.");
 const rarity=["custom","error"].includes(kind)?"":normalizeRarity(raw.rarity)||"",family=kind==="material"?String(raw.family??""):"";
 const count=["error","custom"].includes(kind)?1:kind==="material"?checkedQuantity(raw.count??3,100):checkedQuantity(raw.count??1,20);
 const name=String(raw.name??"").trim().slice(0,80);
 const contents=kind==="custom"?(raw.contents??[]).map(row=>{if(cacheFlag(row)?.kind==="error")throw Error("An Error Cache cannot be sealed inside another cache.");return cleanItem(row,checkedQuantity(quantity(row)));}):[];
 if(contents.length>50)throw Error("A curated cache supports up to 50 reward entries.");
 return {kind,rarity,family,count,name,contents,...(kind==="error"?{capacity:ERROR_CAPACITY}:{})};
}
export function cacheData(raw,materialFamilies={}){
 const spec=cacheSpec(raw),{kind,rarity,family}=spec;
 const prefix=kind==="error"?"":rarity?title(rarity)+" ":"";
 const label=spec.name||((kind==="material"&&materialFamilies[family])?prefix+materialFamilies[family]+" Cache":prefix+KINDS[kind]);
 const description=kind==="error"?"An isolated, stable error in the System. Open and close freely. Holds 12 internal inventory slots. Cannot hold another Error Cache.":kind==="custom"?"Sealed System allocation. Opening delivers its stored items and permanently consumes this cache.":"An isolated System allocation containing "+(kind==="material"?"a stack of materials":"one or more matching rewards")+". Opening permanently consumes this cache.";
 const system={quantity:1,source:{rules:"2014"},description:{value:"<p>"+description+"</p>"}};setNativeRarity(system,rarity||"common");
 return {name:label,type:"loot",img:cacheArtwork(kind),system,flags:{[ID]:{[CACHE_FLAG]:spec}}};
}
export const occupied=rows=>rows.reduce((n,row)=>n+Math.ceil(quantity(row)/stackSize(row)),0);
export function depositRows(rows,item,q,capacity=ERROR_CAPACITY){
 if(cacheFlag(item)?.kind==="error")throw Error("Error Caches cannot contain other Error Caches.");
 if(isEquippedStorageBag(item)||(item.system?.equipped&&!isPotion(item))||item.system?.attuned||item.system?.container)throw Error("Unequip and remove the item from its container first.");
 q=checkedQuantity(q,quantity(item));const next=clone(rows);const d=cleanItem(item,q);let left=q;
 for(const row of next){if(!sameInventoryStack(row,d))continue;const n=Math.min(left,Math.max(0,stackSize(row)-quantity(row)));row.system.quantity+=n;left-=n;if(!left)break;}
 while(left){const n=Math.min(left,stackSize(d));next.push(cleanItem(d,n));left-=n;if(occupied(next)>capacity)throw Error("The Error Cache has no free internal slots.");}
 if(occupied(next)>capacity)throw Error("The Error Cache has no free internal slots.");return next;
}
export function withdrawRows(rows,index,q){
 if(!Number.isSafeInteger(index)||index<0||index>=rows.length)throw Error("Stored item no longer exists.");
 const next=clone(rows),row=next[index];q=checkedQuantity(q,quantity(row));const reward=cleanItem(row,q);row.system.quantity-=q;if(!row.system.quantity)next.splice(index,1);return {next,reward};
}
const REWARD_INDEX_FIELDS=[
 "type","system.type","system.rarity","system.rarities","system.source",
 "flags.the-system.consumable","flags.the-system.material","flags.the-system.materialDefinition",
 "flags.the-system.ascensionToken","flags.the-system.gmOnly","flags.the-system.systemCache","flags.the-system.inventoryBag",
 "flags.the-system.inventoryStarterBackpack","flags.the-system.inventoryBaseBackpack",
 "flags.the-system.artisanKit","flags.the-system.potionBelt","flags.the-system.meal",
 "flags.the-system.potion","flags.the-system.rewardTier","flags.the-system.fishingGear"
];

export async function loadCacheRewardRows(pack){
 try {
  return await pack.getIndex({fields:REWARD_INDEX_FIELDS});
 } catch(error) {
  // An existing index field may still traverse a legacy scalar on Foundry v14.
  if(!String(error?.message).includes("Cannot use 'in' operator"))throw error;
  return pack.getDocuments();
 }
}

export function matchesReward(item,spec){
 const f=item.flags?.[ID]??{},s=item.system??{},type=item.type,p=f.consumable,k=spec.kind;
 if(f.uniqueAscension||f.ascensionToken||f.systemCache||f.gmOnly||f.inventoryStarterBackpack||f.inventoryBaseBackpack||s.source?.rules==="2024"||!isInventoryItem(item))return false;
 if(spec.rarity&&itemRarity(item,true)!==spec.rarity)return false;
 if(k==="recipe"||k==="book"||k==="ascension")return p?.kind===k;
 if(k==="material")return !!f.material&&(!spec.family||(f.materialDefinition?.families??[]).includes(spec.family));
 if(k==="rune")return p?.kind==="rune"||!!f.materialDefinition?.rune;
 if(p||f.material)return false;
 const t=s.type?.value;
 if(k==="equipment")return ["weapon","equipment"].includes(type)&&!f.inventoryBag&&!f.artisanKit&&!f.potionBelt;
 if(k==="weapon")return type==="weapon";
 if(k==="armor")return type==="equipment"&&["light","medium","heavy","shield"].includes(t);
 if(k==="accessory")return type==="equipment"&&["ring","wondrous","trinket","clothing","rod","staff","wand","amulet"].includes(t)&&!f.inventoryBag&&!f.artisanKit&&!f.potionBelt;
 if(k==="potion")return type==="consumable"&&(t==="potion"||f.potion);
 if(k==="food")return type==="consumable"&&(t==="food"||f.meal);
 if(k==="consumable")return type==="consumable";
 if(k==="tool")return type==="tool";
 if(k==="bag")return !!(f.inventoryBag||f.potionBelt);
 if(k==="kit")return !!f.artisanKit;
 if(k==="scroll")return type==="consumable"&&t==="scroll";
 return k==="loot"&&type==="loot";
}
import {PRICE,tomorrow} from "./fold-data.mjs";
export const BUILTINS={
 [PRICE]:tomorrow,
 "web-of-regret":{title:"Web of Regret",description:"Defeat a giant spider during the very first turn of an encounter.",reward:{kind:"equipment",rarity:"uncommon"}},
 "last-thread":{title:"Hanging by a Thread",description:"Finish a victorious encounter with exactly 1 hit point remaining.",reward:{kind:"equipment",rarity:"rare"}},
 "impossible-standard":{title:"Beyond Specification",description:"Craft a legendary or mythic masterwork.",reward:{kind:"material",rarity:"epic",count:3}}
};
export function awardInto(tx,actor,key,definition){
 const records=clone(tx.achievementRecords??actor.getFlag(ID,ACH_FLAG)??{});
 if(Object.hasOwn(records,key))return null;
 const reward=definition.reward?cacheData(definition.reward):null;
 const record={title:definition.title,description:definition.description,earnedAt:Date.now(),reward:reward?.name??""};
 records[key]=record;tx.setAchievementRecords(records);if(reward)tx.add(reward,1);return record;
}
export function qualifiesCraft(project){return (project?.outputs?.map(x=>x.output)??[project?.output]).some(item=>flag(item,"masterwork")&&["legendary","mythic"].includes(itemRarity(item,true)));}
