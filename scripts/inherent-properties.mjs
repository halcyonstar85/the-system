// Concrete material properties; use the same records for editor, descriptions and crafting.
const abilities={str:"Strength",dex:"Dexterity",con:"Constitution",int:"Intelligence",wis:"Wisdom",cha:"Charisma"};
const damage=["acid","bludgeoning","cold","fire","force","lightning","necrotic","piercing","poison","psychic","radiant","slashing","thunder"];
const rows={};
const add=(id,label,family,use,kind,min,max,def,timed=false,target=null)=>rows[id]={id,label,family,use,kind,min,max,def,timed,target};
add("food.hp","Cooking · Temporary HP","edible","food","hp",1,100,2);
add("food.speed","Cooking · Walking speed (ft)","edible","food","speed",5,60,5,true);
for(const [k,label] of Object.entries(abilities)){
 add("food.save."+k,"Cooking · "+label+" save bonus","edible","food","save:"+k,1,10,1,true);
 add("food.check."+k,"Cooking · "+label+" check bonus","edible","food","check:"+k,1,10,1,true);
 add("food.advantage."+k,"Cooking · Advantage on "+label+" saves","edible","food","advantage:"+k,1,1,1,true);
}
for(const k of damage){
 add("food.resist."+k,"Cooking · "+k+" resistance","edible","food","resist:"+k,1,1,1,true);
 add("armor.resist."+k,"Armor · "+k+" resistance","hide-fiber","armor","resistance",1,1,1,false,k);
}
for(const [k,label] of Object.entries(abilities))add("armor.save."+k,"Armor · "+label+" save bonus","hide-fiber","armor","save:"+k,1,3,1);
add("armor.ac","Armor · AC bonus","hide-fiber","armor","armorBonus",1,3,1);
add("weapon.bonus","Weapon · Attack and damage bonus","hide-fiber","weapon","weaponBonus",1,3,1);
add("alchemy.healing","Alchemy · Extra healing (d4s; manual)","reagent","alchemy","healingDice",1,5,1);
add("alchemy.dc","Alchemy · Save DC bonus (manual)","reagent","alchemy","saveDCBonus",1,5,1);
add("alchemy.duration","Alchemy · Effect duration increase (%) (manual)","reagent","alchemy","durationBonus",5,100,25);
add("enchanting.dc","Enchanting · Spell save DC bonus (manual)","essence","enchanting","spellDCBonus",1,3,1);
add("enchanting.duration","Enchanting · Effect duration increase (%) (manual)","essence","enchanting","durationBonus",5,100,25);
export const INHERENT_PROPERTIES=Object.freeze(rows);
const tier=r=>Math.max(0,["common","uncommon","rare","epic","legendary","mythic"].indexOf(r));
export function defaultProperties(rarity,families,type,ability="con"){
 const t=tier(rarity),out=[];if(!t)return out;
 if(families.includes("edible"))out.push({id:"food.save."+ability,value:t,minutes:60});
 if(families.includes("hide-fiber")){out.push({id:"armor.ac",value:Math.ceil(t/3)});if(type==="wood")out.push({id:"weapon.bonus",value:Math.ceil(t/3)});}
 if(families.includes("reagent"))out.push({id:"alchemy.healing",value:t});
 if(families.includes("essence"))out.push({id:"enchanting.dc",value:Math.ceil(t/2)});
 return out;
}
function numeric(v,def,min,max,label){const n=v==null||v===""?def:Number(v);if(!Number.isInteger(n)||n<min||n>max)throw Error(label+" must be "+min+(min===max?"":"–"+max)+".");return n;}
export function compileProperties(rarity,families,selection){
 const foodBonuses=[],craftProperties=[],properties=[],seen=new Set();
 if(rarity==="common")return {foodBonuses,craftProperties,properties};
 for(const item of selection??[]){
  if(!item.id)continue;const def=rows[item.id];if(!def)throw Error("Unknown inherent property.");if(!families.includes(def.family))throw Error(def.label+" requires the "+def.family+" material family.");
  if(seen.has(def.id))throw Error("Duplicate inherent property: "+def.label);seen.add(def.id);
  const value=numeric(item.value,def.def,def.min,def.max,def.label),minutes=def.timed?numeric(item.minutes,60,1,1440,"Duration"):undefined;
  const label=def.kind==="hp"?"+"+value+" temporary HP":def.kind==="speed"?"+"+value+" ft walking speed":def.kind.startsWith("save:")?"+"+value+" to "+abilities[def.kind.slice(5)]+" saving throws":def.kind.startsWith("check:")?"+"+value+" to "+abilities[def.kind.slice(6)]+" ability checks":def.kind.startsWith("advantage:")?"Advantage on "+abilities[def.kind.slice(10)]+" saving throws":def.kind.startsWith("resist:")?"Resistance to "+def.kind.slice(7)+" damage":def.kind==="resistance"?"Resistance to "+def.target+" damage":def.kind==="armorBonus"?"+"+value+" armor class":def.kind==="weaponBonus"?"+"+value+" to weapon attack and damage rolls":def.kind==="healingDice"?"+"+value+"d4 healing (manual)":def.kind==="durationBonus"?"+"+value+"% effect duration (manual)":def.kind==="spellDCBonus"?"+"+value+" spell save DC (manual)":"+"+value+" save DC (manual)";
  properties.push({id:def.id,value,...(minutes?{minutes}:{})});
  if(def.use==="food")foodBonuses.push({kind:def.kind,value,label,...(minutes?{minutes}:{})});
  else craftProperties.push({use:def.use,kind:def.kind,value:def.target??value,label,manual:["alchemy","enchanting"].includes(def.use)});
 }
 return {foodBonuses,craftProperties,properties};
}
export function existingProperties(node){
 if(!node)return {rows:[],legacy:[]};
 if(Array.isArray(node.settings?.properties))return {rows:node.settings.properties,legacy:node.settings.legacyProperties??[]};
 const found=[],legacy=[];
 for(const f of node.definition?.foodBonuses??[]){const def=Object.values(rows).find(r=>r.use==="food"&&r.kind===f.kind);if(def)found.push({id:def.id,value:f.value,...(f.minutes?{minutes:f.minutes}:{})});}
 for(const c of node.definition?.craftProperties??[]){const def=Object.values(rows).find(r=>r.use===c.use&&r.kind===c.kind&&(!r.target||r.target===c.value));if(def)found.push({id:def.id,value:def.target?1:c.value});else legacy.push(c);}
 return {rows:found,legacy};
}
export function applyInherentGear(data,category,materials){
 if(!["armor","weapon"].includes(category)||data.flags?.["the-system"]?.material)return;
 const props=(materials??[]).flatMap(m=>m?.craftProperties??[]).filter(p=>p.use===category);
 const sys=data.system??={},applied=[];
 const key=category==="armor"?"armorBonus":"weaponBonus",bonus=Math.max(0,...props.filter(p=>p.kind===key).map(p=>Math.min(3,Number(p.value)||0)));
 if(bonus){
  const target=category==="armor"?(sys.armor??={}):sys,old=Number(target.magicalBonus??0);
  if(Number.isFinite(old)&&old<bonus){target.magicalBonus=String(bonus);applied.push({kind:key,value:bonus,label:category==="armor"?"+"+bonus+" AC":"+"+bonus+" to attack and damage"});}
 }
 if(category==="armor")for(const value of new Set(props.filter(p=>p.kind==="resistance"&&damage.includes(p.value)).map(p=>p.value))){
  data.effects??=[];if(data.effects.some(e=>e.changes?.some(c=>c.key==="system.traits.dr.value"&&c.value===value)))continue;
  data.effects.push({name:"Inherent "+value+" resistance",img:"icons/svg/aura.svg",transfer:true,disabled:false,changes:[{key:"system.traits.dr.value",mode:2,value,priority:20}]});applied.push({kind:"resistance",value,label:"Resistance to "+value+" damage"});
 }
 // Multiple units of the same material do not multiply its property.
 if(category==="weapon"){
  const byType=new Map();
  for(const p of props.filter(p=>p.kind==="extraDamage")){
   const type=p.value?.type,match=/^(\d+)d(4|6|8|10|12)$/.exec(String(p.value?.dice??""));
   if(!damage.includes(type)||!match)continue;
   const number=Number(match[1]),denomination=Number(match[2]);if(number>10||number<1)continue;
   const old=byType.get(type);if(!old||number*(denomination+1)>old.number*(old.denomination+1))byType.set(type,{number,denomination});
  }
  const attacks=Object.values(sys.activities??{}).filter(a=>a.type==="attack");
  const existing=data.flags?.["the-system"]?.inheritedProperties??[];
  for(const [type,dice] of byType){
   if(existing.some(p=>p.kind==="extraDamage"&&p.value?.type===type))continue;
   for(const attack of attacks){attack.damage??={};attack.damage.parts??=[];attack.damage.parts.push({...dice,bonus:"",types:[type],custom:{enabled:false,formula:""},scaling:{mode:""}});}
   applied.push({kind:"extraDamage",value:{type,dice:dice.number+"d"+dice.denomination},label:"Additional "+dice.number+"d"+dice.denomination+" "+type+" damage"+(attacks.length?"":" (manual)")});
  }
  const critical=Math.max(0,...props.filter(p=>p.kind==="criticalDamage").map(p=>Number(p.value)||0));
  if(critical&&!existing.some(p=>p.kind==="criticalDamage"))applied.push({kind:"criticalDamage",value:critical,label:"+"+critical+" damage on critical hits (manual)"});
 }
 if(category==="armor"){
  const saves=Math.max(0,...props.filter(p=>p.kind==="saveBonus").map(p=>Number(p.value)||0));
  if(saves){data.effects??=[];if(!data.effects.some(e=>e.name==="Inherent saving throw bonus")){data.effects.push({name:"Inherent saving throw bonus",img:"icons/svg/aura.svg",transfer:true,disabled:false,changes:[{key:"system.rolls.ability.save.bonus",mode:2,value:String(saves),priority:20}]});applied.push({kind:"saveBonus",value:saves,label:"+"+saves+" to saving throws while equipped"});}}
 }
 // One ability at a time, such as a hide that gives +1 to Dexterity saves. The best material counts, they do not add up.
 if(category==="armor")for(const [k,label] of Object.entries(abilities)){
  const bonus=Math.min(3,Math.max(0,...props.filter(p=>p.kind==="save:"+k).map(p=>Number(p.value)||0))),name="Inherent "+label+" save bonus";
  if(!bonus)continue;data.effects??=[];if(data.effects.some(e=>e.name===name))continue;
  data.effects.push({name,img:"icons/svg/aura.svg",transfer:true,disabled:false,changes:[{key:"system.abilities."+k+".save.roll.bonus",mode:2,value:String(bonus),priority:20}]});applied.push({kind:"save:"+k,value:bonus,label:"+"+bonus+" to "+label+" saving throws while equipped"});
 }
 if(!applied.length)return;
 sys.properties=[...new Set([...(sys.properties??[]),"mgc"])];sys.equipped=false;data.flags??={};data.flags["the-system"]??={};data.flags["the-system"].inheritedProperties=[...(data.flags["the-system"].inheritedProperties??[]),...applied];
 sys.description??={};sys.description.value=(sys.description.value??"")+"<hr><p><strong>Inherent Properties:</strong> "+applied.map(p=>p.label).join("; ")+"</p>";
}
