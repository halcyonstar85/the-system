// The previous catalog used ten ranks. Keep its IDs while stretching unlocks
// across the current fifty-rank curve. Character levels are guidance, not gates.
export const LEGACY_RECIPE_RANKS=Object.freeze([1,5,10,15,20,25,30,35,40,45]);
export const TIER_RANKS=Object.freeze([1,5,15,25,35,45]);
export function professionRecipeRank(oldRank){return LEGACY_RECIPE_RANKS[Math.max(0,Math.min(9,Math.floor(Number(oldRank)||1)-1))];}
export function professionTierRank(rank){const n=Number(rank)||1;return TIER_RANKS.reduce((tier,r,i)=>n>=r?i:tier,0);}
export function professionLegacyRank(rank){const n=Number(rank)||1;return LEGACY_RECIPE_RANKS.reduce((old,r,i)=>n>=r?i+1:old,1);}
export function paceRecipe(recipe){
 if(recipe.progressionVersion===1)return recipe;
 const old=Number(recipe.rank)||1;
 return {...recipe,rank:recipe.talent==="capstone"?50:professionRecipeRank(old),constructionRank:old,progressionVersion:1,
  xp:recipe.xp??10+Math.floor(professionRecipeRank(old)/5)*3,
  source:recipe.source??(old===1&&!recipe.talent&&!recipe.discovery?"starter":recipe.discovery||old>=6?"drop":"trainer")};
}
export function characterLevelBand(rank){return Math.max(1,Math.min(20,Math.ceil((Number(rank)||1)*20/50)));}
