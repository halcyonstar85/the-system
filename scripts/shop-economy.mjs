import {bagData} from "./inventory-storage.mjs";
import {isFishingStorageBag,fishingStorageBagData,tackleBoxData,tackleBoxName,tackleBoxArtwork,namedFishingTackle,basicFishingTackleItem,artificialFlyItems,tinkerBaitItems,TINKER_BAIT,fishingGear,fishingBait,ordinaryFishingTackle,withoutOrdinaryTackle} from "./fishing-equipment.mjs";
// Campaign stock and price policy. Arithmetic is always integer copper.
export const COINS={pp:1000,gp:100,ep:50,sp:10,cp:1};
export const SETTLEMENTS={
 hamlet:{name:"One-horse town",gold:75,dc:10,stock:8,quantity:3,tier:0,ceiling:100},
 village:{name:"Village",gold:250,dc:12,stock:16,quantity:5,tier:1,ceiling:400},
 town:{name:"Town",gold:1000,dc:14,stock:28,quantity:8,tier:1,ceiling:1500},
 largeTown:{name:"Large town",gold:3000,dc:15,stock:48,quantity:12,tier:2,ceiling:6000},
 city:{name:"City",gold:10000,dc:17,stock:80,quantity:20,tier:3,ceiling:30000},
 metropolis:{name:"Metropolis",gold:40000,dc:19,stock:140,quantity:30,tier:4,ceiling:250000}
};
export const GRADES=["Basic","Intermediate","Advanced","Expert","Master"];
export const CATEGORIES={weapons:"Weapons",armor:"Armor & Shields",gear:"Adventuring Gear",ammo:"Ammunition",tools:"Tools & Kits",potions:"Potions & Remedies",scrolls:"Scrolls",magic:"Magic Items",materials:"Crafting Materials",food:"Food & Supplies",gems:"Gems & Valuables",books:"Books & Recipes",fishing:"Fishing Equipment",mounts:"Mounts & Transport",clothing:"Clothing",goods:"Trade Goods",misc:"Miscellaneous",ascensions:"Ascension Crystals",skills:"Skill Books"};
const v=(name,groups,profession=null)=>({name,groups,profession});
export const VENDORS={
 sideAscension:v("S.I.D.E. Ascension Vendor",{ascensions:1}),
 sideAuthorized:v("S.I.D.E. Authorized Shop",{weapons:1,armor:1,gear:1,ammo:1,tools:1,books:1,food:1,clothing:1,misc:1,mounts:1,goods:1,potions:1}),
 general:v("General Store",{gear:8,food:6,ammo:3,tools:2,clothing:2,goods:3,potions:1}),
 blacksmith:v("Blacksmith",{weapons:5,armor:6,tools:3,materials:4,ammo:2},"blacksmithing"),
 weaponsmith:v("Weaponsmith",{weapons:9,ammo:5,materials:2,magic:1}),armorer:v("Armorer",{armor:10,materials:3,magic:1}),
 alchemist:v("Alchemist / Apothecary",{potions:10,materials:5,tools:2},"alchemy"),herbalist:v("Herbalist",{materials:8,potions:5,food:2,tools:1},"harvesting"),
 enchanter:v("Enchanter",{magic:8,scrolls:4,materials:3,gems:2},"enchanting"),magic:v("Magic Shop",{magic:9,scrolls:6,potions:4,books:2}),
 bookseller:v("Bookseller / Scribe",{books:9,scrolls:6,gear:2,tools:2}),jeweler:v("Jeweler",{gems:10,magic:3,materials:2}),
 tailor:v("Tailor",{clothing:10,materials:3,tools:2},"tailoring"),leatherworker:v("Leatherworker",{armor:4,gear:5,clothing:3,materials:3},"leatherworking"),
 carpenter:v("Carpenter / Bowyer",{weapons:5,ammo:5,gear:4,tools:3,materials:3}),fishing:v("Fishing & Tackle Shop",{fishing:10,food:2},"fishing"),
 mining:v("Mining Supplier",{materials:10,tools:5,gear:2},"mining"),cooking:v("Cook / Provisioner",{food:10,materials:4,tools:2},"cooking"),archaeology:v("Archaeology Supplier",{tools:5,gear:4,materials:4,books:2},"archaeology"),
 harvesting:v("Harvesting Supplier",{tools:5,materials:8,gear:2},"harvesting"),inn:v("Inn / Tavern",{food:10,gear:1,goods:1}),grocer:v("Grocer / Butcher",{food:10,goods:3}),
 stable:v("Stable / Teamster",{mounts:10,gear:3,food:2}),outfitter:v("Adventurer Outfitter",{gear:8,weapons:4,armor:3,tools:3,ammo:4,potions:2}),
 trader:v("Trading Post / Merchant",{goods:7,materials:5,gear:4,food:3,gems:2,tools:2}),specialist:v("Crafting Supplier",{materials:10,tools:5,books:3}),
 fence:v("Fence / Curio Dealer",{misc:4,gems:4,magic:3,goods:4,gear:2}),
 ascension:v("Ascension Crystal Dealer",{ascensions:10}),skillbook:v("Skill Book Dealer",{skills:10}),
 custom:v("Mixed / Custom Shop",Object.fromEntries(Object.keys(CATEGORIES).filter(k=>!["ascensions","skills"].includes(k)).map(k=>[k,1])))
};
export const PHYSICAL=["weapon","equipment","consumable","tool","loot","container","backpack"];
const num=(x,f=0)=>Number.isFinite(Number(x))?Number(x):f;
const flag=i=>i.flags?.["the-system"]??{};
export function walletValue(currency={}){return Object.entries(COINS).reduce((s,[k,v])=>s+Math.max(0,Math.floor(num(currency[k])))*v,0);}
export function changeWallet(currency,delta){
 const out=Object.fromEntries(Object.keys(COINS).map(k=>[k,Math.max(0,Math.floor(num(currency?.[k]))) ]));
 if(!Number.isSafeInteger(delta)||walletValue(out)+delta<0)throw Error("Insufficient funds.");
 if(delta>=0){out.gp+=Math.floor(delta/100);out.sp+=Math.floor(delta%100/10);out.cp+=delta%10;return out;}
 let debt=-delta;
 for(const k of ["cp","sp","ep","gp","pp"]){const used=Math.min(out[k],Math.floor(debt/COINS[k]));out[k]-=used;debt-=used*COINS[k];}
 if(debt){const k=["sp","ep","gp","pp"].find(k=>out[k]&&COINS[k]>=debt);if(!k)throw Error("Coin change failed.");out[k]--;const change=COINS[k]-debt;out.gp+=Math.floor(change/100);out.sp+=Math.floor(change%100/10);out.cp+=change%10;}
 return out;
}
export function rarityTier(i){const s=i.system??{},f=flag(i),v=s.rarities??s.rarity??"",raw=typeof v==="string"?v:[...(v??[])][0]??"",tiers=["common","uncommon","rare","veryrare","legendary","artifact"];const tier=x=>{const k=String(x??"").toLowerCase().replace(/[\s_-]/g,"");return Math.max(0,tiers.indexOf(k==="epic"?"veryrare":k==="mythic"?"artifact":k));};return Math.max(tier(raw),tier(f.rewardTier),tier(f.craftRarity),tier(f.materialDefinition?.rarity),tier(f.consumable?.tier));}
export function itemCategory(i){
 const n=String(i.name??"").toLowerCase(),s=i.system??{},f=flag(i),t=String(s.type?.value??"");
 if(f.consumable?.kind==="ascension")return "ascensions";if(f.consumable?.kind==="book")return "skills";
 if(f.consumable?.kind==="recipe"||f.consumable?.kind==="profession"||/recipe:|spellbook|^book\b|^ink\b|parchment/.test(n))return "books";
 if(isFishingStorageBag(i)||f.artificialFly||f.tinkerBait||f.fishingGear||/fishing|tackle box|angler.s tackle bag|frost rod|flowbracer|dredging tackle|vine tackle/.test(n)||f.material==="bait")return "fishing";
 if(f.meal||/ration|^meal|^bread|^cheese|^meat|^ale\b|^wine\b|waterskin|feed \(per day\)/.test(n))return "food";
 if(f.material||f.materialDefinition)return "materials";
 if(/^(gem|jewel|art)$/.test(t)||/^(agate|amethyst|diamond|emerald|ruby|sapphire|pearl|opal|topaz|jade|garnet|quartz|onyx)\b/.test(n))return "gems";
 if(/horse|pony|mule|donkey|camel|elephant|saddle|barding|wagon|carriage|rowboat|ship|galley/.test(n))return "mounts";
 if(t==="ammo"||/^(arrows?|crossbow bolts?|sling bullets?|blowgun needles?)\b/.test(n))return "ammo";
 if(t==="potion"||t==="poison"||/^(potion|antitoxin|elixir|poison)\b/.test(n))return "potions";
 if(t==="scroll"||/spell scroll/.test(n))return "scrolls";
 if(i.type==="weapon")return "weapons";
 if(i.type==="equipment"&&(/^(light|medium|heavy|shield)$/.test(t)||/armor|armour|shield|breastplate|chain mail|chain shirt|half plate|ring mail|scale mail|splint|^plate$|^hide$/.test(n)))return "armor";
 if(rarityTier(i)>0||Array.from(s.properties??[]).includes("mgc"))return "magic";
 if(i.type==="tool")return "tools";
 if(/clothes|clothing|robe|boots|gloves|hat|cloak|vestments/.test(n))return "clothing";
 if(t==="trade"||/^(salt|wheat|flour|iron|copper|silver|gold|platinum|linen|silk|spice|cotton)\b/.test(n))return "goods";
 if(["equipment","container","backpack","consumable"].includes(i.type))return "gear";
 return "misc";
}
export function marketPrice(i){
 const s=i.system??{},price=s.price,native=Math.round(num(typeof price==="number"?price:price?.value)*(COINS[price?.denomination??"gp"]??100)),tier=rarityTier(i),cat=itemCategory(i),f=flag(i);
 if(cat==="ascensions")return Math.max(native,[750,2500,7500,25000,75000,150000][tier]*100);
 if(cat==="skills")return Math.max(native,[250,1000,4000,12000,40000,100000][tier]*100,Math.max(0,num(f.consumable?.sourceLevel))*15000);
 if(native>0)return native;
 if(isFishingStorageBag(i))return [5,20,60,180,500,1500][tier]*100;
 if(f.materialDefinition){const lv=Math.max(1,num(f.materialDefinition.level,1));return Math.max(1,Math.round(lv*[5,25,100,500,2000,10000][tier]));}
 if(/potion of healing/i.test(i.name))return 5000;
 if(cat==="fishing"&&/bait/i.test(i.name))return 5;
 if(tier>0||cat==="magic"||cat==="scrolls"){const base=[75,250,2500,15000,75000,150000][tier]*100;return i.type==="consumable"?Math.floor(base/2):base;}
 return 1;
}
export function shopQuote(base,deal=false){
 base=Math.max(1,Math.floor(base));return {buy:Math.max(1,Math.ceil(base*(deal?.9:1))),sell:Math.max(1,Math.min(Math.ceil(base*.9),Math.floor(base*(deal?.6:.5))))};
}
export function showMoney(cp){const n=Math.max(0,Math.round(cp));if(!n)return "0 gp";return [Math.floor(n/100)?Math.floor(n/100).toLocaleString("en-US")+" gp":"",Math.floor(n%100/10)?Math.floor(n%100/10)+" sp":"",n%10?n%10+" cp":""].filter(Boolean).join(" ");}
export function refreshedShop(shop,now){if(!shop)return null;if(shop.pending)return shop;const stock=withoutOrdinaryTackle(shop.stock??[]).map(row=>fishingShopRow(row));if(stock.length!==(shop.stock??[]).length||stock.some((row,n)=>row!==shop.stock[n]))shop={...shop,stock};return now>=Number(shop.lastRefill??now)+86400?{...shop,gold:Math.max(shop.gold,shop.reserve),lastRefill:now,barter:Object.fromEntries(Object.entries(shop.barter??{}).filter(([,b])=>now<Number(b.at)+86400))}:shop;}
export function currentDeal(shop,actor,now){const b=shop.barter?.[actor];return !!shop.friendly||!!(b?.success&&now<b.at+86400);}
export function canBarter(shop,actor,now){const b=shop.barter?.[actor];return !!shop.friendly||!b||now>=b.at+86400;}

export const SIDE_VENDOR="sideAuthorized";
const sideNorm=n=>String(n??"").toLowerCase().replace(/[’']/g,"").replace(/[^a-z0-9]/g,"");
const startingPacks=["Burglar's Pack","Diplomat's Pack","Dungeoneer's Pack","Entertainer's Pack","Explorer's Pack","Priest's Pack","Scholar's Pack"];
export const sidePackName=name=>startingPacks.some(n=>sideNorm(n)===sideNorm(name));
const sideAllowed=new Set(("abacus|acid vial|acid|alchemists fire|alchemists fire flask|antitoxin|arrow|arrows|arrows (20)|blowgun needles|blowgun needles (50)|crossbow bolts|crossbow bolts (20)|sling bullets|sling bullets (20)|backpack|ball bearings|ball bearings (bag of 1000)|ball bearings (1000)|barrel|basket|bedroll|bell|blanket|block and tackle|book|bottle glass|glass bottle|bucket|caltrops|caltrops (bag of 20)|caltrops (20)|candle|case crossbow bolt|crossbow bolt case|case map or scroll|map or scroll case|map case|scroll case|chain|chain (10 feet)|chalk|chalk (1 piece)|chest|climbers kit|clothes common|common clothes|clothes costume|costume clothes|clothes fine|fine clothes|clothes travelers|travelers clothes|component pouch|crowbar|fishing tackle|flask or tankard|flask|tankard|grappling hook|hammer|hammer sledge|sledgehammer|healers kit|holy water|holy water flask|hourglass|hunting trap|ink|ink (1 ounce bottle)|ink pen|pen|jug or pitcher|jug|pitcher|ladder|ladder (10 foot)|lamp|lantern bullseye|bullseye lantern|lantern hooded|hooded lantern|lock|magnifying glass|manacles|mess kit|mirror steel|steel mirror|oil|oil flask|paper|paper (one sheet)|parchment|parchment (one sheet)|perfume|perfume vial|pick miners|miners pick|pick|piton|poison basic|basic poison|pole|pole (10 foot)|pot iron|iron pot|pouch|quiver|ram portable|portable ram|ration|rations|rations (1 day)|robes|robe|rope hempen|hempen rope|rope hempen (50 feet)|hempen rope (50 feet)|rope silk|silk rope|rope silk (50 feet)|silk rope (50 feet)|sack|scale merchants|merchants scale|sealing wax|shovel|signal whistle|whistle|signet ring|soap|spellbook|spikes iron|iron spikes|iron spikes (10)|spyglass|tent|tent two person|two person tent|tinderbox|torch|vial|waterskin|whetstone|crystal|orb|rod|staff|wand|arcane focus|druidic focus|sprig of mistletoe|mistletoe|totem|wooden staff|yew wand|holy symbol|amulet|emblem|reliquary|prayer book|prayer wheel|vestments|incense|disguise kit|forgery kit|herbalism kit|gaming set|dice set|playing card set|musical instrument|thieves tools|poisoners kit|potion of healing|healing potion|shield|scimitar|shortsword|longsword|greatsword|rapier|dagger|club|greatclub|handaxe|javelin|light hammer|mace|quarterstaff|sickle|spear|light crossbow|crossbow light|dart|shortbow|sling|battleaxe|flail|glaive|greataxe|halberd|lance|maul|morningstar|pike|trident|war pick|warhammer|whip|blowgun|hand crossbow|crossbow hand|heavy crossbow|crossbow heavy|longbow|net|padded armor|padded|leather armor|leather|studded leather armor|studded leather|hide armor|hide|chain shirt|scale mail|breastplate|half plate|half plate armor|ring mail|chain mail|splint|splint armor|plate|plate armor").split("|").map(sideNorm));
export function usableFishingStock(i){return !ordinaryFishingTackle(i)&&!!(isFishingStorageBag(i)||fishingGear(i)||fishingBait(i,""));}
export function fishingShopRow(row,source=row.data??row){
 if(isFishingStorageBag(source)){
  const data=fishingStorageBagData(source);
  return {...row,name:data.name,img:data.img,category:"fishing",...(row.data?{data}:{})};
 }
 if(namedFishingTackle(row))return {...row,name:tackleBoxName(row.name),img:row.img??row.data?.img,category:"fishing"};
 return row;
}
export function sideEligibleStock(i){
 const s=i.system??{},f=flag(i),name=sideNorm(i.name),category=itemCategory(i);
 if(!PHYSICAL.includes(i.type)||s.source?.rules==="2024"||/2024|2025/.test(String(i.pack??""))||s.identified===false||rarityTier(i)>0||Array.from(s.properties??[]).includes("mgc")||s.magical||f.material||f.materialDefinition||f.consumable||f.craftedRecipe||f.artisanKit||f.artificialFly||f.tinkerBait)return false;
 if(category==="fishing"){const g=fishingGear(i);return !!g&&!g.frost&&g.family==="Fishing Tackle"&&g.bonus===0&&!ordinaryFishingTackle(i);}
 if(f.fishingGear)return false;
 if(sidePackName(i.name))return ["container","backpack"].includes(i.type);
 if(category==="tools"&&i.type==="tool")return marketPrice(i)>1;
 // Recognize common source naming for focuses, ammunition, and measurements.
 if(sideAllowed.has(name))return true;
 if(/^(?:arcanefocus|druidicfocus|holysymbol)(?:crystal|orb|rod|staff|wand|sprigofmistletoe|totem|woodenstaff|yewwand|amulet|emblem|reliquary)$/.test(name))return true;
 if(/^(?:crystal|orb|rod|staff|wand|sprigofmistletoe|totem|woodenstaff|yewwand|amulet|emblem|reliquary)(?:arcanefocus|druidicfocus|holysymbol)$/.test(name))return true;
 if(/^(?:arrows?|crossbowbolts?|slingbullets?|blowgunneedles|rations?|hempenrope|silkrope|chain|chalk|paper|parchment|ironspikes|ballbearings|caltrops|oil|holywater)\d*(?:feet|ft|day|days|piece|pieces|bagof\d+|flask|vial|sheet)?$/.test(name))return true;
 return false;
}
export function sideStartingStock(items){
 const rows=[],seen=new Set();
 for(const i of items.filter(sideEligibleStock).sort((a,b)=>a.name.localeCompare(b.name))){
  const g=fishingGear(i),key=g&&!g.frost?"fishingtackle":sideNorm(i.name);if(seen.has(key))continue;seen.add(key);
  const category=sidePackName(i.name)?"gear":itemCategory(i);
  rows.push({key:"side:"+key,uuid:i.uuid,name:g&&!g.frost?tackleBoxName(i.name):i.name,img:g&&!g.frost?tackleBoxArtwork(i):i.img,type:i.type,category,tier:0,base:marketPrice(i),quantity:["ammo","food"].includes(category)?1000:100});
 }
 return rows;
}
export function missingSidePacks(items){return startingPacks.filter(name=>!items.some(i=>sideNorm(i.name)===sideNorm(name)&&sideEligibleStock(i)));}

export function eligibleStock(item,config){
 if(flag(item).ascensionToken)return false;
 if(ordinaryFishingTackle(item))return false;
 if(config.vendor===SIDE_VENDOR)return sideEligibleStock(item);
 const vendor=VENDORS[config.vendor],size=SETTLEMENTS[config.settlement];if(!vendor||!size||!PHYSICAL.includes(item.type)||item.system?.source?.rules==="2024")return false;
 const category=itemCategory(item),tier=rarityTier(item),f=flag(item),grade=Number(config.grade)||0,cap=Math.max(size.tier,grade);
 if(!vendor.groups[category]||tier>=5)return false;
 if(category==="ascensions"||category==="skills")return tier<=Math.min(4,grade+(category==="ascensions"?1:0))&&(!f.consumable?.sourceLevel||f.consumable.sourceLevel<=[3,6,10,15,19][grade]);
 if(category==="fishing"){
  if(!usableFishingStock(item))return false;
  const bonus=Number(String(f.fishingGear?.name??item.name).match(/\+([123])$/)?.[1]??0);
  if(isFishingStorageBag(item))return tier<=Math.min(4,grade+1);
  if(grade<bonus)return false;
  if(grade===0&&/ice|gravity|obsidian|desert|frost|surf|dredg|vine|flowbracer|trap|stilt/i.test(item.name))return false;
  if(grade<2&&/gravity|obsidian|frost|flowbracer/i.test(item.name))return false;
  return tier<=Math.min(4,grade+1);
 }
 if(tier>cap||marketPrice(item)>size.ceiling*100*Math.max(1,grade))return false;
 if(category==="materials"&&vendor.profession&&Array.isArray(f.materialDefinition?.professions)&&!f.materialDefinition.professions.includes(vendor.profession))return false;
 return true;
}
export function artificialFlyStock(config){
 if(config.vendor!=="fishing")return [];
 const quantity=Math.max(3,SETTLEMENTS[config.settlement]?.quantity??3);
 return artificialFlyItems().map(i=>({key:"artificial-fly:"+flag(i).artificialFly,name:i.name,img:i.img,type:i.type,category:"fishing",tier:0,base:marketPrice(i),quantity,data:i}));
}
export function tinkerBaitStock(config){
 if(config.vendor!=="fishing")return [];
 const quantity=Math.max(3,SETTLEMENTS[config.settlement]?.quantity??3),grade=Number(config.grade)||0;
 return tinkerBaitItems().filter(i=>grade>=(TINKER_BAIT.find(b=>b.id===flag(i).tinkerBait)?.grade??0)).map(i=>({key:"tinker-bait:"+flag(i).tinkerBait,name:i.name,img:i.img,type:i.type,category:"fishing",tier:0,base:marketPrice(i),quantity,data:i}));
}
export function basicTackleStock(config){
 const data=basicFishingTackleItem();
 return {key:"fishing-gear:Fishing Tackle:0",name:data.name,img:data.img,type:data.type,category:"fishing",tier:0,base:marketPrice(data),quantity:Math.max(1,SETTLEMENTS[config.settlement]?.quantity??3),data};
}
// Existing shops receive one permanent staple row; a sold-out row is preserved
// until a GM restocks. Player-sold gear never counts as vendor staple stock.
export function ensureBasicTackleStock(rows,config,makeId){
 if(config.vendor!=="fishing")return rows;
 const has=rows.some(row=>{
  if(row.stockOrigin==="player"||(!row.stockOrigin&&row.data&&!row.key&&!row.uuid))return false;
  const item=row.data??row,gear=fishingGear({...item,system:{...item.system,quantity:1}});
  return gear?.family==="Fishing Tackle"&&gear.bonus===0&&!ordinaryFishingTackle(row);
 });
 if(has)return rows;
 const row=basicTackleStock(config);
 return [...rows,{...row,id:makeId(),stockOrigin:"vendor",restockQuantity:row.quantity}];
}
export function generateStock(items,config,rng=Math.random){
 if(config.vendor==="sideAscension"){
  const stones=items.filter(i=>flag(i).consumable?.kind==="ascension");
  if(!stones.length)throw Error("Build the Standard Ascension Crystals compendium first.");
  return stones.map(i=>({key:i.uuid,uuid:i.uuid,name:i.name,img:i.img,type:i.type,category:"ascensions",tier:rarityTier(i),base:marketPrice(i),quantity:1}));
 }
 if(config.vendor===SIDE_VENDOR)return sideStartingStock(items);
 const size=SETTLEMENTS[config.settlement],vendor=VENDORS[config.vendor],pool=items.filter(i=>!flag(i).artificialFly&&!flag(i).tinkerBait&&eligibleStock(i,config));
 const groups=new Map();for(const i of pool){const k=itemCategory(i);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(i);}
 const rows=[],seen=new Set(),target=Math.min(200,Math.max(1,config.stockCount||size.stock));
 const stockKey=i=>{const g=fishingGear(i);return isFishingStorageBag(i)?"fishing-storage:"+rarityTier(i):g&&!g.frost?"fishing-gear:"+g.family+":"+g.bonus:i.uuid??i.name;};
 const take=i=>{const key=stockKey(i);if(seen.has(key))return;seen.add(key);const cat=itemCategory(i),tier=rarityTier(i),bulk=["ammo","food","materials","fishing","goods","potions"].includes(cat)&&tier===0;
 const quantity=["ascensions","skills"].includes(cat)||tier>=2?1:cat==="fishing"&&/bait/i.test(i.name)?Math.max(12,Math.ceil(rng()*size.quantity*8)):Math.max(1,Math.ceil(rng()*size.quantity/(bulk?1:3)));
 const storage=isFishingStorageBag(i),display=storage?fishingStorageBagData(i):null;
 rows.push({key,uuid:i.uuid,name:display?.name??(namedFishingTackle(i)?tackleBoxName(i.name):i.name),img:display?.img??(namedFishingTackle(i)?tackleBoxArtwork(i):i.img),type:i.type,category:cat,tier,base:marketPrice(i),quantity});};
 // Basic tackle is mandatory, even with a one-entry stock limit or absent compendium.
 if(config.vendor==="fishing"){const basic=pool.find(i=>{const g=fishingGear(i);return g?.family==="Fishing Tackle"&&g.bonus===0;});if(basic)take(basic);else{const row=basicTackleStock(config);rows.push(row);seen.add(row.key);}const bait=pool.find(x=>/^Fishing Bait$/i.test(x.name));if(bait&&rows.length<target)take(bait);const bag=pool.find(i=>isFishingStorageBag(i)&&rarityTier(i)===0);if(bag&&rows.length<target)take(bag);if(config.grade>0&&rows.length<target){const advanced=pool.filter(i=>!seen.has(stockKey(i))&&!/bait/i.test(i.name)).sort((a,b)=>rarityTier(b)-rarityTier(a)||marketPrice(b)-marketPrice(a));if(advanced.length)take(advanced[0]);}}
 if(["ascension","skillbook"].includes(config.vendor)&&config.grade>0&&rows.length<target){const advanced=pool.slice().sort((a,b)=>rarityTier(b)-rarityTier(a)||marketPrice(b)-marketPrice(a));if(advanced.length)take(advanced[0]);}
 const pick=g=>{const candidates=(groups.get(g)??[]).filter(i=>!seen.has(stockKey(i)));if(!candidates.length)return false;const weight=i=>1/Math.pow(3,rarityTier(i)),total=candidates.reduce((n,i)=>n+weight(i),0);let n=rng()*total;const chosen=candidates.find(i=>(n-=weight(i))<=0)??candidates.at(-1);take(chosen);return true;};
 for(const g of groups.keys())if(rows.length<target)pick(g);
 while(rows.length<target){const available=[...groups.keys()].filter(g=>groups.get(g).some(i=>!seen.has(stockKey(i))));if(!available.length)break;let n=rng()*available.reduce((s,g)=>s+vendor.groups[g],0);pick(available.find(g=>(n-=vendor.groups[g])<=0)??available.at(-1));}
 return [...rows,...artificialFlyStock(config),...tinkerBaitStock(config)];
}
