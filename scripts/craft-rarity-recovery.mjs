import {nativeItemRarity,nativeTier,tierRank,NATIVE_RARITIES} from "./item-rarity-frame.mjs";
import {RUNES} from "./runes.mjs";
// Recover the minimum supported by saved evidence, not a guessed quality roll.
export function recoverCraftRarity(item,recipes={}){
 const f=item?.flags?.["the-system"]??{},s=item?.system??{};
 if(!f.craftedRecipe&&!f.appliedRunes?.length)return "";
 const saved=nativeTier(f.craftRarity);if(saved)return saved;
 const recipe=recipes[f.craftedRecipe],base=recipe?.output?.system;
 let floor=tierRank(nativeItemRarity(base));
 if(recipe?.qualitySetsRarity)floor=Math.max(floor,tierRank(f.craftMaterialQuality));
 const runes=(f.appliedRunes??[]).map(id=>RUNES[id]).filter(Boolean).sort((a,b)=>Number(b.kind==="enhance")-Number(a.kind==="enhance"));
 for(const r of runes)floor=Math.max(floor,tierRank(r.tier),r.kind==="enhance"&&floor<4?floor+1:floor);
 if(f.masterwork)floor=Math.min(5,floor+1);
 floor=Math.max(floor,tierRank(f.materialDefinition?.rarity));
 return NATIVE_RARITIES[Math.max(floor,tierRank(nativeItemRarity(s)))];
}
