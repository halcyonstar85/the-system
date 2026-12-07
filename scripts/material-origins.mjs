// Source-specific materials use stable IDs and carry their own portable definitions.
export const MATERIAL_TIERS=["common","uncommon","rare","epic","legendary","mythic"];
export const tierIndex=t=>Math.max(0,MATERIAL_TIERS.indexOf(t));
const slug=s=>String(s??"").normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
export function numericCR(value){if(value&&typeof value==="object")value=value.value;const text=String(value??0).trim();const match=text.match(/^(\d+)\s*\/\s*(\d+)$/);const n=match?Number(match[1])/Number(match[2]):Number(text);return Number.isFinite(n)&&n>=0?n:0;}
export function tierForCR(cr){const n=numericCR(cr);return n>=24?"mythic":n>=16?"legendary":n>=10?"epic":n>=6?"rare":n>=3?"uncommon":"common";}
const labels={meat:"Meat",hide:"Hide",bone:"Bone",tooth:"Fang",scale:"Scales",chitin:"Chitin",silk:"Silk",venom:"Venom Sac",elemental:"Elemental Essence",spectral:"Spectral Essence",radiant:"Radiant Essence",infernal:"Ichor",psychic:"Psychic Residue",fey:"Glamour Dust",gel:"Gel",sap:"Sap",spore:"Spores",scrap:"Scrap",gear:"Gear",core:"Power Core"};
const exact=new Set(["driderchitin","silkgland","dridervenom","umbral"]);
export function sourceMaterial(baseId,base,creature,rule={}){
 const source=String(creature.name??"").trim(),type=String(creature.type??"").toLowerCase(),cr=numericCR(creature.cr);
 const tags=new Set(base.tags??[]);if(baseId==="meat")tags.add("meat");if(baseId==="hide")tags.add("raw-hide");if(baseId==="scale")tags.add("scale");
 if(type==="dragon"){tags.add("dragon");tags.add("dragon-"+baseId);}
 // Custom named components retain their fixed identity by default; ordinary drops are source-specific.
 if(rule.origin===false||exact.has(baseId)&&rule.origin!==true||!source||!labels[baseId]&&rule.origin!==true)return {id:baseId,material:{...base,tags:[...tags]}};
 const floor=type==="dragon"&&["meat","hide","scale","bone","tooth"].includes(baseId)?2:0;
 const tier=MATERIAL_TIERS[Math.max(tierIndex(base.rarity),tierIndex(tierForCR(cr)),floor)];
 const id="harvest~"+slug(source)+"~"+slug(type)+"~"+tier+"~"+baseId;
 const name=source+" "+(labels[baseId]??base.name);
 return {id,material:{...base,name,rarity:tier,tags:[...tags],baseId,origin:source,creatureType:type,cr}};
}
export function ingredientMatches(key,id,material){
 if(!material||!id)return false;
 if(!key.startsWith("tag:"))return id===key||material.baseId===key;
 const [,tag,min]=key.split(":");
 return (material.tags??[]).includes(tag)&&(!min||MATERIAL_TIERS.includes(min)&&tierIndex(material.rarity)>=tierIndex(min));
}
export function ingredientLabel(key,materials){if(!key.startsWith("tag:"))return materials[key]?.name??key;const [,tag,min]=key.split(":");return tag.replaceAll("-"," ").replace(/^./,x=>x.toUpperCase())+(min?" ("+min[0].toUpperCase()+min.slice(1)+" or higher)":"");}
