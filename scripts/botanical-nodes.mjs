import {botanicalYield} from "./botanical-gathering.mjs";
import {compileProperties,defaultProperties} from "./inherent-properties.mjs";
import {MATERIAL_LEVELS,MATERIAL_TIERS,rankForMaterialLevel,rarityForMaterialLevel,parseMaterialLevel} from "./harvesting-foundation.mjs";
export const TYPES={
 vegetable:["Vegetable","edible","con"],fruit:["Fruit","edible","cha"],berry:["Berry","edible","dex"],grain:["Grain","edible","str"],legume:["Legume","edible","str"],nut:["Nut","edible","con"],tuber:["Tuber","edible","con"],culinaryHerb:["Culinary Herb","edible","wis"],spice:["Spice","edible","con"],medicinalHerb:["Medicinal Herb","reagent","wis"],flower:["Flower","reagent","cha"],leaf:["Leaf","reagent","wis"],root:["Root","reagent","con"],bulb:["Bulb","edible reagent","con"],seed:["Seed","reagent","dex"],pollen:["Pollen","reagent","cha"],thorn:["Thorn","reagent","dex"],bark:["Bark","reagent hide-fiber","con"],sap:["Sap","reagent","con"],resin:["Resin","reagent","con"],poisonHerb:["Poisonous Herb","reagent","con"],fiber:["Plant Fiber","hide-fiber","dex"],reed:["Reed","hide-fiber","dex"],vine:["Vine","hide-fiber","str"],grass:["Grass","hide-fiber","dex"],wood:["Wood","hide-fiber","str"],edibleFungus:["Edible Mushroom","edible","con"],medicinalFungus:["Medicinal Mushroom","reagent","wis"],poisonFungus:["Poisonous Mushroom","reagent","con"],spore:["Spore","reagent","con"],moss:["Moss","reagent","wis"],lichen:["Lichen","reagent","wis"],algae:["Algae","edible","con"],seaweed:["Seaweed","edible","con"],magicalGrowth:["Magical Growth","essence reagent","int"]
};
export const FAMILIES=["botanical","edible","reagent","hide-fiber","essence"],RARITIES=MATERIAL_TIERS,ABILITIES={str:"Strength",dex:"Dexterity",con:"Constitution",int:"Intelligence",wis:"Wisdom",cha:"Charisma"},DAMAGE=["acid","cold","fire","force","lightning","necrotic","poison","psychic","radiant","thunder"];
export const IMAGE="modules/the-system/assets/professions/botanical-node.svg";
const num=(v,def,min,max,label)=>{const n=v==null||v===""?def:Number(v);if(!Number.isFinite(n)||n<min||n>max||!Number.isInteger(n))throw Error(label+" must be a whole number from "+min+" to "+max);return n;};
const tagsByFamily={botanical:["plant","botanical","organic"],edible:["food","edible"],reagent:["reagent","herb"],"hide-fiber":["fiber"],essence:["essence"]};
export function makeNode(v){
 const type=TYPES[v.type],name=String(v.name??"").trim();if(!type||!name||name.length>100)throw Error("Choose a plant type and name.");
 const materialLevel=parseMaterialLevel(v.materialLevel==null||v.materialLevel===""?MATERIAL_LEVELS[v.rarity]:v.materialLevel),rarity=rarityForMaterialLevel(materialLevel),tier=RARITIES.indexOf(rarity);
 const families=[...new Set(["botanical",...(v.families??type[1].split(" "))])].sort();if(families.some(f=>!FAMILIES.includes(f)))throw Error("Invalid family.");
 const ability=v.ability||type[2],damage=v.affinity||"",minutes=num(v.minutes,60,1,1440,"Duration"),save=num(v.save,tier,0,10,"Save bonus"),hp=num(v.hp,0,0,100,"Temporary HP"),power=num(v.potency,tier,0,10,"Potency"),armor=num(v.armor,Math.ceil(tier/3),0,3,"Armor bonus");
 if(!ABILITIES[ability]||damage&&!DAMAGE.includes(damage))throw Error("Invalid effect selection.");
 let foodBonuses=[],craftProperties=[],properties=null;const add=(use,kind,value,label)=>craftProperties.push({use,kind,value,label});
 if(v.propertyMode){const selection=v.propertyMode==="auto"?defaultProperties(rarity,families,v.type,ability):v.properties;const compiled=compileProperties(rarity,families,selection);foodBonuses=compiled.foodBonuses;craftProperties=compiled.craftProperties;properties=compiled.properties;if(tier&&v.preserveLegacy)craftProperties.push(...(v.legacyProperties??[]));}
 else if(tier){
  if(families.includes("edible")){if(save)foodBonuses.push({kind:"save:"+ability,value:save,label:"+"+save+" to "+ABILITIES[ability]+" saving throws",minutes});if(hp)foodBonuses.push({kind:"hp",value:hp,label:"+"+hp+" temporary HP"});if(damage)foodBonuses.push({kind:"resist:"+damage,value:1,label:"Resistance to "+damage+" damage",minutes});}
  if(families.includes("reagent")){if(power)add("alchemy","potency",power,"Reagent potency +"+power);if(damage)add("alchemy","affinity",damage,"Affinity: "+damage);}
  if(families.includes("hide-fiber")){if(armor)add("armor","armorBonus",armor,"+"+armor+" armor class");if(damage)add("armor","resistance",damage,"Resistance to "+damage+" damage");if(v.type==="wood"&&armor)add("weapon","weaponBonus",armor,"+"+armor+" to attack and damage rolls");}
  if(families.includes("essence")){if(power)add("enchanting","potency",power,"Enchanting potency +"+power);if(damage)add("enchanting","affinity",damage,"Affinity: "+damage);}
  if(!foodBonuses.length&&!craftProperties.length)add("crafting","potency",tier,"Material potency +"+tier);
 }
 const tags=[...new Set(families.flatMap(f=>tagsByFamily[f]))];if(["fiber","reed","vine","grass"].includes(v.type))tags.push("plant-fiber","fiber");if(v.type.toLowerCase().includes("fungus")&&families.includes("edible"))tags.push("fungus");if(v.type==="culinaryHerb"||v.type==="spice")tags.push("herb");
 const definition={name,rarity,materialLevel,families,tags,plantType:v.type,resourceMaterial:true,img:IMAGE,foodBonuses,craftProperties};
 const payload=JSON.stringify(definition);let h=2166136261,j=5381;for(let i=0;i<payload.length;i++){h=Math.imul(h^payload.charCodeAt(i),16777619);j=Math.imul(j,33)^payload.charCodeAt(i);}
 const material="plant~"+(name.toLowerCase().replace(/[^a-z0-9]+/g,"-").slice(0,50)||"plant")+"~"+(h>>>0).toString(36)+"-"+(j>>>0).toString(36);
 const rankOverride=v.rank==null||v.rank===""?null:num(v.rank,1,1,50,"Required rank");
 const minimum=num(v.minimum,1,1,100,"Minimum yield"),maximum=num(v.maximum,3,minimum,100,"Maximum yield"),talent=v.talent??"",renew=v.renew??"daily";if(talent&&!/^2-[0-3]$/.test(talent)||!["once","daily"].includes(renew))throw Error("Invalid node requirements.");
 return {version:3,name,profession:"harvesting",material,definition,minimum,maximum,quantity:maximum,rank:rankOverride??rankForMaterialLevel(materialLevel),uses:num(v.uses,1,1,100,"Attempts"),respawnMinutes:num(v.respawnMinutes,0,0,525600,"Respawn minutes"),radiusGrids:num(v.radiusGrids,2,1,20,"Radius"),talent,renew,settings:{type:v.type,rarity,families,rankOverride,ability,affinity:damage,minutes,save,hp,potency:power,armor,materialLevel,...(v.propertyMode?{propertyMode:v.propertyMode}:{}),...(properties?{properties,legacyProperties:tier&&v.preserveLegacy?v.legacyProperties??[]:[]}: {})}};
}
export function botanicalRoll(n,t={},rank=Number(n.rank??1),total=null,rng=Math.random){return botanicalYield(n,rank,t,total,rng);}
export function botanicalAttemptKey(scene,n,day){return "node:"+scene+":"+n.id+":"+(n.renew==="once"?"once":day);}
