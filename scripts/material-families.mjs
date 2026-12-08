const TIERS=["common","uncommon","rare","epic","legendary","mythic"];
export const MATERIAL_FAMILIES={"edible":"Edible Materials","hide-fiber":"Hides & Fibers","skeletal":"Skeletal Materials","reagent":"Biological Reagents","essence":"Magical Essences","botanical":"Botanical Materials","metal":"Metals","gem":"Gemstones","mineral":"Minerals","crystal":"Magical Crystals","other":"Other Materials"};
const any=(tags,keys)=>keys.some(k=>tags.includes(k));
export function materialFamilies(m){
 const t=m?.tags??[],f=new Set((m?.families??[]).filter(k=>Object.hasOwn(MATERIAL_FAMILIES,k)));
 if(any(t,["food","edible","meat","fish","fruit","egg"]))f.add("edible");
 if(any(t,["hide","chitin","scale","fiber","fur","feather","silk","raw-hide"]))f.add("hide-fiber");
 if(any(t,["bone","fang","claw","horn","tusk"]))f.add("skeletal");
 if(any(t,["reagent","venom","organ","blood","bile","gland","gel"]))f.add("reagent");
 if(t.includes("essence"))f.add("essence");
 if(any(t,["herb","fungus","botanical","plant","sap","spore","root","seed","fruit"]))f.add("botanical");
 if(t.includes("metal"))f.add("metal");if(t.includes("gem"))f.add("gem");
 if(any(t,["mineral","fuel","salt","stone"]))f.add("mineral");
 if(t.includes("crystal"))f.add("crystal");
 if(!f.size)f.add("other");return [...f];
}
export function dragonDamage(name){
 const n=String(name??"");
 return /\b(black|copper)\b/i.test(n)?"acid":/\b(blue|bronze)\b/i.test(n)?"lightning":/\bgreen\b/i.test(n)?"poison":/\b(white|silver)\b/i.test(n)?"cold":/\b(red|gold|brass)\b/i.test(n)?"fire":/\b(amethyst|sapphire)\b/i.test(n)?"force":/\bemerald\b/i.test(n)?"psychic":/\btopaz\b/i.test(n)?"necrotic":/\bcrystal\b/i.test(n)?"radiant":null;
}
export function creatureAffinity(m){
 if(m.creatureType==="dragon")return dragonDamage(m.origin);
 const n=String(m.origin??"");
 if(/\b(spider|drider|scorpion|snake|serpent|wyvern)\b/i.test(n))return "poison";
 if(/\b(frost|ice|winter)\b/i.test(n))return "cold";if(/\b(fire|flame|magma)\b/i.test(n))return "fire";
 return ({aberration:"psychic",celestial:"radiant",fiend:"fire",ooze:"acid",undead:"necrotic",plant:"poison"})[m.creatureType]??null;
}
export function enrichMaterial(m){
 if(!m)return m;const families=materialFamilies(m),tier=Math.max(0,TIERS.indexOf(m.rarity),Number(m.potencyTier)||0),out={...m,families};
 if(m.customProperties)return out;
 if(!m.origin||!tier)return out;
 const props=[],damage=creatureAffinity(m),armorBonus=Math.min(3,Math.ceil(tier/3));
 const add=(use,kind,value,label)=>props.push({use,kind,value,label});
 if(families.includes("hide-fiber")){
  add("armor","armorBonus",armorBonus,"+"+armorBonus+" armor class");
  if(tier>=3&&damage)add("armor","resistance",damage,"Resistance to "+damage+" damage");
  else if(tier>=3)add("armor","saveBonus",1,"+1 to saving throws");
 }
 if(families.includes("skeletal")){
  add("weapon","weaponBonus",armorBonus,"+"+armorBonus+" to weapon attack and damage rolls");
  if(tier>=3&&damage)add("weapon","extraDamage",{type:damage,dice:tier>=5?"1d6":"1d4"},"Additional "+(tier>=5?"1d6":"1d4")+" "+damage+" damage");
  else if(tier>=3)add("weapon","criticalDamage",tier,"+"+tier+" damage on critical hits");
 }
 if(families.includes("reagent")||families.includes("botanical")){
  add("alchemy","potency",tier,"Reagent potency +"+tier);
  if(tier>=3&&damage)add("alchemy","affinity",damage,"Can imbue "+damage+" affinity");
  else if(tier>=3)add("alchemy","durationBonus",25,"+25% effect duration");
 }
 if(families.includes("essence")){
  add("enchanting","potency",tier,"Enchanting potency +"+tier);
  if(tier>=3)add("enchanting","affinity",damage??m.creatureType,"Affinity: "+(damage??m.creatureType));
 }
 if(!props.length&&!families.includes("edible"))add("crafting","potency",tier,"Material potency +"+tier);
 return {...out,craftProperties:props};
}
export function materialPropertyText(m){return (m?.craftProperties??[]).map(p=>p.use+": "+p.label).join("; ");}
export function filterCatalog(rows,{search="",family="",rarity=""}={}){
 const q=search.trim().toLowerCase();
 return rows.filter(r=>(!family||(r.families??[]).includes(family))&&(!rarity||r.rarity===rarity)&&(!q||[r.name,r.origin,...(r.tags??[]),...(r.families??[])].join(" ").toLowerCase().includes(q)));
}
