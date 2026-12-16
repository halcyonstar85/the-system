// Recognize items by their use, not merely the profession that manufactured
// them. Explicit metadata and imported profession labels are both supported.
const ID="the-system";
const PROFESSIONS=new Set(["fishing","harvesting","mining","cooking","alchemy","blacksmithing","enchanting","tailoring","leatherworking","archaeology"]);
const aliases={herbalism:"harvesting",jewelcrafting:"enchanting"};
const key=x=>String(x??"").trim().toLowerCase();
const text=x=>String(x??"").replace(/<[^>]*>/g," ").replace(/&nbsp;/gi," ").replace(/\s+/g," ");
const TOOL_MAP=[
 ["fishing",/\b(?:fishing (?:rod|pole|hook|line|net|bobber|lure|tackle)|tackle box|angler.s tackle|frost rod)\b/i],
 ["harvesting",/\b(?:herbalism kit|harvesting (?:kit|tool|sickle|knife)|skinning knife|herbalism|herb gathering)\b/i],
 ["mining",/\b(?:mining (?:pick|kit|tool)|pickaxe|miner.s pick)\b/i],
 ["cooking",/\b(?:cook.s utensils|cooking (?:kit|utensils|tools)|cookware)\b/i],
 ["alchemy",/\b(?:alchemist.s supplies|alchemy (?:kit|tools)|alchemist.s kit)\b/i],
 ["blacksmithing",/\b(?:smith.s tools|blacksmith.s tools|blacksmithing (?:kit|tools)|smithing tools)\b/i],
 ["enchanting",/\b(?:enchanting (?:kit|tools)|enchanter.s tools|jeweler.s tools|jeweller.s tools)\b/i],
 ["tailoring",/\b(?:weaver.s tools|tailor.s tools|tailoring (?:kit|tools)|sewing kit)\b/i],
 ["leatherworking",/\b(?:leatherworker.s tools|leatherworking (?:kit|tools))\b/i],
 ["archaeology",/\b(?:archaeology (?:kit|tools)|archaeologist.s tools|excavation kit)\b/i]
];
const BASE_TOOLS={alchemist:"alchemy",alchemistssupplies:"alchemy",smith:"blacksmithing",smithstools:"blacksmithing",cook:"cooking",cooksutensils:"cooking",herbalism:"harvesting",herbalismkit:"harvesting",jeweler:"enchanting",jewelerstools:"enchanting",weaver:"tailoring",weaverstools:"tailoring",leatherworker:"leatherworking",leatherworkerstools:"leatherworking"};
export function professionItemUses(item,api){
 const result=new Set();
 if(!["consumable","tool","equipment","loot","weapon"].includes(item?.type))return result;
 const f=item.flags?.[ID]??{},s=item.system??{};
 const add=v=>{const p=aliases[key(v)]??key(v);if(PROFESSIONS.has(p))result.add(p);};
 for(const v of [f.profession,f.professionUse,f.artisanKit,f.professionTool,f.professionConsumable,f.consumable?.profession])add(v);
 for(const v of Array.isArray(f.professionUses)?f.professionUses:[])add(v);
 if(f.artificialFly||f.tinkerBait||f.fishingGear||f.fishingBobber)add("fishing");
 if(f.meal)add("cooking");
 const utility=["consumable","tool","equipment","loot"].includes(item.type);
 if(utility){
  const label=text(s.description?.value);
  for(const m of label.matchAll(/\b(?:Consumable|Tool|Equipment)\s*\(\s*([a-z]+)\s*\)/gi))add(m[1]);
  const name=String(item.name??"");
  for(const [p,re] of TOOL_MAP)if(re.test(name))add(p);
  if(item.type==="tool")add(BASE_TOOLS[key(s.type?.baseItem??s.identifier).replace(/[^a-z]/g,"")]);
 }
 if(item.type==="consumable"||item.type==="tool"){
  if(f.craftedRecipe)try{add(api?.recipeProfession?.(f.craftedRecipe));}catch{}
 }
 return result;
}
