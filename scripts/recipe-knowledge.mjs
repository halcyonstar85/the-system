export function recipeSource(recipe){
 if(recipe.rank===1&&!recipe.talent&&!recipe.discovery)return "starter";
 if(recipe.source==="trainer"||recipe.source==="drop")return recipe.source;
 return recipe.discovery||recipe.rank>=6?"drop":"trainer";
}
export function knowsRecipe(state,id,recipe){
 return !!recipe&&!!state.learned?.[recipe.profession]&&(recipeSource(recipe)==="starter"||!!state.recipes?.[id]||Number(state.learned[recipe.profession].crafted?.[id]??0)>0);
}
export function grantStarterRecipes(state,recipes){
 state.recipes??={};
 for(const [id,recipe] of Object.entries(recipes))if(knowsRecipe(state,id,recipe))state.recipes[id]=true;
 return state;
}
export const sourceLabel=recipe=>({starter:"Starter recipe",trainer:"Town trainer",drop:"Dungeon recipe drop"})[recipeSource(recipe)];
