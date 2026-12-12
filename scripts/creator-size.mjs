// Read the actual starting Size advancements, never guess from ancestry names.
export function ancestrySizeChoices(data){
 return Object.entries(data?.system?.advancement??{}).flatMap(([key,row])=>{
  if(row?.type!=="Size"||Number(row.level??0)>1)return [];
  const sizes=[...new Set(Array.from(row.configuration?.sizes??[]).filter(s=>typeof s==="string"&&s))];
  return sizes.length>1?[{id:String(row._id??row.id??key),sizes}]:[];
 });
}
export function validAncestrySizes(race,selected={}){
 return (race?.sizeChoices??[]).every(row=>row.sizes.includes(selected?.[row.id]));
}
export function carryAncestrySizes(previous,race,selected={}){
 return previous?.uuid===race?.uuid?Object.fromEntries((race?.sizeChoices??[]).filter(row=>row.sizes.includes(selected?.[row.id])).map(row=>[row.id,selected[row.id]])):{};
}
export function randomAncestrySizes(race,rng=Math.random){
 return Object.fromEntries((race?.sizeChoices??[]).map(row=>[row.id,row.sizes[Math.min(row.sizes.length-1,Math.floor(rng()*row.sizes.length))]]));
}
export function selectedAdvancementSize(itemType,id,sizes,selected){
 if(!["race","species"].includes(itemType)||!selected)return null;
 const choice=selected[id];return sizes.includes(choice)?choice:null;
}
