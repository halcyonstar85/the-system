// Presentation only: derive a frame from current rarity, never mutate item artwork.
const aliases={common:"common",uncommon:"uncommon",rare:"rare",veryrare:"epic",epic:"epic",legendary:"legendary",artifact:"mythic",mythic:"mythic"};
export const RARITY_COLORS=Object.freeze({common:"#c1c5c9",uncommon:"#6bd28a",rare:"#75b0ff",epic:"#d39aff",legendary:"#ffbe59",mythic:"#ff7379"});
export function normalizeRarity(value){
 const key=String(value??"").toLowerCase().replace(/[\s_-]/g,"");
 return Object.hasOwn(aliases,key)?aliases[key]:"";
}
export function itemRarity(item,isGM=false){
 if(!item)return "";
 const s=item.system??{},f=item.flags?.["the-system"]??{};
 // Unidentified items should not expose their real tier to players.
 if(!isGM&&s.identified===false)return "common";
 return normalizeRarity(s.rarity)||normalizeRarity(f.materialDefinition?.rarity??f.rewardTier??f.consumable?.tier??f.bookTier)||(["weapon","equipment","loot","consumable","tool","container"].includes(item.type)?"common":"");
}
export function rarityAttribute(value){const tier=normalizeRarity(value);return tier?' data-ts-rarity="'+tier+'"':"";}
