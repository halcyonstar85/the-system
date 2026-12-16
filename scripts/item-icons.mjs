import {packIcon,packMaterialIcon,packCraftedIcon} from "./profession-icon-pack.mjs";
import {GIZZARD_BAIT_ID,GIZZARD_BAIT_ICON} from "./gizzard-bait.mjs";
import {fishMaterialArtwork} from "./fish-species-icons.mjs";
// Artwork only. Material IDs, progression keys, rarity and mechanics remain unchanged.
const root="modules/the-system/assets/illustrated/";
const icon=(kind,key)=>root+kind+"-"+key+".svg";
const norm=s=>String(s??"").toLowerCase().replace(/[^a-z0-9]/g,"");
export const CLASSES=["barbarian","bard","cleric","druid","fighter","monk","paladin","ranger","rogue","sorcerer","warlock","wizard","artificer"];
export const BOOK_THEMES=["combat","defense","support","arcane","primal","psionic","divine","utility",...CLASSES,"craft","alchemy","harvest","fishing","cooking","mining"];
const professionThemes={blacksmithing:"craft",leatherworking:"leatherworking",tailoring:"tailoring",enchanting:"enchanting",alchemy:"alchemy",harvesting:"harvest",mining:"mining",fishing:"fishing",cooking:"cooking",archaeology:"utility"};
export function professionBookIcon(profession){return icon("book",professionThemes[profession]??"utility");}
export function crystalIcon(cls,tier="uncommon",name=""){
 const special=norm(name);if(special==="harpooner"||special==="theworldfish")return icon("crystal",special);
 return icon("crystal",(CLASSES.includes(cls)?cls:"general")+"-"+(tier==="uncommon"?"standard":"extended"));
}
const themes=[
 ["psionic",/psychic|psionic|telepath|telekin|homing strikes|soul blades/],
 ["defense",/armor|armour|shield|ward|defen[cs]|resilien|protect|evasion|tough|durable|sentinel|parry|resistance|fanatical focus/],
 ["support",/heal|restor|inspir|medicine|chef|aid|bless|mercy|regenerat|empower|reviv/],
 ["divine",/divin|holy|radiant|smite|faith|grave|sanctuary|zeal|cleric|celestial|sacred|prayer/],
 ["primal",/beast|wild|nature|swarm|dragon|primal|druid|spore|wood elf|animal|plant|hunter|fang/],
 ["arcane",/spell|magic|arcane|eldritch|sorcer|rune|scry|enchant|metamagic|cantrip|teleport|chronal|gravity|high sorcery|robes|starry/],
 ["combat",/attack|strike|weapon|combat|martial|duel|blade|sword|grapple|crusher|piercer|slasher|archer|gunner|brawl|fighting|rage|harpoon|sneak|flourish|claw|polearm|sharpshooter/]
];
export function bookIcon(book,source={}){
 const cls=norm(book?.cls||source?.flags?.ddbimporter?.class||source?.flags?.ddbimporter?.dndbeyond?.class);
 if(CLASSES.includes(cls))return icon("book",cls);
 const name=String(book?.name??source?.name??"").toLowerCase();
 return icon("book",themes.find(([,re])=>re.test(name))?.[0]??"utility");
}
export const MATERIAL_THEMES=["meat","organ","blood","bone","fang","horn","claw","hide","leather","fur","feather","scale","chitin","silk","gland","venom","fish","bait","herb","flower","fungus","wood","fiber","fruit","root","seed","sap","spore","ore","ingot","stone","gem","crystal","essence","dust","gel","vial","reagent","paper","cloth","gear","scrap","core","relic","rune","other"];
const keys={flour:"dust",egg:"seed",meat:"meat",liver:"organ",organ:"organ",blood:"blood",bone:"bone",tooth:"fang",horn:"horn",claw:"claw",hide:"hide",leather:"leather",fur:"fur",feather:"feather",scale:"scale",chitin:"chitin",driderchitin:"chitin",silk:"silk",silkgland:"gland",gland:"gland",venom:"venom",dridervenom:"venom",umbral:"organ",fish:"fish",cavefish:"fish",icefish:"fish",feyfish:"fish",planarfish:"fish",inferfish:"fish",bait:"bait",herb:"herb",fungus:"fungus",sap:"sap",spore:"spore",iron:"ore",silver:"ore",coal:"stone",metal:"ingot",alloy:"ingot",gem:"gem",crystal:"crystal",elemental:"essence",spectral:"essence",radiant:"essence",infernal:"blood",psychic:"essence",fey:"dust",gel:"gel",vial:"vial",solvent:"reagent",ink:"reagent",parchment:"paper",cloth:"cloth",thread:"fiber",gear:"gear",scrap:"scrap",core:"core",relic:"relic",treasure:"relic"};
const plants={vegetable:"root",fruit:"fruit",berry:"fruit",grain:"seed",legume:"seed",nut:"seed",tuber:"root",culinaryHerb:"herb",spice:"seed",medicinalHerb:"herb",flower:"flower",leaf:"herb",root:"root",bulb:"root",seed:"seed",pollen:"dust",thorn:"claw",bark:"wood",sap:"sap",resin:"sap",poisonHerb:"herb",fiber:"fiber",reed:"fiber",vine:"fiber",grass:"herb",wood:"wood",edibleFungus:"fungus",medicinalFungus:"fungus",poisonFungus:"fungus",spore:"spore",moss:"herb",lichen:"herb",algae:"herb",seaweed:"herb",magicalGrowth:"essence"};
export function materialTheme(id,m={}){
 const key=String(m.baseId??id??"").split("~").at(-1).replace(/-masterwork$/,"");
 const t=new Set(m.tags??[]),name=String(m.name??"").toLowerCase();
 if(m.rune||t.has("rune"))return "rune";
 if(Object.hasOwn(plants,m.plantType))return plants[m.plantType];
 if(Object.hasOwn(keys,key))return keys[key];
 if(key.startsWith("cloth-")||t.has("woven-textile"))return "cloth";
 if(key.startsWith("ore-"))return "ore";
 if(key.startsWith("rawjewel-")||key.startsWith("jewel-"))return "gem";
 const checks=[["venom",["venom"]],["gland",["gland"]],["blood",["blood","bile"]],["organ",["organ"]],["fish",["fish"]],["meat",["meat"]],["bait",["bait"]],["fang",["fang","tooth"]],["horn",["horn","tusk"]],["claw",["claw"]],["bone",["bone"]],["scale",["scale"]],["chitin",["chitin"]],["feather",["feather"]],["fur",["fur"]],["silk",["silk"]],["leather",["cured-leather"]],["hide",["hide","raw-hide"]],["fungus",["fungus"]],["spore",["spore"]],["sap",["sap","resin"]],["flower",["flower"]],["fruit",["fruit","berry"]],["root",["root","tuber"]],["seed",["seed"]],["wood",["wood","bark"]],["herb",["herb","plant","botanical"]],["fiber",["fiber"]],["ore",["ore"]],["ingot",["metal","forge-metal"]],["crystal",["crystal"]],["gem",["gem"]],["stone",["mineral","stone","fuel","salt"]],["essence",["essence"]],["gel",["gel"]],["vial",["container"]],["paper",["paper"]],["scrap",["salvage"]],["relic",["relic"]],["reagent",["reagent"]],["meat",["food","edible"]]];
 if(/\bmushroom|\bfungus\b/.test(name))return "fungus";
 if(/\bcrystal(?:lized|s)?\b/.test(name))return "crystal";
 if(/\bingot\b|\balloy\b/.test(name))return "ingot";
 if(/\bore\b/.test(name))return "ore";
 if(/\bflower\b/.test(name))return "flower";
 if(/\bwood\b|\blog\b/.test(name))return "wood";
 return checks.find(([,tags])=>tags.some(k=>t.has(k)))?.[0]??"other";
}
const runeCategories=["weapon","armor","accessory","consumable"];
export function runeIcon(category=""){return packIcon("rune-"+category)??(runeCategories.includes(category)?icon("crafted","rune-"+category):icon("material","rune"));}
export function materialIcon(id,m={}){
 if(id===GIZZARD_BAIT_ID)return GIZZARD_BAIT_ICON;
 const fishArt=fishMaterialArtwork(id,m);if(fishArt)return fishArt;
 const fuelKey=String(m.baseId??id??"");if(fuelKey==="twigs")return icon("material","twigs");if(fuelKey==="mushroom-fibers")return icon("material","mushroom-fibers");
 const theme=materialTheme(id,m),art=packMaterialIcon(id,m,theme);if(art)return art;
 if(m.rune||(m.tags??[]).includes("rune"))return runeIcon(runeCategories.find(k=>(m.tags??[]).includes("rune-"+k)));
 return icon("material",theme);
}
const recipeThemes={blacksmithing:"craft",alchemy:"alchemy",enchanting:"enchanting",leatherworking:"leatherworking",tailoring:"tailoring",cooking:"cooking",harvesting:"harvest",mining:"mining",fishing:"fishing",archaeology:"craft"};
export function recipeIcon(profession){return icon("recipe",recipeThemes[profession]??"craft");}
export function kitIcon(profession){return profession==="blacksmithing"?icon("kit","craft"):profession==="harvesting"?icon("kit","harvest"):icon("crafted","kit");}
// Resolve only generated artwork; all item mechanics, quality, names and effects stay intact.
export function craftedIcon(recipe={},data={}){
 if(recipe.inventoryBag||recipe.potionBelt||recipe.fishingGear)return packCraftedIcon(recipe,data)??data.img??recipe.output?.img??icon("crafted","kit");
 return packCraftedIcon(recipe,data)??legacyCraftedIcon(recipe,data);
}
function legacyCraftedIcon(recipe={},data={}){
 const o=recipe.output??{},n=String(o.name??o.lookup??recipe.name??data.name??"").toLowerCase();
 const type=o.type??data.type??"",base=String(o.system?.type?.baseItem??data.system?.type?.baseItem??"").toLowerCase();
 const art=key=>icon("crafted",key);
 if(recipe.runeCategory)return runeIcon(recipe.runeCategory);
 if(o.material)return materialIcon(o.material);
 if(recipe.profession==="cooking"){
  if(/bread|loaf/.test(n))return art("meal-bread");
  if(/fish|seafood/.test(n))return art("meal-fish");
  if(/camp meal|skewer|dragonfire|steak|roast/.test(n))return art("meal-steak");
  if(/broth|ramen|soup/.test(n))return art("meal-soup");
  return art("meal-stew");
 }
 if(/field dressing|bandage/.test(n))return icon("material","cloth");
 if(type==="weapon"){
  const name=base+" "+n;
  for(const [key,re] of [["crossbow",/crossbow/],["longsword",/longsword|greatsword/],["dagger",/dagger/],["axe",/axe/],["mace",/mace|flail/],["hammer",/hammer|maul/],["spear",/spear|harpoon|javelin/],["bow",/bow/]])if(re.test(name))return art(key);
  return art("sword");
 }
 if(type==="equipment"){
  for(const [key,re] of [["shield",/shield/],["helmet",/helmet|helm/],["gloves",/gloves|gauntlet/],["boots",/boots/],["cloak",/cloak|mantle/],["ring",/ring/],["amulet",/pendant|amulet|charm/],["leather-armor",/leather armor|dragonhide/],["armor",/armor|armour|mail|breastplate/],["fishing-rod",/fishing rod/]])if(re.test(n))return art(key);
  return art("amulet");
 }
 if(type==="consumable"||recipe.profession==="alchemy"){
  for(const [key,re] of [["salve",/salve|ointment/],["bomb",/smoke|bomb|grenade/],["potion-red",/healing|heal|emberblood/],["potion-purple",/poison|venom/],["potion-green",/antitoxin|antidote/],["oil",/resin|adhesive|oil/],["potion-blue",/resistance|elixir/],["potion-gold",/tonic/]])if(re.test(n))return art(key);
  return art("potion-blue");
 }
 if(/record|scroll|parchment/.test(n))return art("scroll");
 if(/jewel|gem/.test(n))return art("jewel");
 return icon("material","relic");
}
