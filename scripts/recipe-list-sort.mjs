// Use the same readiness result for ordering and enabling each recipe card.
export function recipeListRows(entries,readiness,craftableFirst=false){
 const rows=entries.map(([id,recipe])=>({id,recipe,availability:readiness(id,recipe)}));
 if(craftableFirst)rows.sort((a,b)=>Number(a.availability.blocked)-Number(b.availability.blocked));
 return rows;
}
export function accessibleRecipeItems(items,locations,packedKey,packedOpen){
 return Array.from(items??[]).filter(i=>{const loc=locations.get(i.id??i._id);return loc!=="overflow"&&(loc!==packedKey||packedOpen);});
}
