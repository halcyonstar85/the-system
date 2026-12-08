// Normalize index metadata without loading entire compendium documents.
const label=s=>String(s??"").replace(/([a-z])([A-Z])/g,"$1 $2").replace(/[-_]/g," ").replace(/\b\w/g,c=>c.toUpperCase());
const rarityOrder={common:0,uncommon:1,rare:2,veryrare:3,epic:3,legendary:4,artifact:5,mythic:5};
export function parseCR(v){
 if(v&&typeof v==="object")v=v.value??v.rating??v.cr;
 if(v==null||String(v).trim()==="")return null;
 const raw=String(v).trim().replace(/^CR\s*:?\s*/i,"").replace("⅛","1/8").replace("¼","1/4").replace("½","1/2").replace("¾","3/4");
 const f=raw.match(/^(\d+)\s*\/\s*(\d+)$/),n=f?Number(f[1])/Number(f[2]):Number(raw);
 return Number.isFinite(n)&&n>=0?n:null;
}
export function crLabel(n){return n==null?"—":({0.125:"1/8",0.25:"1/4",0.5:"1/2",0.75:"3/4"})[n]??String(n);}
function typeValue(v){return String(typeof v==="object"&&v!==null?(v.value==="custom"?v.custom:v.value||v.custom||v.type||""):v??"").trim();}
export function entryMetadata(entry,kind){
 const s=entry.system??{},flags=entry.flags?.["the-system"]??{},material=flags.materialDefinition??{},rawRarity=String(material.rarity??flags.rewardTier??flags.consumable?.tier??entry["flags.the-system.materialDefinition.rarity"]??entry["flags.the-system.rewardTier"]??entry["flags.the-system.consumable.tier"]??s.rarity??entry["system.rarity"]??"").trim(),rarityKey=rawRarity.toLowerCase().replace(/[\s_-]/g,"");
 const creature=kind==="Actor"&&entry.type==="npc",type=(creature?typeValue(s.details?.type??{value:entry["system.details.type.value"],custom:entry["system.details.type.custom"]})||"npc":typeValue(entry.type))||"unknown";
 const cr=kind==="Actor"?(creature?parseCR(s.details?.cr??entry["system.details.cr"]):null):parseCR(material.cr??entry["flags.the-system.materialDefinition.cr"]??material.materialLevel??entry["flags.the-system.materialDefinition.materialLevel"]);
 return {id:entry._id??entry.id,name:String(entry.name??""),type:type.toLowerCase(),typeLabel:label(type),rarity:rarityKey,rarityLabel:rarityKey==="veryrare"?"Very Rare":label(rawRarity),rarityRank:rarityOrder[rarityKey]??null,cr};
}
export function matchesFilters(e,filter){
 return (!filter.type||e.type===filter.type)&&(!filter.rarity||e.rarity===filter.rarity)&&(!filter.cr||e.cr!==null&&e.cr===Number(filter.cr));
}
export function compareEntries(a,b,sort){
 const tie=()=>a.name.localeCompare(b.name,undefined,{numeric:true,sensitivity:"base"});
 if(sort==="type")return a.typeLabel.localeCompare(b.typeLabel)||tie();
 if(sort==="name-desc")return -tie();
 if(sort==="name")return tie();
 const key=sort.startsWith("rarity")?"rarityRank":sort.startsWith("cr")?"cr":null;
 if(!key)return 0;
 if(a[key]===null||b[key]===null)return a[key]===b[key]?tie():a[key]===null?1:-1;
 return (sort.endsWith("-desc")?-1:1)*(a[key]-b[key])||tie();
}
export function filterChoices(entries,key){
 const choices=new Map();
 for(const e of entries){const value=e[key];if(value==null||value==="")continue;choices.set(String(value),key==="cr"?crLabel(value):e[key+"Label"]);}
 return [...choices].sort((a,b)=>key==="cr"?Number(a[0])-Number(b[0]):key==="rarity"?(rarityOrder[a[0]]??99)-(rarityOrder[b[0]]??99)||a[1].localeCompare(b[1]):a[1].localeCompare(b[1]));
}
