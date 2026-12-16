// Preserve the source of refined stock without transferring raw-material tags.
// A batch must be homogeneous if it carries a distinct provenance or property.
const stable=v=>Array.isArray(v)?v.map(stable):v&&typeof v==="object"?Object.fromEntries(Object.keys(v).sort().map(k=>[k,stable(v[k])])):v;
const signature=m=>JSON.stringify(stable({origin:m.origin??null,rarity:m.rarity,level:m.materialLevel??m.cr??null,properties:m.craftProperties??[],food:m.foodBonuses??[]}));
const slug=v=>String(v??"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
function hash(v){let a=2166136261,b=5381;for(let i=0;i<v.length;i++){a=Math.imul(a^v.charCodeAt(i),16777619);b=Math.imul(b,33)^v.charCodeAt(i);}return (a>>>0).toString(36)+"-"+(b>>>0).toString(36);}
export function refinedMaterial(recipe,base,records){
 const id=recipe.output?.material;if(!id||!base)return null;
 const primary=records.filter(({material:m})=>{const t=m?.tags??[];return id==="leather"||id.startsWith("leather-")?t.includes("raw-hide"):id==="cloth"||id.startsWith("cloth-")?t.includes("plant-fiber")||!!m.plantType:id==="metal"||id==="silver-ingot"||id.startsWith("ingot-")?t.includes("ore"):id.startsWith("jewel-")?t.includes("uncut-jewel"):false;}).map(x=>x.material);
 if(!primary.length||!primary.some(m=>m.origin||m.craftProperties?.length))return null;
 const source=primary[0],key=signature(source);
 if(primary.some(m=>signature(m)!==key))throw Error("Refine materials with matching origins and properties in each recipe run. Select separate batches for different materials.");
 const props=(source.craftProperties??[]).filter(p=>["armor","weapon","alchemy","enchanting","crafting"].includes(p.use));
 const definition={...base,baseId:id,origin:source.origin??source.name,materialLevel:source.materialLevel??source.cr,craftProperties:props,customProperties:true,refinedFrom:source.name,name:(source.origin??source.name)+" · "+base.name};
 return {id:"refined~"+id+"~"+slug(definition.origin).slice(0,70)+"~"+hash(key),definition};
}
