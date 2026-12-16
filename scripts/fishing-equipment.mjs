import {GIZZARD_BAIT_ID,GIZZARD_BAIT_BONUS} from "./gizzard-bait.mjs";
import {tinkerVisual} from "./tinker-fishing-motion.mjs";
import {caughtBeastBait} from "./caught-beast-bait.mjs";
const ID="the-system",PACK="io-wsd-fishing.io-wsd-fishing-equipment";
export const BASIC_KITS=["Fishing Tackle","Ice Fishing Tackle","Gravity Fishing Tackle","Obsidian Fishing Tackle","Desert Fishing Tackle"];
const idOf=i=>i?.id??i?._id;
const normal=s=>String(s??"").trim().toLowerCase();
const valid=i=>i&&Number(i.system?.quantity??1)>0&&i.system?.identified!==false;
export const TACKLE_BOX_ART="icons/tools/fishing/rod-wood-blue-tan.webp";
const REPLACED_BAG_ART="modules/the-system/assets/bags/fishing.webp";
export function tackleBoxArtwork(item,source=null){
 const old=item?.img,original=source?.img;
 return old&&old!==REPLACED_BAG_ART&&old!=="icons/svg/item-bag.svg"?old:original&&original!==REPLACED_BAG_ART?original:TACKLE_BOX_ART;
}
const replacedDescription=html=>/^<p>\d+ inventory slots\. Fishing storage for catches and bait\. Equip as a profession bag in the inventory to fish\./.test(String(html??""));
export function tackleNeedsSource(item){
 return !!fishingTackle(item)&&(item.img===REPLACED_BAG_ART||replacedDescription(item.system?.description?.value));
}
export async function originalTackleSource(item){
 if(!tackleNeedsSource(item))return null;
 const g=fishingTackle(item);
 if(!g||g.family==="Desert Fishing Tackle")return null;
 try{
  const pack=globalThis.game?.packs?.get(PACK);if(!pack)return null;
  const index=await pack.getIndex(),name=g.family+(g.bonus?" +"+g.bonus:"");
  const row=Array.from(index).find(x=>legacyTackleName(x.name).replace(/, (?=\+)/," ")===name);
  if(!row)return null;
  const doc=await pack.getDocument(row._id??row.id);
  return doc?.toObject?.()??doc??null;
 }catch(e){console.warn(ID,"Original tackle source unavailable",item.name,e);return null;}
}
const TACKLE_TIERS=["common","uncommon","rare","veryRare","legendary","artifact"];
const legacyTackleName=s=>String(s??"").replace(/\bTackle Box\b/i,"Fishing Tackle");
export function tackleBoxName(s){return String(s??"").replace(/\bFishing Tackle\b/i,"Tackle Box");}
export function tackleBoxCapacity(i){
 const s=i?.system??{},f=i?.flags?.[ID]??{},r=s.rarities?.first?.()??(s.rarities instanceof Set?[...s.rarities][0]:Array.isArray(s.rarities)?s.rarities[0]:undefined)??s.rarity??f.inventoryBag?.tier??"common";
 const tier=({epic:"veryRare",mythic:"artifact",veryrare:"veryRare"})[r]??r;
 return 12+2*Math.max(0,TACKLE_TIERS.indexOf(tier));
}
// The former Angler's Tackle Bag was a loot document. Actual tackle uses
// equipment/container/tool documents. Restore the old bags without granting
// tackle functionality or changing their document IDs and stored contents.
export function isFishingStorageBag(i){
 const f=i?.flags?.[ID];
 return !!(f?.inventoryBag?.profession==="fishing"&&(i.type==="loot"||/^inventory-bag-.*-fishing$/.test(f.craftedRecipe??"")||f.inventoryBag.storageOnly===true));
}
export function fishingStorageBagData(data){
 if(!isFishingStorageBag(data))return data;
 const f={...data.flags[ID]},rank=Math.max(0,(tackleBoxCapacity(data)-12)/2),label=["Common","Uncommon","Rare","Epic","Legendary","Mythic"][rank];
 delete f.fishingGear;
 f.inventoryBag={...f.inventoryBag,storageOnly:true};
 const wasConverted=!!data.flags[ID].fishingGear||/\bTackle Box\b/i.test(data.name);
 const name=wasConverted?label+" Angler's Tackle Bag":data.name;
 const system={...data.system,description:{...data.system?.description,value:"<p>"+tackleBoxCapacity(data)+" inventory slots. Storage for fishing catches, bait, tools and consumables. Equip in an additional bag slot. This bag does not replace a Tackle Box or grant fishing bonuses.</p>"}};
 return {...data,name,img:REPLACED_BAG_ART,system,flags:{...data.flags,[ID]:f}};
}
export function fishingGear(i){
 if(!valid(i)||isFishingStorageBag(i)||!["equipment","container","tool","loot"].includes(i.type))return null;
 const flags=i.flags?.[ID]??{},f=flags.fishingGear;
 if(i.type==="loot"&&!f)return null;
 const raw=legacyTackleName(f?.name??i.name).replace(/^Masterwork /i,"");
 const match=raw.match(/^(.*?)(?:,? \+([123]))?$/),name=match?.[1],bonus=Number(match?.[2]??0);
 if(!BASIC_KITS.includes(name)&&name!=="Frost Rod")return null;
 return {id:idOf(i),name:i.name,family:name,bonus, frost:name==="Frost Rod",attuned:i.system.attunement!=="required"||i.system.attuned===true,charges:Math.max(0,Number(i.system.uses?.max??0)-Number(i.system.uses?.spent??0)),img:i.img};
}
// Self-contained baseline gear for vendors without a usable compendium source.
// Converts only functional tackle or the former fishing profession bag.
 // Keep its original type, ID, rarity, price and specialized environment.
export function tackleBoxData(data,source=null){
 if(isFishingStorageBag(data))return fishingStorageBagData(data);
 const g=fishingTackle(data);if(!g)return data;
 const f=data.flags?.[ID]??{},oldBag=f.inventoryBag?.profession==="fishing",already=!!f.fishingGear&&oldBag;
 const name=already&&!namedFishingTackle(data)&&!/Angler's Tackle Bag/i.test(data.name)?data.name:
  oldBag&&!f.fishingGear?(data.name.match(/^(Uncommon|Rare|Epic|Legendary|Mythic) /)?.[0]??"")+tackleBoxName(g.family)+(g.bonus?" +"+g.bonus:""):tackleBoxName(data.name);
 const system={...data.system};if("equipped" in system)system.equipped=false;
 const rarity=system.rarities?.first?.()??(system.rarities instanceof Set?[...system.rarities][0]:Array.isArray(system.rarities)?system.rarities[0]:undefined)??system.rarity??f.inventoryBag?.tier??"common";
 const flags={...data.flags,[ID]:{...f,fishingGear:{...f.fishingGear,name:g.family+(g.bonus?" +"+g.bonus:"")},inventoryBag:{...f.inventoryBag,tier:rarity,profession:"fishing"}}};
 const box={...data,name,img:tackleBoxArtwork(data,source),system,flags};
 const capacity=tackleBoxCapacity(box);
 // Keep the original tackle description and append storage instructions. Only
 // replace the generic text written by the previous migration.
 let description=String(system.description?.value??"");
 if(replacedDescription(description))description=String(source?.system?.description?.value??"");
 if(!description)description=g.family==="Desert Fishing Tackle"?"<p>Reinforced tackle for fishing in sand and quicksand.</p>":"<p>Fishing tackle with rod, line, hooks and floats. "+(g.bonus?"+"+g.bonus+" to fishing checks. ":"No bonus to fishing checks. ")+(g.family==="Fishing Tackle"?"":"Supports "+tackleBoxName(g.family).replace(" Tackle Box","")+" fishing environments.")+"</p>";
 description=description.replace(/<p data-ts-tackle-storage="true">[\s\S]*?<\/p>/g,"").replace(/Equip in the Fishing profession Tackle slot to fish\./gi,"").replace(/\b(?:Common|Uncommon|Rare|Epic|Legendary|Mythic)?\s*Angler's Tackle Bag\b/gi,"Tackle Box");
 system.description={...system.description,value:description+'<p data-ts-tackle-storage="true">'+capacity+' inventory slots for fishing catches, bait, tools and consumables. Equip this Tackle Box in an inventory bag slot to use its fishing benefits.</p>'};
 return box;
}
export function basicFishingTackleItem(){
 return tackleBoxData({name:"Fishing Tackle",type:"equipment",img:TACKLE_BOX_ART,system:{quantity:1,source:{rules:"2014"},rarity:"common",type:{value:"trinket"},price:{value:1,denomination:"gp"},weight:{value:4,units:"lb"}},flags:{[ID]:{fishingGear:{name:"Fishing Tackle"}}}});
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
 return !required||legacyTackleName(required)==="Fishing Tackle"||g.family===legacyTackleName(required);
}
export function resolveFishingGear(items,id,ability,required=""){
 if(ability==="str"&&!required)return null;
 if(ability==="str"&&required)throw Error("This location requires "+required+"; use a rod-based fishing style.");
 const g=fishingGear([...items].find(i=>idOf(i)===id));
 if(!suitableGear(g,required))throw Error(required?"Select "+required+" for this location.":"Select an owned fishing tackle set or attuned fishing rod.");
 return g;
}
const envAlias={coast:"coasts",mountain:"mountains",wetland:"wetlands",hell:"hells", "deep ocean":"deep-ocean"};
export const FLY_DURABILITY=10;
export const ARTIFICIAL_FLIES=[{"id":"fly","name":"Fly"},{"id":"butterfly","name":"Butterfly"},{"id":"dragonfly","name":"Dragonfly"},{"id":"moth","name":"Moth"},{"id":"beetle","name":"Beetle"}];
export function artificialFlyItems(){
 return ARTIFICIAL_FLIES.map(({id,name})=>({name:"Artificial "+name+" Fishing Bait",type:"consumable",img:"modules/the-system/assets/professions/artificial-flies/"+id+".svg",system:{quantity:1,source:{rules:"2014"},rarity:"common",type:{value:"other"},price:{value:5,denomination:"sp"},weight:{value:0,units:"lb"},uses:{max:String(FLY_DURABILITY),spent:0,autoDestroy:false},description:{value:"<p>A reusable artificial "+name.toLowerCase()+" lure. Fly Fishing only. "+FLY_DURABILITY+" durability; lose one whenever normal bait would be consumed. At zero the lure breaks. All artificial insect patterns have identical effects.</p>"}},flags:{[ID]:{artificialFly:id}}}));
}
export const TINKER_BAIT=[
 {id:"blast",name:"Tinker Fishing Charge",price:5,grade:0,description:"A fantastical tethered fishing charge. Toss it toward the fishing spot and trigger a theatrical splash when retrieving the cast."},
 {id:"drone",name:"Tinker Fishing Automaton",price:5,grade:0,description:"A tiny hovering automaton with articulated claws. Send it to the fishing spot and recall it after the attempt."}
];
export function tinkerBaitItems(){
 return TINKER_BAIT.map(({id,name,price,description})=>({name,type:"consumable",img:"modules/the-system/assets/professions/tinker-bait/"+id+".svg",system:{quantity:1,source:{rules:"2014"},rarities:["common"],type:{value:"other"},price:{value:price,denomination:"sp"},weight:{value:0,units:"lb"},description:{value:"<p>"+description+"</p><p>Tinker Fishing only. Replaces the rod visually; normal tackle requirements, fishing checks and bait consumption still apply. No combat effect or additional fishing bonus.</p>"}},flags:{[ID]:{tinkerBait:id}}}));
}
export function flyDurability(i){return Math.max(0,Math.min(FLY_DURABILITY,FLY_DURABILITY-(Number(i?.system?.uses?.spent)||0)));}
export function spendFishingBait(tx,item){
 if(!item.flags?.[ID]?.artificialFly){tx.take(item,1);return "";}
 const remaining=flyDurability(item)-1;
 if(remaining<=0){if(Number(item.system.quantity)>1){tx.take(item,1);item.system.uses.spent=0;tx.touch(item);}else tx.take(item,1);return item.name+" broke.";}
 item.system.uses??={max:String(FLY_DURABILITY),autoDestroy:false};item.system.uses.spent=FLY_DURABILITY-remaining;tx.touch(item);
 return item.name+" · "+remaining+"/"+FLY_DURABILITY+" durability";
}
export function fishingBait(i,environment,ability=null){
 if(!valid(i))return null;
 const f=i.flags?.[ID],name=String(i.name??"");
 if(f?.tinkerBait){const visual=tinkerVisual("int",f.tinkerBait);return visual&&(ability===null||ability==="int")?{id:idOf(i),name,table:0,check:0,tinker:visual,requiredStyle:"Tinker Fishing"}:null;}
 const beast=caughtBeastBait(i);if(beast)return beast;
 if(f?.artificialFly){const durability=flyDurability(i);return durability>0&&(ability===null||ability==="dex")?{id:idOf(i),name,table:0,check:0,artificial:true,durability,maxDurability:FLY_DURABILITY}:null;}
 if(f?.material===GIZZARD_BAIT_ID)return {id:idOf(i),name,table:0,check:GIZZARD_BAIT_BONUS};
 if(f?.material==="bait"||f?.materialDefinition?.baseId==="bait")return {id:idOf(i),name,table:0,check:f.materialDefinition?.masterwork?1:0};
 if(i.type!=="consumable")return null;
 const m=name.match(/^(?:(.+?) )?Fishing Bait$/i);if(!m)return null;
 const raw=normal(m[1]),area=envAlias[raw]??raw;
 return {id:idOf(i),name,table:area===environment?10:0,check:0};
}
export function fishingGearRecipes(){
 const recipes={};
 const add=(name,rank,ingredients,rarity,type,custom=false)=>{
  const id="fishing-gear-"+name.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/-$/,"");
  const img="icons/tools/fishing/rod-wood-blue-tan.webp";
  const output=custom?{name,type,img,system:{quantity:1,rarity,description:{value:"<p>Reinforced tackle for fishing in sand and quicksand.</p>"},price:{value:100,denomination:"gp"},weight:{value:5,units:"lb"},type:{value:"trinket"}}}:{name,type,img,system:{rarity}};
  const isBox=name!=="Frost Rod",shown=isBox?tackleBoxName(name):name;
  recipes[id]={name:shown,rank,profession:"blacksmithing",ingredients,minutes:10+rank*5,output:isBox?{...output,name:shown}:output,fishingGear:true,...(isBox?{inventoryBag:true}:{}),...(custom?{directOutput:true}:{fishingLookup:name}),...(rank>=6?{source:"trainer"}:{})};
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
 const active=inventory.filter(i=>i.flags?.[ID]?.inventoryBagEquipped&&fishingTackle(i)).sort((a,b)=>(a.flags[ID].inventoryBagSlot??99)-(b.flags[ID].inventoryBagSlot??99));
 return {
  tackle:fishingTackle(active[0])?.id??"",
  rod:fishingSpecialRod(find(stored?.rod??(legacy?.frost?legacy.id:"")))?.id??"",
  bait:fishingBait(find(stored?.bait),"")?.id??""
 };
}
export function resolveFishingLoadout(items,selection={},ability="wis",required=""){
 const inventory=[...items],find=id=>inventory.find(i=>idOf(i)===id);
 const active=fishingLoadout(inventory).tackle;
 const tackle=active?fishingTackle(find(active)):null;
 if(selection.tackle&&selection.tackle!==active)throw Error("Equip that Tackle Box in an inventory bag slot first.");
 const rod=selection.rod?fishingSpecialRod(find(selection.rod)):null;
 if(selection.tackle&&(!tackle||!tackle.attuned))throw Error("Selected fishing tackle is unavailable.");
 if(selection.rod&&(!rod||!rod.attuned))throw Error("Selected special rod is unavailable or not attuned.");
 if(ability==="str"){
  if(required)throw Error("This location requires "+required+"; use a rod-based fishing style.");
  return {tackle:null,rod:null,visual:null};
 }
 if(!suitableGear(tackle,required))throw Error(required?"Equip "+tackleBoxName(required)+" in the inventory for this location.":"Equip a Tackle Box in the inventory before casting.");
 return {tackle,rod,visual:rod??tackle};
}

// Ordinary PHB fishing tackle is a loot item, not a profession tool.
export function namedFishingTackle(item){
 return /^(?:Masterwork )?(?:(?:Common|Uncommon|Rare|Epic|Legendary|Mythic) )?(?:(?:Ice|Gravity|Obsidian|Desert) )?(?:Fishing Tackle|Tackle Box)(?:,? \+[123])?$/i.test(String(item?.name??"").trim());
}
export function ordinaryFishingTackle(item){
 if(!item)return false;
 const source=item.data??item;
 return (namedFishingTackle(source)||namedFishingTackle(item))&&!source.flags?.[ID]?.inventoryBag&&!source.flags?.[ID]?.fishingGear&&!["container","equipment","tool"].includes(source.type??item.type);
}
export function withoutOrdinaryTackle(rows=[]){return rows.filter(row=>!ordinaryFishingTackle(row));}
