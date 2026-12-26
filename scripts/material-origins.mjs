import {creatureMetadata} from "./loot-identity.mjs";
import {MATERIAL_TIERS,rarityForMaterialLevel} from "./harvesting-foundation.mjs";
import {creatureSize} from "./harvest-claims.mjs";
import {enrichMaterial,materialFamilies} from "./material-families.mjs";
import {edibleMaterial} from "./edible-materials.mjs";
import {compileProperties} from "./inherent-properties.mjs";
// Source-specific materials use stable IDs and carry their own portable definitions.
export {MATERIAL_TIERS};
export const tierIndex=t=>Math.max(0,MATERIAL_TIERS.indexOf(t));
const slug=s=>String(s??"").normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
export function readCR(value){
 if(value&&typeof value==="object")value=value.value??value.rating??value.cr;
 if(value===undefined||value===null||String(value).trim()==="")return null;
 const text=String(value).trim().replace(/^(?:CR|Challenge(?: Rating)?)\s*:?\s*/i,"").replace("¼","1/4").replace("½","1/2").replace("⅛","1/8");
 const match=text.match(/^(\d+)\s*\/\s*(\d+)$/),n=match?Number(match[1])/Number(match[2]):Number(text);
 return Number.isFinite(n)&&n>=0?n:null;
}
export function numericCR(value){return readCR(value)??0;}
const types=["aberration","beast","celestial","construct","dragon","elemental","fey","fiend","giant","humanoid","monstrosity","ooze","plant","undead"];
function parseType(t){for(const v of [typeof t==="string"?t:null,t?.value,t?.custom,t?.type,t?.name]){if(typeof v!=="string")continue;const normalized=v.trim().toLowerCase();const type=types.find(k=>normalized===k||normalized.startsWith(k+" ")||normalized.startsWith(k+"("));if(type)return type;}return "";}
function cleanName(value){return String(value??"").trim().replace(/\s*\((?:legacy|2014|2024|MM|MM 2024)\)\s*$/i,"").trim();}
export function dragonAge(name){
 const n=cleanName(name).toLowerCase();
 if(/\b(?:greatwyrm|great wyrm)\b/.test(n))return "greatwyrm";
 if(/\b(?:ancient|adult|young)\b.*\bdragon\b/.test(n))return n.match(/\b(ancient|adult|young)\b/)[1];
 if(/\bdragon\b.*\bwyrmling\b|\bwyrmling\b.*\bdragon\b/.test(n))return "wyrmling";
 return "";
}
export function readCreature(doc){
 // Token actors may be synthetic. Prefer their live data, with base/source
 // actor data as a fallback when imported tokens omit the relevant fields.
 const actor=doc?.actor??doc,base=doc?.baseActor??actor?.baseActor,live=actor?.system?.details??{},raw=actor?._source?.system?.details??{},original=base?.system?.details??{};
 const names=[actor?.name,actor?._source?.name,base?.name,doc?.name].map(cleanName).filter(Boolean),name=names[0]??"";
 const namedDragon=names.find(n=>dragonAge(n)),age=dragonAge(namedDragon??name);
 const type=parseType(live.type)||parseType(raw.type)||parseType(original.type)||(age?"dragon":"");
 const candidates=[live.cr,raw.cr,original.cr,live.challengeRating,raw.challengeRating,original.challengeRating].map(readCR).filter(x=>x!==null);
 const cr=candidates.find(n=>n>0)??candidates[0]??null;
 const size=creatureSize(actor?.system?.traits?.size??actor?._source?.system?.traits?.size??base?.system?.traits?.size);
 return {name:name||namedDragon||"",type,cr,dragonAge:type==="dragon"?age:"",size,...creatureMetadata(actor,base,type)};
}
export function tierForCR(cr){return rarityForMaterialLevel(numericCR(cr));}
const labels={meat:"Meat",liver:"Liver",organ:"Organ",blood:"Blood",horn:"Horn",claw:"Claw",fur:"Fur",feather:"Feathers",gland:"Gland",hide:"Hide",bone:"Bone",tooth:"Fang",scale:"Scales",chitin:"Chitin",silk:"Silk",venom:"Venom Sac",elemental:"Elemental Essence",spectral:"Spectral Essence",radiant:"Radiant Essence",infernal:"Ichor",psychic:"Psychic Residue",fey:"Glamour Dust",gel:"Gel",sap:"Sap",spore:"Spores",scrap:"Scrap",gear:"Gear",core:"Power Core"};
const exact=new Set(["driderchitin","silkgland","dridervenom","umbral"]);
export function sourceMaterial(baseId,base,creature,rule={}){
 const source=cleanName(creature.name),type=String(creature.type??"").trim().toLowerCase(),cr=readCR(creature.cr);
 const tags=new Set(base.tags??[]);if(baseId==="meat")tags.add("meat");if(baseId==="hide")tags.add("raw-hide");if(baseId==="scale")tags.add("scale");
 if(type==="dragon"){tags.add("dragon");tags.add("dragon-"+baseId);}
 // Custom named components retain their fixed identity by default; ordinary drops are source-specific.
 if(rule.origin===false)return {id:baseId,material:enrichMaterial({...base,tags:[...tags],rarity:rule.rarity??base.rarity,name:rule.name??base.name})};
 if(!source)throw Error("Creature name is missing; cannot assign harvested material provenance.");
 const age=creature.dragonAge||dragonAge(source);
 const fallback=type==="dragon"?({greatwyrm:"mythic",ancient:"legendary",adult:"epic",young:"rare",wyrmling:"common"}[age]??base.rarity):base.rarity;
 const tier=MATERIAL_TIERS.includes(rule.rarity)?rule.rarity:(base.rarity??fallback??"common");
 const id="harvest~"+slug(source)+"~"+slug(type)+"~"+tier+"~"+baseId;
 const name=rule.name??(exact.has(baseId)&&/drider/i.test(source)?base.name:source+" "+(labels[baseId]??base.name));
 let material=enrichMaterial(edibleMaterial({...base,name,rarity:tier,tags:[...tags],baseId,origin:source,creatureType:type,cr,materialLevel:cr??undefined,potencyTier:cr===null?tierIndex(tier):tierIndex(tierForCR(cr)),harvestProfileVersion:2}));
 if(Array.isArray(rule.properties)){const props=compileProperties(tier,material.families,rule.properties);material={...material,...props,customProperties:true};}
 return {id,material};
}
export function ingredientMatches(key,id,material){
 if(!material||!id)return false;
 if(key==="meat"||key==="tag:meat")return id==="meat"||material.baseId==="meat"||(material.tags??[]).includes("meat");
 if(!key.startsWith("tag:"))return id===key||material.baseId===key||(material.substituteFor??[]).includes(key)||material.resourceMaterial&&(key==="herb"&&material.tags?.includes("herb")||key==="fungus"&&material.tags?.includes("fungus"));
 const [,tag,min,mode]=key.split(":");
 const tags=material.tags??[];
 // Existing botanical nodes and harvested items already carry plantType; do not require regeneration.
 const plantFiber=tag==="plant-fiber"&&(["fiber","reed","vine","grass"].includes(material.plantType)||tags.includes("plant-fiber"));
 const cloth=tag==="cloth"&&(id==="cloth"||material.baseId==="cloth"||tags.includes("cloth"));
 const matches=plantFiber||cloth||tags.includes(tag)||tag==="botanical"&&materialFamilies(material).includes("botanical");
 return matches&&(!min||MATERIAL_TIERS.includes(min)&&(mode==="exact"?material.rarity===min:tierIndex(material.rarity)>=tierIndex(min)));
}
export function ingredientLabel(key,materials){if(key==="meat"||key==="tag:meat")return "Meat";if(!key.startsWith("tag:"))return materials[key]?.name??key;const [,tag,min,mode]=key.split(":");return (tag==="dragon-tooth"?"Dragon Fang":tag.replaceAll("-"," ").replace(/^./,x=>x.toUpperCase()))+(min?" ("+min[0].toUpperCase()+min.slice(1)+(mode==="exact"?" only)":" or higher)"):"");}
