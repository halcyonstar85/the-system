// NPC action documents can masquerade as weapon documents. Guaranteed loot
// must be demonstrably physical gear; ambiguous weapon templates fail closed.
const ID="the-system";
const PHYSICAL=new Set(["weapon","equipment","consumable","loot","container","tool","backpack"]);
const WEAPONS=new Set(["simplem","simpler","martialm","martialr","simple","martial"]);
const SPECIAL=new Set(["legendary","lair","mythic","regional","villain","legendaryaction","lairaction","mythicaction","regionalaction"]);
const norm=x=>String(x??"").toLowerCase().replace(/[^a-z0-9]/g,"");
const words=x=>String(x??"").replace(/<[^>]*>/g," ").replace(/&nbsp;/gi," ").replace(/\s+/g," ").trim();
function activities(s){const a=s?.activities;return typeof a?.values==="function"?Array.from(a.values()):Object.values(a??{});}
function intrinsicName(name){
 const n=words(name).replace(/\s*\([^)]*\)\s*$/,"");
 return /^(?:(?:legendary|mythic|lair)\s+(?:action|resistance)s?|multiattack|unarmed\s+strike|(?:tail|tentacle|claw|bite|gore|horn|hoof|slam|fist|pseudopod|stinger|wing|beak|talon|tongue|proboscis|mandible|headbutt|ram|constrict|engulf|swallow|breath|eye\s+ray)s?(?:\s+(?:attack|swipe|sweep|slap|strike|lash|whip|sting|slam|crush|grapple|ray|blast|weapon))?)$/i.test(n);
}
export function physicalCorpseItem(item,{guaranteed=false}={}){
 if(!item||!PHYSICAL.has(item.type))return false;
 const s=item.system??{},f=item.flags??{},ts=f[ID]??{},mm=f.monsterMunch??{},ddb=f.ddbimporter??{};
 if(ts.professionAbility||ts.progressionSource||ts.progressionRank||ts.backgroundId||ddb.spellAttack===true||ddb.spellSave===true&&item.type==="weapon")return false;
 const type=norm(typeof s.type==="string"?s.type:s.type?.value??s.weaponType??s.equipmentType);
 if(["natural","unarmed","monster","monsterfeature","ability","action"].includes(type)||norm(s.identifier)==="unarmedstrike")return false;
 if(SPECIAL.has(norm(mm.type))||mm.actionCopy||SPECIAL.has(norm(s.activation?.type))||activities(s).some(a=>SPECIAL.has(norm(a?.activation?.type))))return false;
 const importedFeature=!!(mm.type||mm.fullName||mm.actionData||ddb.monsterFeature===true);
 if(item.type!=="weapon")return !importedFeature;
 if(intrinsicName(item.name)||intrinsicName(String(s.identifier??"").replace(/-/g," ")))return false;
 const base=String(s.type?.baseItem??s.baseItem??"").trim(),crafted=!!ts.craftedRecipe;
 // Copied attack descriptions and importer feature provenance are separate
 // signals from the simple/martial weapon category.
 if(/\b(?:makes?|uses?)\s+(?:one|an?|its|the)\s+(?:\w+\s+){0,4}attack\b/i.test(words(s.description?.value))&&!base)return false;
 if(importedFeature&&!base)return false;
 return !guaranteed||WEAPONS.has(type)&&!!(base||crafted);
}
export function validCorpseLootRow(row){return row?.kind==="currency"||row?.kind==="item"&&physicalCorpseItem(row.item,{guaranteed:row.guaranteed===true});}
export function sanitizeCorpseLoot(data){
 // Ground inventories and pending transfer receipts are not rewritten.
 if(!data||data.ground||data.pending||!Array.isArray(data.rows))return data;
 const rows=data.rows.filter(validCorpseLootRow);
 return rows.length===data.rows.length?data:{...data,rows};
}
