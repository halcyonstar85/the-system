// Compatible inherent magic. Apply only to the crafted item's own effects,
// never to the character's unrelated spells or abilities. Explicit manual
// adjustments are recorded when there is no native activity field.
const ID="the-system";
const numeric=(rows,kind,cap)=>Math.max(0,...rows.filter(p=>p.kind===kind).map(p=>Math.min(cap,Math.max(0,Number(p.value)||0))));
const unique=a=>[...new Set(a)];
const stable=v=>Array.isArray(v)?v.map(stable):v&&typeof v==="object"?Object.fromEntries(Object.keys(v).sort().map(k=>[k,stable(v[k])])):v;
export function magicProperties(materials,profession){
 const rows=(materials??[]).flatMap(m=>m?.craftProperties??[]).filter(p=>p.use===profession);
 const kinds=["potency","healingDice","saveDCBonus","spellDCBonus","durationBonus"];
 const values=kinds.flatMap(kind=>{const cap=kind==="durationBonus"?100:kind==="potency"?5:kind==="spellDCBonus"?3:5,v=numeric(rows,kind,cap);return v?[{use:profession,kind,value:v}]:[];});
 for(const value of unique(rows.filter(p=>p.kind==="affinity"&&typeof p.value==="string").map(p=>p.value)).sort())values.push({use:profession,kind:"affinity",value});
 return values;
}
export function enchantedStock(recipe,base,inputs){
 if(recipe.profession!=="enchanting"||!recipe.output?.material||!base?.rune)return null;
 const props=magicProperties(inputs,"enchanting");if(!props.length)return null;
 const key=JSON.stringify(stable(props)),id=recipe.output.material;
 // Stable identity prevents different imbued rune stock from merging.
 const encode=encodeURIComponent(key).replaceAll(".","%2E");
 return {id:"imbued~"+id+"~"+encode,definition:{...base,baseId:id,customProperties:true,craftProperties:props.map(p=>({...p,label:p.kind==="affinity"?"Affinity: "+p.value:p.kind==="potency"?"Enchanting potency +"+p.value:p.kind==="spellDCBonus"?"+"+p.value+" to this rune's effect save DC":"+"+p.value+"% effect duration"}))}};
}
export function runePropertyKey(material){return JSON.stringify(stable(magicProperties([material],"enchanting")));}
function append(data,scope,entries){
 if(!entries.length)return;
 const f=(data.flags??={})[ID]??=((data.flags??={})[ID]={});
 f.inheritedMagic??=[];
 if(f.inheritedMagic.some(x=>x.scope===scope))return;
 f.inheritedMagic.push({scope,entries});
 const sys=data.system??={};sys.description??={};
 sys.description.value=(sys.description.value??"")+"<hr><p><strong>Inherent "+(scope==="alchemy"?"Reagent":scope==="enchanting"?"Essence":scope)+" Properties:</strong> "+entries.map(e=>e.label).join("; ")+"</p>";
}
export function applyInherentMagic(data,profession,materials,{scope=profession,description=null,restorative=false,runeSeconds=0}={}){
 if(!["alchemy","enchanting"].includes(profession)||data.flags?.[ID]?.material)return [];
 if(data.flags?.[ID]?.inheritedMagic?.some(x=>x.scope===scope))return [];
 const props=magicProperties(materials,profession);if(!props.length)return [];
 const sys=data.system??={},desc=String(description??sys.description?.value??""),activities=Object.values(sys.activities??{}),entries=[];
 const potency=numeric(props,"potency",5);
 const heal=profession==="alchemy"?numeric(props,"healingDice",5):0;
 const healing=profession==="alchemy"&&(activities.some(a=>a.type==="heal")||/restores?\s+[^.<]*hit points/i.test(desc)||/potion of (?:greater |superior |supreme )?healing/i.test(data.name??""));
 if(healing&&(heal||potency)){
  const n=heal||0,flat=potency||0,formula=[n?n+"d4":"",flat?String(flat):""].filter(Boolean).join(" + ");
  let automatic=0;
  for(const a of activities.filter(a=>a.type==="heal"&&a.healing&&typeof a.healing==="object")){
   const h=a.healing;if(h.custom?.enabled){h.custom.formula="("+h.custom.formula+") + "+formula;automatic++;}
   else if(Object.hasOwn(h,"bonus")){h.bonus=[h.bonus,formula].filter(v=>v&&v!=="0").join(" + ");automatic++;}
  }
  entries.push({kind:"healingBonus",dice:n,flat,manual:automatic===0,label:"Restores an additional "+formula+" HP"+(automatic?"":" (apply on use)")});
 }
 const hasSave=activities.some(a=>a.type==="save")||/\bDC\s*\d+\b/i.test(desc);
 const dc=hasSave?Math.max(numeric(props,profession==="alchemy"?"saveDCBonus":"spellDCBonus",profession==="alchemy"?5:3),Math.min(2,Math.floor(potency/2))):0;
 if(dc)entries.push({kind:"saveDCBonus",value:dc,manual:true,label:"Increase only this "+(scope===profession?"item's": "rune's")+" effect saving throw DC by "+dc+" (apply when resolving its effect)"});
 const timed=runeSeconds>0||/\b(?:\d+|one|two|three|four|five|ten|an?)\s*(?:rounds?|minutes?|hours?|days?)\b/i.test(desc);
 const duration=timed?Math.max(numeric(props,"durationBonus",100),Math.min(25,potency*5)):0;
 if(duration){
  const automated=runeSeconds>0&&data.flags?.[ID]?.consumable?.kind==="rune";
  if(automated){data.flags[ID].inherentRuneDuration=1+duration/100;}
  entries.push({kind:"durationBonus",value:duration,manual:!automated,label:"This effect lasts "+duration+"% longer"+(automated?"":" (apply to its stated duration)")});
 }
 const affinities=props.filter(p=>p.kind==="affinity").map(p=>p.value);
 // Resistance elixirs explicitly allow choosing a damage type. The selected
 // compatible reagent fixes that choice; no new damage is added to other items.
 if(profession==="alchemy"&&/Elemental Resistance Elixir/i.test(data.name??"")){
  const affinity=affinities.find(v=>["acid","cold","fire","lightning","thunder"].includes(v));
  if(affinity)entries.push({kind:"affinity",value:affinity,manual:true,label:"Its resistance is fixed to "+affinity+" damage"});
 }
 append(data,scope,entries);return entries;
}
