// Presentation only: derive a frame from current rarity, never mutate item artwork.
const aliases={common:"common",uncommon:"uncommon",rare:"rare",veryrare:"epic",epic:"epic",legendary:"legendary",artifact:"mythic",mythic:"mythic"};
export const RARITY_COLORS=Object.freeze({common:"#c1c5c9",uncommon:"#6bd28a",rare:"#75b0ff",epic:"#d39aff",legendary:"#ffbe59",mythic:"#ff7379"});
export function normalizeRarity(value){
 const key=String(value??"").toLowerCase().replace(/[\s_-]/g,"");
 return Object.hasOwn(aliases,key)?aliases[key]:"";
}
export const NATIVE_RARITIES=["common","uncommon","rare","veryRare","legendary","artifact"];
const tiers=["common","uncommon","rare","epic","legendary","mythic"];
export const nativeTier=v=>NATIVE_RARITIES[tiers.indexOf(normalizeRarity(v))]??"";
export const tierRank=v=>Math.max(0,tiers.indexOf(normalizeRarity(v)));
export function nativeItemRarity(system){
 const raw=system?.rarities;
 const values=typeof raw==="string"?[raw]:Array.isArray(raw)?raw:raw?.values?[...raw.values()]:[];
 const native=values.map(nativeTier).filter(Boolean).sort((a,b)=>tierRank(a)-tierRank(b));
 return native[0]||nativeTier(system?.rarity);
}
// dnd5e 6 stores rarity as a SetField, not the scalar getter.
export function setNativeRarity(system,value){
 const tier=nativeTier(value)||"common";
 system.rarities=[tier];delete system.rarity;return tier;
}
export function itemRarity(item,isGM=false){
 if(!item)return "";
 const s=item.system??{},f=item.flags?.["the-system"]??{};
 // Unidentified items should not expose their real tier to players.
 if(!isGM&&s.identified===false)return "common";
 return normalizeRarity(nativeItemRarity(s))||normalizeRarity(f.craftRarity??f.materialDefinition?.rarity??f.rewardTier??f.consumable?.tier??f.bookTier)||(["weapon","equipment","loot","consumable","tool","container"].includes(item.type)?"common":"");
}
export function rarityAttribute(value){const tier=normalizeRarity(value);return tier?' data-ts-rarity="'+tier+'"':"";}
