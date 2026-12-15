import {GIZZARD_BAIT_ID,gizzardBaitMaterial} from "./gizzard-bait.mjs";
import {FISH_MEAT_ICON} from "./fish-species-icons.mjs";
import {isSmallFishingBeast} from "./caught-beast-bait.mjs";
import {tierRank,itemRarity} from "./item-rarity-frame.mjs";
const ID="the-system";
export function fishPreparation(item){
 if(isSmallFishingBeast(item))return null;
 if(!item||item.type!=="loot"||item.system?.identified===false||item.flags?.[ID]?.material)return null;
 const s=item.system??{},f=item.flags?.[ID]?.fishingCatch,html=String(s.description?.value??"");
 // Recognize older caught fish by the actual fish-record markup, not the word fish.
 if(!f&&!(/fish-description/i.test(html)&&/class=["'][^"']*\bweight\b/i.test(html)&&/class=["'][^"']*\blevel\b/i.test(html)))return null;
 const rawWeight=Number(f?.weight??s.weight?.value);
 if(!Number.isFinite(rawWeight)||rawWeight<=0)return null;
 const unit=f?"lb":s.weight?.units??"lb";
 const weight=unit==="kg"?rawWeight*2.2046226218:rawWeight;
 const rawLevel=Number(f?.level??html.match(/class=["'][^"']*\blevel\b[^"']*["'][^>]*>[\s\S]*?Level\s+(\d+)/i)?.[1]??1);
 const level=Number.isFinite(rawLevel)&&rawLevel>0?rawLevel:1;
 const dc=level<=4?10:level<=10?15:level<=16?20:25;
 const source=f?.source??item._stats?.compendiumSource??item.flags?.core?.sourceId??"";
 const sourceId=String(source).match(/Compendium\.io-wsd-fishing\.[^.]+\.Item\.([A-Za-z0-9]+)$/)?.[1];
 const species=String(item.name??"Fish").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
 return {weight,level,dc,id:"io-fish-"+(sourceId||species)};
}
export function fishMaterialReward(item,details,success){
 return {id:details.id,definition:{name:item.name+" Meat",rarity:itemRarity(item)||"common",tags:["fish","food","meat"],preparedFish:true,img:FISH_MEAT_ICON,description:"Meat prepared from a whole fish."},quantity:Math.max(1,Math.min(12,Math.ceil(details.weight/5*(success?1:.5))))};
}

export function fishGizzardReward(item){
 return {id:GIZZARD_BAIT_ID,definition:gizzardBaitMaterial(),quantity:1+tierRank(itemRarity(item))};
}
export function fishPreparationRewards(item,details,success){
 return [fishMaterialReward(item,details,success),fishGizzardReward(item)];
}
