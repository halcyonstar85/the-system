const ID="the-system",PACK="io-wsd-fishing.io-wsd-fishing-equipment";
export const BASIC_KITS=["Fishing Tackle","Ice Fishing Tackle","Gravity Fishing Tackle","Obsidian Fishing Tackle","Desert Fishing Tackle"];
const idOf=i=>i?.id??i?._id;
const normal=s=>String(s??"").trim().toLowerCase();
const valid=i=>i&&Number(i.system?.quantity??1)>0&&i.system?.identified!==false;
export function fishingGear(i){
 if(!valid(i)||!["equipment","container","tool"].includes(i.type))return null;
 const f=i.flags?.[ID]?.fishingGear,raw=String(f?.name??i.name??"").replace(/^Masterwork /i,"");
 const match=raw.match(/^(.*?)(?:,? \+([123]))?$/),name=match?.[1],bonus=Number(match?.[2]??0);
 if(!BASIC_KITS.includes(name)&&name!=="Frost Rod")return null;
 return {id:idOf(i),name:i.name,family:name,bonus, frost:name==="Frost Rod",attuned:i.system.attunement!=="required"||i.system.attuned===true,charges:Math.max(0,Number(i.system.uses?.max??0)-Number(i.system.uses?.spent??0)),img:i.img};
}
export function defaultTackle(environment,location=""){
 if(environment==="arctic")return "Ice Fishing Tackle";
 if(environment==="deep-ocean")return "Gravity Fishing Tackle";
 if(environment==="hells")return "Obsidian Fishing Tackle";
 if(environment==="desert"&&/dune|quicksand/i.test(location))return "Desert Fishing Tackle";
 return "";
}
export function suitableGear(g,required=""){
 if(!g||!g.attuned)return false;
 return !required||required==="Fishing Tackle"||g.family===required;
}
export function resolveFishingGear(items,id,ability,required=""){
 if(ability==="str"&&!required)return null;
 if(ability==="str"&&required)throw Error("This location requires "+required+"; use a rod-based fishing style.");
 const g=fishingGear([...items].find(i=>idOf(i)===id));
 if(!suitableGear(g,required))throw Error(required?"Select "+required+" for this location.":"Select an owned fishing tackle set or attuned fishing rod.");
 return g;
}
const envAlias={coast:"coasts",mountain:"mountains",wetland:"wetlands",hell:"hells", "deep ocean":"deep-ocean"};
export function fishingBait(i,environment){
 if(!valid(i))return null;
 const f=i.flags?.[ID],name=String(i.name??"");
 if(f?.material==="bait"||f?.materialDefinition?.baseId==="bait")return {id:idOf(i),name,table:0,check:f.materialDefinition?.masterwork?1:0};
 if(i.type!=="consumable")return null;
 const m=name.match(/^(.+?) Fishing Bait$/i);if(!m)return null;
 const raw=normal(m[1]),area=envAlias[raw]??raw;
 return {id:idOf(i),name,table:area===environment?10:0,check:0};
}
export function fishingGearRecipes(){
 const recipes={};
 const add=(name,rank,ingredients,rarity,type,custom=false)=>{
  const id="fishing-gear-"+name.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/-$/,"");
  const img="icons/tools/fishing/rod-wood-blue-tan.webp";
  const output=custom?{name,type,img,system:{quantity:1,rarity,description:{value:"<p>Reinforced tackle for fishing in sand and quicksand.</p>"},price:{value:100,denomination:"gp"},weight:{value:5,units:"lb"},type:{value:"trinket"}}}:{name,type,img,system:{rarity}};
  recipes[id]={name,rank,profession:"blacksmithing",ingredients,minutes:10+rank*5,output,fishingGear:true,...(custom?{directOutput:true}:{fishingLookup:name}),...(rank>=6?{source:"trainer"}:{})};
 };
 for(const [family,rank,base,type] of [
  ["Fishing Tackle",1,{wood:2,metal:1,thread:2}, "container"],
  ["Ice Fishing Tackle",3,{wood:2,metal:3,cloth:2,thread:2},"equipment"],
  ["Gravity Fishing Tackle",5,{alloy:3,crystal:2,thread:2,"tag:fish":2},"equipment"],
  ["Obsidian Fishing Tackle",5,{alloy:3,infernal:2,crystal:1,thread:2},"equipment"]
 ]){
  add(family,rank,base,rank===1?"common":rank===3?"uncommon":"rare",type);
  for(let bonus=1;bonus<=3;bonus++){
   const tier=["","uncommon","rare","veryRare"][bonus],rr=Math.min(10,rank+bonus*2);
   const ingredients={...base,"tag:fish":2*bonus,["tag:forge-metal:"+["","uncommon","rare","epic"][bonus]]:bonus+1};
   if(bonus>=2)ingredients.crystal=(ingredients.crystal??0)+bonus;
   add(family+" +"+bonus,rr,ingredients,family==="Fishing Tackle"&&bonus===1?"rare":tier,type);
  }
 }
 add("Desert Fishing Tackle",3,{wood:2,alloy:2,thread:3,cloth:2},"uncommon","equipment",true);
 add("Frost Rod",5,{wood:2,alloy:2,crystal:2,"tag:fish:uncommon":2},"rare","equipment");
 return recipes;
}
export async function purchasedGearData(name){
 const pack=game.packs.get(PACK);if(!game.modules.get("io-wsd-fishing")?.active||!pack)throw Error("Activate the purchased fishing module to craft this equipment.");
 const index=await pack.getIndex(),row=[...index].find(i=>i.name===name);if(!row)throw Error("Fishing equipment missing from the installed compendium: "+name);
 const doc=await pack.getDocument(row._id??row.id);if(!doc)throw Error("Fishing equipment unavailable: "+name);
 const data=doc.toObject();for(const k of ["_id","_stats","folder","ownership","sort"])delete data[k];return data;
}


// Tackle supplies the environmental capability and check bonus. An optional
// special rod replaces the visual and supplies its own special ability.
export function fishingTackle(item){const g=fishingGear(item);return g&&!g.frost?g:null;}
export function fishingSpecialRod(item){const g=fishingGear(item);return g?.frost?g:null;}
export function fishingLoadout(items,stored={}){
 const inventory=[...items],find=id=>inventory.find(i=>idOf(i)===id);
 const legacy=fishingGear(find(stored?.gear));
 return {
  tackle:fishingTackle(find(stored?.tackle??(legacy&&!legacy.frost?legacy.id:"")))?.id??"",
  rod:fishingSpecialRod(find(stored?.rod??(legacy?.frost?legacy.id:"")))?.id??"",
  bait:fishingBait(find(stored?.bait),"")?.id??""
 };
}
export function resolveFishingLoadout(items,selection={},ability="wis",required=""){
 const inventory=[...items],find=id=>inventory.find(i=>idOf(i)===id);
 const tackle=selection.tackle?fishingTackle(find(selection.tackle)):null;
 const rod=selection.rod?fishingSpecialRod(find(selection.rod)):null;
 if(selection.tackle&&(!tackle||!tackle.attuned))throw Error("Selected fishing tackle is unavailable.");
 if(selection.rod&&(!rod||!rod.attuned))throw Error("Selected special rod is unavailable or not attuned.");
 if(ability==="str"){
  if(required)throw Error("This location requires "+required+"; use a rod-based fishing style.");
  return {tackle:null,rod:null,visual:null};
 }
 if(!suitableGear(tackle,required))throw Error(required?"Equip "+required+" for this location.":"Equip an owned fishing tackle set before casting.");
 return {tackle,rod,visual:rod??tackle};
}
