import {paceRecipe,TIER_RANKS,professionTierRank} from "./profession-rank-band.mjs";
import {GIZZARD_BAIT_ID,gizzardBaitMaterial} from "./gizzard-bait.mjs";
import {FISHING_THRESHOLDS,fishingTitle} from "./fishing-progression.mjs";
import {immersiveItemDescription} from "./crafted-weapon-rank.mjs";
import {bagData,universalBagData,utilityBackpackData,potionBeltData,BAG_TIERS,SPECIAL_BAGS} from "./inventory-storage.mjs";
import {FISHING_BRANCHES,FISHING_CAPSTONE,fishingTalentReady,fishingPoints} from "./fishing-talents.mjs";
import {MINING_BRANCHES,MINING_NEUTRALS,MINING_CAPSTONE,MINING_THRESHOLDS,miningPoints,miningTalentReady,miningTitle} from "./mining-talents.mjs";
import {materialIcon,craftedIcon} from "./item-icons.mjs";
import {HARVEST_BRANCHES,HARVEST_CAPSTONE,HARVEST_NEUTRALS,HARVEST_THRESHOLDS,harvestPoints,harvestTalentReady,harvestTitle} from "./harvesting-talents.mjs";
import {COOKING_BRANCHES,COOKING_CAPSTONE,mealDescription,baseMealHP,cookingPoints,cookingTalentReady} from "./cooking-talents.mjs";
import {JEWELS,JEWEL_RECIPES,runeMaterials,runeRecipes} from "./runes.mjs";
export const THRESHOLDS=HARVEST_THRESHOLDS;
export const TITLES=["Novice","Beginner","Apprentice","Journeyman","Artisan","Expert","Specialist","Master","Grandmaster","Virtuoso"];
// Preserve Cooking's original ranks 1–20, join the common XP curve at rank 25.
export const COOKING_THRESHOLDS=HARVEST_THRESHOLDS;
export const thresholdsFor=k=>k==="harvesting"?HARVEST_THRESHOLDS:k==="mining"?MINING_THRESHOLDS:k==="cooking"?COOKING_THRESHOLDS:k==="fishing"?FISHING_THRESHOLDS:THRESHOLDS;
// Stored flags may contain null, undefined or numeric strings after manual edits.
export const normalizeProfessionXP=x=>{
 if(typeof x!=="number"&&typeof x!=="string")return 0;
 const n=Number(x);return Number.isFinite(n)&&n>=0?Math.min(Number.MAX_SAFE_INTEGER,Math.floor(n)):0;
};
export const rankOf=(x,k)=>Math.max(1,thresholdsFor(k).filter(n=>normalizeProfessionXP(x)>=n).length);
export const professionTitle=(rank,key)=>harvestTitle(rank);
export const pointsOf=(p,d)=>d?.name==="Harvesting"?harvestPoints(p,rankOf(p.xp,"harvesting")):d?.name==="Mining"?miningPoints(p,rankOf(p.xp,"mining")):d?.name==="Cooking"?cookingPoints(p,rankOf(p.xp,"cooking")):d?.name==="Fishing"?fishingPoints(p,rankOf(p.xp,"fishing")):Math.max(0,rankOf(p.xp)-1-Object.values(p.talents??{}).reduce((sum,v)=>sum+Math.max(0,Math.floor(Number(v)||0)),0));
const b=(name,...nodes)=>({name,nodes:nodes.map(([name,description],i)=>({name,description,rank:[2,10,20,35][i],max:1}))});
const p=(name,category,icon,capstone,...branches)=>({name,category,icon,capstone,branches});
export const PROFESSIONS={
 blacksmithing:p("Blacksmithing","craft","hammer","Legendary Forge",
 b("Weaponsmithing",["Keen Edge","During a rest, spend a metal component to give a weapon +1 damage on its next three hits."],["Combat Forging","Use portable smithing tools to modify compatible weapons."],["Monster Weapons","Unlock monster weapon recipes."],["Master Bladesmith","Unlock advanced weapon modifications."]),
 b("Armorsmithing",["Reinforcement","During a rest, spend a metal component to absorb 3 damage from the next hit on a suit of armor."],["Field Repairs","Repair damaged gear without a workshop."],["Monster Armor","Unlock monster armor recipes."],["Master Armorer","Unlock advanced armor modifications."]),
 b("Metallurgy",["Efficient Smelting","Reduce ordinary metal ingredient costs by 20%, rounded up."],["Alloycraft","Unlock alloy recipes."],["Exotic Metals","Unlock extraplanar metal recipes."],["Master Metallurgist","Unlock exceptional alloys."])),
 alchemy:p("Alchemy","craft","flask","Philosopher's Art",
 b("Restoration",["First Aid","Unlock emergency antidotes."],["Potent Remedies","Unlock improved restorative recipes."],["Rapid Preparation","Halve hold-to-prepare time in restorative crafting challenges."],["Master Physician","Unlock advanced restorative elixirs."]),
 b("Toxicology",["Venom Handling","Unlock basic venom recipes."],["Coating Specialist","Unlock advanced weapon coatings."],["Antitoxin Expert","Unlock improved antidotes."],["Master Toxicologist","Unlock rare monster poisons."]),
 b("Transmutation",["Reagent Study","Identify unusual reagents."],["Catalysis","Unlock elemental reagent recipes."],["Conservation","Reduce common reagent costs by 20%, rounded up."],["Master Transmuter","Unlock advanced elemental elixirs."])),
 enchanting:p("Enchanting","craft","gem","Arcane Masterwork",
 b("Weapon Runes",["Refinement","Unlock +1 weapon runes."],["Elemental Strikes","Unlock elemental damage runes."],["Greater Weapon Runes","Prepare advanced weapon runes."],["Soulbinding","Unlock life drain and status-effect runes."]),
 b("Protection & Charms",["Warding","Unlock armor/accessory refinement and basic shatter runes."],["Resilience","Unlock improved temporary buffs."],["Elemental Wards","Unlock elemental resistance runes."],["Greater Wards","Unlock exceptional defensive runes."]),
 b("Gemcutting",["Polishing","Cut Uncommon jewels."],["Precision Cut","Cut Rare jewels."],["Pristine Cut","Cut Epic jewels."],["Sovereign Cut","Cut Legendary jewels."])),
 leatherworking:p("Leatherworking","craft","shirt","Living Armor",
 b("Hideworking",["Curing","Unlock cured leather recipes."],["Tough Hide","Unlock reinforced leather."],["Monstrous Hides","Unlock exotic hide armor."],["Master Tanner","Unlock exceptional hide equipment."]),
 b("Armor Components",["Leather Fittings","Prepare straps and armor fittings."],["Reinforced Padding","Prepare layered armor underpadding."],["Exotic Fittings","Work exotic hides into armor components."],["Master Fitter","Prepare exceptional leather fittings and padding."]),
 b("Outfitting",["Travel Gear","Unlock protective field gear."],["Packmaker","Unlock expanded containers."],["Hazard Gear","Unlock extreme-environment clothing."],["Master Outfitter","Unlock advanced survival equipment."])),
 tailoring:p("Tailoring","craft","scissors","Threads of Fate",
 b("Spellweaving",["Mage Thread","Unlock magical cloth."],["Woven Wards","Unlock warded clothing."],["Spell Garments","Unlock spellcaster garments."],["Master Spellweaver","Unlock advanced magical robes."]),
 b("Garmentcraft",["Bandages","Unlock field dressings."],["Travel Clothing","Unlock environmental clothing."],["Fine Stitching","Unlock fine cloaks."],["Master Tailor","Unlock exceptional garments."]),
 b("Exotic Textiles",["Silkworker","Unlock monster silk."],["Spiderweave","Unlock spider silk cloaks."],["Planar Fabric","Unlock extraplanar textiles."],["Master Weaver","Unlock rare woven materials."])),
 harvesting:{...p("Harvesting","gather","knife","Perfect Harvest",...HARVEST_BRANCHES),neutralTalents:HARVEST_NEUTRALS,capstoneDescription:HARVEST_CAPSTONE.description},
 mining:{...p("Mining","gather","pickaxe",MINING_CAPSTONE.name,...MINING_BRANCHES),neutralTalents:MINING_NEUTRALS,capstoneDescription:MINING_CAPSTONE.description},
 fishing:{...p("Fishing","secondary","fish",FISHING_CAPSTONE.name,...FISHING_BRANCHES),capstoneDescription:FISHING_CAPSTONE.description},
 cooking:{...p("Cooking","secondary","utensils","Culinary Legend",...COOKING_BRANCHES),capstoneDescription:COOKING_CAPSTONE},
 archaeology:p("Archaeology","secondary","landmark","Keeper of Ages",
 b("Appraisal",["Relic Eye","Gather one extra unit from relic sites."],["Ancient Appraisal","Access uncommon relics."],["Planar Appraisal","Access rare relics."],["Master Appraiser","Gather another relic unit."]),
 b("Excavation",["Brushwork","Identify delicate relics."],["Careful Dig","Access buried artifacts."],["Deep Excavation","Access rare artifacts."],["Master Excavator","Unlock exceptional sites."]),
 b("Restoration",["Fragments","Identify reconstructable artifacts."],["Relic Assembly","Unlock restoration recipes."],["Ancient Devices","Unlock lost mechanisms."],["Master Restorer","Unlock exceptional restoration."]))
};
export const talentId=(branch,index)=>branch+"-"+index;
export const talentReady=(p,d,k)=>{if(d.name==="Fishing")return fishingTalentReady(p,k,rankOf(p.xp,"fishing"),pointsOf(p,d));if(d.name==="Harvesting")return harvestTalentReady(p,k,rankOf(p.xp,"harvesting"));if(d.name==="Mining")return miningTalentReady(p,k,rankOf(p.xp,"mining"));if(d.name==="Cooking")return cookingTalentReady(p,k,rankOf(p.xp,"cooking"));if(pointsOf(p,d)<1)return false;if(k==="capstone")return !p.talents?.[k]&&rankOf(p.xp)>=50&&d.branches.some((b,i)=>b.nodes.every((n,j)=>p.talents?.[talentId(i,j)])&&Number(p.talents[i+"-4"])>=5);const [i,j]=k.split("-").map(Number),n=d.branches[i]?.nodes[j],current=Number(p.talents?.[k])||0;return !!n&&current<(n.max??1)&&rankOf(p.xp)>=n.rank+current*(n.rankStep??0)&&(j===0||!!p.talents?.[talentId(i,j-1)]);};
const m=(name,rarity,tags)=>({name,rarity,tags:tags.split(" "),img:tags.includes("metal")?"icons/commodities/metal/ingot-iron.webp":tags.includes("essence")?"icons/commodities/gems/gem-faceted-round-blue.webp":"icons/commodities/materials/feather-white.webp"});
export const MATERIALS={...JEWELS,...runeMaterials(),[GIZZARD_BAIT_ID]:gizzardBaitMaterial(),
 iron:m("Iron Ore","common","metal ore"),silver:m("Silver Ore","uncommon","metal ore"),coal:m("Coal","common","fuel"),metal:m("Iron Ingot","common","metal"),alloy:m("Tempered Alloy","uncommon","metal"),herb:m("Medicinal Herb","common","herb reagent"),fungus:m("Cave Mushroom","common","herb reagent"),vial:m("Glass Vial","common","container"),solvent:m("Alchemical Solvent","common","reagent"),hide:m("Raw Hide","common","hide raw-hide organic"),leather:m("Cured Leather","common","hide organic"),bone:m("Bone","common","bone organic"),meat:m("Meat","common","food meat organic"),tooth:m("Fang","common","bone organic"),chitin:m("Chitin","uncommon","hide chitin organic"),silk:m("Spider Silk","uncommon","fiber organic"),venom:m("Venom Sac","uncommon","venom reagent organic"),scale:m("Dragon Scale","rare","hide scale organic"),elemental:m("Elemental Essence","rare","essence reagent"),spectral:m("Spectral Essence","rare","essence reagent"),radiant:m("Radiant Essence","rare","essence reagent"),infernal:m("Infernal Ichor","rare","essence reagent"),psychic:m("Psychic Residue","rare","essence reagent"),fey:m("Glamour Dust","uncommon","essence reagent"),gel:m("Ooze Gel","uncommon","reagent organic"),sap:m("Enchanted Sap","uncommon","reagent herb"),spore:m("Magical Spore","uncommon","herb reagent"),cloth:m("Linen Cloth","common","fiber"),thread:m("Thread","common","fiber"),parchment:m("Parchment","common","paper"),ink:m("Magical Ink","uncommon","reagent"),scrap:m("Mechanical Scrap","common","metal salvage"),gear:m("Precision Gear","uncommon","salvage"),core:m("Power Core","rare","salvage essence"),gem:m("Uncut Amethyst","uncommon","gem uncut-jewel"),crystal:m("Crystallized Magic","rare","gem essence"),relic:m("Relic Fragment","uncommon","relic"),driderchitin:m("Drider Chitin","rare","hide chitin organic"),silkgland:m("Silk Gland","rare","fiber organic"),dridervenom:m("Potent Venom Sac","rare","venom reagent organic"),umbral:m("Umbral Heart","epic","essence boss"),fish:m("River Trout","common","fish food"),cavefish:m("Cave Eel","uncommon","fish food"),icefish:m("Frostfin","uncommon","fish food"),feyfish:m("Glimmer Carp","rare","fish food"),planarfish:m("Voidfin","rare","fish food"),inferfish:m("Emberfin","rare","fish food"),bait:m("Fishing Bait","common","bait"),treasure:m("Waterlogged Treasure","uncommon","relic")
};
Object.assign(MATERIALS,{liver:m("Liver","common","food edible organic organ reagent"),organ:m("Organ","common","organic organ reagent"),blood:m("Blood","common","organic blood reagent"),horn:m("Horn","common","bone horn organic"),claw:m("Claw","common","bone claw organic"),fur:m("Fur","common","hide fur organic"),feather:m("Feathers","common","fiber feather organic"),gland:m("Gland","common","organic gland reagent")});
Object.assign(MATERIALS,{heart:m("Heart","rare","organic organ reagent"),eye:m("Eye","rare","organic organ reagent"),centraleye:m("Central Eye","epic","organic organ reagent"),gullet:m("Gullet","rare","organic organ reagent"),tusk:m("Tusk","common","bone tusk organic"),essencecore:m("Essence Core","rare","essence reagent"),wood:m("Wood","common","wood botanical fuel campfire-fuel"),twigs:m("Twigs","common","wood botanical fuel campfire-fuel"),"mushroom-fibers":m("Mushroom Fibers","common","wood botanical fuel campfire-fuel")});
for(const [tier,label,substituteFor] of [["common","Golem Metal Fragment",["metal"]],["uncommon","Golem Alloy Fragment",["metal","alloy"]],["rare","Runic Golem Alloy",["metal","alloy","ingot-rare"]],["epic","Exalted Golem Alloy",["metal","alloy","ingot-rare","ingot-epic"]],["legendary","Sovereign Golem Alloy",["metal","alloy","ingot-rare","ingot-epic","ingot-legendary"]]])MATERIALS["construct-alloy-"+tier]={...m(label,tier,"metal forge-metal salvage"),substituteFor};
MATERIALS.fungus.tags.push("food","edible");
export const PROFILES={aberration:{bone:1,psychic:1},beast:{hide:2,bone:1,meat:2,tooth:1},celestial:{radiant:1},construct:{scrap:2,gear:1},dragon:{scale:3,hide:3,tooth:2,bone:2,meat:4,elemental:1},elemental:{elemental:1},fey:{fey:1,thread:1},fiend:{infernal:1,bone:1},giant:{bone:2,hide:2,meat:2},humanoid:{cloth:1,scrap:1},monstrosity:{chitin:2,bone:1,meat:1},ooze:{gel:2},plant:{sap:1,spore:1},undead:{bone:1,spectral:1},spider:{chitin:3,silk:2,venom:1},drider:{driderchitin:6,silkgland:2,dridervenom:2,umbral:1}};
const result=(name,description,type="loot",system={})=>({name,type,system:{description:{value:"<p>"+description+"</p>"},...system}});
const r=(profession,name,rank,ingredients,minutes,output,extra={})=>({profession,name,rank,ingredients,minutes,output,...extra});
const mat=(id,qty=1)=>({material:id,qty});
export const RECIPES={...JEWEL_RECIPES,...runeRecipes(),
 smelt:r("mining","Smelt Iron",1,{iron:2,coal:1},30,mat("metal",2)),
 alloy:r("mining","Tempered Alloy",4,{metal:3,"silver-ingot":1,coal:1},60,mat("alloy"),{talent:"1-0"}),
 dagger:r("blacksmithing","Dagger",1,{metal:2},60,{lookup:"Dagger",type:"weapon"}),
 shield:r("blacksmithing","Shield",2,{metal:3,leather:1},120,{lookup:"Shield",type:"equipment"}),
 harpoon:r("blacksmithing","Monster Harpoon",6,{alloy:2,tooth:2},180,result("Monster Harpoon","A barbed harpoon fitted with a tether for securing a struck creature.","weapon",{type:{value:"simpleM"},damage:{base:{number:1,denomination:6,types:["piercing"]}},properties:["thr","ver"],range:{value:20,long:60,units:"ft"}}),{talent:"0-2"}),
 healing:r("alchemy","Potion of Healing",1,{herb:2,vial:1},10,{lookup:"Potion of Healing",type:"consumable"}),
 antidote:r("alchemy","Antitoxin",2,{herb:2,solvent:1,vial:1},10,{lookup:"Antitoxin",type:"consumable"},{talent:"0-0",restorative:true}),
 poison:r("alchemy","Basic Poison",2,{venom:1,solvent:1},10,{lookup:"Basic Poison",type:"consumable"},{talent:"1-0"}),
 resistance:r("alchemy","Elemental Resistance Elixir",4,{elemental:2,solvent:2,vial:1},30,result("Elemental Resistance Elixir","Drink as an action; choose acid, cold, fire, lightning or thunder when crafted. Gain resistance to that type for 1 hour; GM applies effect.","consumable"),{talent:"2-1"}),
 widow:r("alchemy","Widow's Venom",8,{dridervenom:1,solvent:1},30,result("Widow's Venom","Coat one weapon or three pieces of ammunition. On the next hit within one minute, target makes DC 15 Constitution save or takes 3d6 poison damage, half on success.","consumable"),{talent:"1-3",discovery:true}),
 cure:r("leatherworking","Cure Hide",1,{hide:2},30,mat("leather",2)),
 armor:r("leatherworking","Leather Armor",2,{leather:4,thread:2},120,{lookup:"Leather Armor",type:"equipment"},{talent:"0-0"}),
 chitinarmor:r("leatherworking","Chitinweave Armor",4,{driderchitin:4,leather:2},180,result("Chitinweave Armor","Light armor, AC 12 + Dexterity modifier. Advantage on ability checks to escape webs.","equipment",{type:{value:"light"},armor:{value:12}}),{talent:"1-1",discovery:true}),
 bandage:r("tailoring","Field Dressing",2,{cloth:2,herb:1},5,result("Field Dressing","As an action, stabilize a dying creature. Consumed on use.","consumable"),{talent:"1-0"}),
 cloak:r("tailoring","Spiderthread Cloak",4,{silk:3,silkgland:1,thread:2},120,result("Spiderthread Cloak","While worn, advantage on Strength (Athletics) checks made to climb.","equipment",{type:{value:"clothing"}}),{talent:"2-1",discovery:true}),
 ring:r("enchanting","Silver Ring",2,{"silver-ingot":2,gem:1},60,result("Silver Ring","A finely crafted silver ring.","equipment",{type:{value:"ring"}}),{talent:"2-0"}),
 pendant:r("enchanting","Umbral Pendant",6,{umbral:1,silver:2},120,result("Umbral Pendant","Requires attunement. Once per long rest, as an action, become invisible until the end of your next turn or until you attack or cast a spell.","equipment",{type:{value:"trinket"},attunement:"required"}),{talent:"1-2",discovery:true}),
 meal:r("cooking","Camp Meal",1,{"tag:meat":2,"tag:botanical":1},30,result("Camp Meal","During a short rest, consume to gain 2 temporary hit points until the next long rest.","consumable")),
 fishmeal:r("cooking","Fisherman's Feast",4,{"tag:fish":3,herb:1},30,result("Fisherman's Feast","Up to four creatures eating together during a rest gain 5 temporary hit points until their next long rest.","consumable"),{talent:"1-1"}),
 dragonfeast:r("cooking","Dragonfire Feast",8,{"tag:dragon-meat":3,herb:2},60,result("Dragonfire Feast","Up to four creatures sharing this feast during a rest gain 12 temporary hit points and advantage on their next saving throw against being frightened before their next long rest. Apply manually.","consumable",{rarity:"veryRare"}),{talent:"1-3"}),
 dragonarmor:r("leatherworking","Dragonhide Armor",8,{"tag:dragon-hide:rare":4,"tag:dragon-scale:epic":2,thread:2},480,result("Dragonhide Armor","Light armor, AC 13 + Dexterity modifier. Requires attunement. While worn and attuned, advantage on saving throws against the Frightful Presence of dragons. Apply advantage manually.","equipment",{type:{value:"light"},armor:{value:13},rarity:"veryRare",attunement:"required"}),{talent:"1-3"}),
 relic:r("archaeology","Reassembled Relic",4,{relic:3,solvent:1},60,result("Reassembled Relic","An ancient restored object. The GM determines its provenance and value."),{talent:"2-1"})
};
export const FISH_TABLES={freshwater:["fish","fish","fish"],underground:["cavefish","cavefish","fish"],frozen:["icefish","icefish","fish"],fey:["feyfish","fish","fish"],extraplanar:["planarfish","cavefish","fish"],infernal:["inferfish","cavefish","fish"]};
export const CONTRACTS={medical:{name:"Crimson Hawks — Medical Supplies",profession:"alchemy",material:null,recipe:"healing",quantity:3,xp:20},mining:{name:"Mining Corps — Mineral Survey",profession:"mining",material:"crystal",quantity:2,xp:20},fish:{name:"Guild Kitchen — Fresh Catch",profession:"fishing",material:"fish",quantity:5,xp:20}};

MATERIALS["silver-ingot"]=m("Silver Ingot","uncommon","metal forge-metal");
RECIPES["smelt-silver"]=r("mining","Smelt Silver",2,{silver:2,coal:1},30,mat("silver-ingot",2),{talent:"1-0",source:"trainer"});
for(const key of ["metal","alloy"])MATERIALS[key].tags.push("forge-metal");
MATERIALS.leather.tags.push("cured-leather");
for(const tier of ["rare","epic","legendary","mythic"]){
 const label=tier[0].toUpperCase()+tier.slice(1),metalName={rare:"Mithral",epic:"Adamantine",legendary:"Astral",mythic:"Voidmetal"}[tier],rank={rare:4,epic:6,legendary:8,mythic:10}[tier];
 const ore="ore-"+tier,metal="ingot-"+tier,leather="leather-"+tier;
 MATERIALS[ore]=m((tier==="mythic"?"Voidstone":metalName)+" Ore",tier,"metal ore");
 MATERIALS[metal]=m(metalName+" Ingot",tier,"metal forge-metal");
 MATERIALS[leather]=m(label+" Cured Leather",tier,"hide organic cured-leather");
 RECIPES["refine-"+tier]=r("mining","Smelt "+metalName,rank,{[ore]:2,coal:1},60,mat(metal,2),{talent:"1-0"});
 RECIPES["cure-"+tier]=r("leatherworking","Cure "+label+" Hide",rank,{["tag:raw-hide:"+tier]:2},60,mat(leather,2),{talent:rank===10?"capstone":rank>=8?"0-3":rank>=6?"0-2":"0-1"});
}
function structural(id,old,newKey){const recipe=RECIPES[id],count=recipe.ingredients[old];delete recipe.ingredients[old];recipe.ingredients[newKey]=count;recipe.runeStructure=[newKey];}
structural("dagger","metal","tag:forge-metal");structural("shield","metal","tag:forge-metal");structural("harpoon","alloy","tag:forge-metal:uncommon");structural("armor","leather","tag:cured-leather");
RECIPES.chitinarmor.runeStructure=["driderchitin"];RECIPES.dragonarmor.runeStructure=["tag:dragon-hide:rare","tag:dragon-scale:epic"];RECIPES.cloak.runeStructure=["silk"];RECIPES.pendant.runeStructure=["umbral"];
structural("ring","gem","tag:rune-jewel");

const dice=(denomination,damage)=>({number:1,denomination,bonus:"",types:[damage],custom:{enabled:false,formula:""},scaling:{mode:"",number:null,formula:""}});
const carvedWeapon=(name,baseItem,category,die,damage,props=[],range={},versatile=null)=>({name,type:"weapon",img:baseItem==="dagger"?"icons/weapons/daggers/dagger-straight-blue.webp":baseItem==="longsword"?"icons/weapons/swords/greatsword-guard.webp":"icons/svg/sword.svg",system:{source:{rules:"2014"},description:{value:"<p>"+({dagger:"A narrow blade carved from a creature’s fang, honed to a piercing edge.",mace:"A heavy bone head shaped to deliver crushing blows.",spear:"A sturdy shaft tipped with a sharpened point carved from creature remains.",longsword:"A long blade carved and polished from dense creature bone, balanced for powerful cuts."}[baseItem]??"A weapon fashioned from carefully worked creature remains.")+" Its material determines the runes it can hold.</p>"},type:{value:category,baseItem},quantity:1,equipped:false,identified:true,rarity:"common",properties:props,damage:{base:dice(die,damage),...(versatile?{versatile:dice(versatile,damage)}:{})},range:{value:range.value??null,long:range.long??null,units:"ft"},activities:{dnd5eactivity000:{_id:"dnd5eactivity000",type:"attack",activation:{type:"action",value:1},attack:{ability:"",bonus:"",type:{value:"melee",classification:"weapon"}},damage:{includeBase:true,parts:[]},consumption:{targets:[]}}}},effects:[]});
const monsterArmor=(name,baseItem,type,ac,props=[])=>({name,type:"equipment",img:"icons/equipment/chest/breastplate-banded-steel.webp",system:{source:{rules:"2014"},description:{value:"<p>Crafted from resilient creature remains. Its material determines the runes it can hold.</p>"},type:{value:type,baseItem},armor:{value:ac,...(type==="medium"?{dex:2}:{})},properties:props,rarity:"common",quantity:1,equipped:false,identified:true},effects:[]});
const anatomy=(key,name,rank,ingredients,minutes,output,structure,talent,profession="blacksmithing",gearCategory)=>RECIPES[key]=r(profession,name,rank,ingredients,minutes,output,{runeStructure:structure,qualitySetsRarity:true,directOutput:true,...(talent?{talent}:{}),...(gearCategory?{gearCategory}:{})});
anatomy("bone-mace","Bone Mace",1,{bone:2,leather:1},60,carvedWeapon("Bone Mace","mace","simpleM",6,"bludgeoning"),["bone"]);
anatomy("fang-dagger","Fang Dagger",1,{tooth:1,leather:1},60,carvedWeapon("Fang Dagger","dagger","simpleM",4,"piercing",["fin","lgt","thr"],{value:20,long:60}),["tooth"]);
anatomy("bone-spear","Bone Spear",2,{bone:2,tooth:1,leather:1},90,carvedWeapon("Bone Spear","spear","simpleM",6,"piercing",["thr","ver"],{value:20,long:60},8),["bone","tooth"],"0-0");
anatomy("dragonbone-longsword","Dragonbone Longsword",6,{"tag:dragon-bone:rare":3,leather:1},180,carvedWeapon("Dragonbone Longsword","longsword","martialM",8,"slashing",["ver"],{},10),["tag:dragon-bone:rare"],"0-2");
anatomy("dragonfang-dagger","Dragonfang Dagger",6,{"tag:dragon-tooth:rare":1,leather:1},120,carvedWeapon("Dragonfang Dagger","dagger","simpleM",4,"piercing",["fin","lgt","thr"],{value:20,long:60}),["tag:dragon-tooth:rare"],"0-2");
anatomy("dragonbone-spear","Dragonbone Spear",6,{"tag:dragon-bone:rare":2,"tag:dragon-tooth:rare":1,leather:1},180,carvedWeapon("Dragonbone Spear","spear","simpleM",6,"piercing",["thr","ver"],{value:20,long:60},8),["tag:dragon-bone:rare","tag:dragon-tooth:rare"],"0-2");
anatomy("chitin-breastplate","Carapace Armor",4,{chitin:4,leather:2},180,monsterArmor("Carapace Armor","breastplate","medium",14),["chitin"],"1-1","leatherworking","armor");
anatomy("scale-mail","Monster Scale Mail",6,{scale:4,leather:2},240,monsterArmor("Monster Scale Mail","scalemail","medium",14,["stealthDisadvantage"]),["scale"],"1-2","leatherworking","armor");
anatomy("dragon-scale-mail","Dragon Scale Mail",8,{"tag:dragon-scale:epic":5,"tag:dragon-hide:rare":2},360,monsterArmor("Dragon Scale Mail","scalemail","medium",14,["stealthDisadvantage"]),["tag:dragon-scale:epic","tag:dragon-hide:rare"],"1-3","leatherworking","armor");
anatomy("bone-charm","Carved Bone Charm",2,{bone:1,thread:1},30,{name:"Carved Bone Charm",type:"equipment",img:"icons/svg/pendant.svg",system:{source:{rules:"2014"},type:{value:"trinket"},description:{value:"<p>A carved monster-bone charm suitable for binding accessory runes.</p>"},rarity:"common",quantity:1,equipped:false}},["bone"],"1-0","enchanting","accessory");
anatomy("silk-mantle","Monster Silk Mantle",4,{silk:3,thread:2},120,{name:"Monster Silk Mantle",type:"equipment",img:"icons/equipment/back/cloak-brown.webp",system:{source:{rules:"2014"},type:{value:"clothing"},description:{value:"<p>A finely woven mantle suitable for accessory runes.</p>"},rarity:"common",quantity:1,equipped:false}},["silk"],"2-1","tailoring","accessory");
const manual=(name,description,tier="common")=>result(name,description,"consumable",{rarity:tier});
Object.assign(RECIPES,{
 "mushroom-broth":r("cooking","Cave Mushroom Broth",1,{fungus:2,herb:1},20,manual("Cave Mushroom Broth","Consume during a rest to gain 2 temporary HP until your next long rest.")),
 "hearty-monster-stew":r("cooking","Hearty Monster Stew",4,{"tag:meat:uncommon":2,fungus:1,herb:1},30,manual("Hearty Monster Stew","Consume during a rest to gain 8 temporary HP until your next long rest.","rare"),{talent:"1-1"}),
 "planar-banquet":r("cooking","Planar Banquet",8,{"tag:food:legendary":3,fungus:1,sap:1},60,manual("Planar Banquet","Up to four creatures consuming this during a rest gain 15 temporary HP until their next long rest.","legendary"),{talent:"1-3"}),
 "adhesive":r("alchemy","Binding Resin",2,{gel:1,sap:1,vial:1},20,manual("Binding Resin","Apply to a small break or two clean surfaces. They bond after 1 minute; the bond can be broken with a DC 15 Strength check. GM adjudicates unsuitable surfaces.","uncommon"),{talent:"2-0"}),
 "spore-smoke":r("alchemy","Spore Smoke Flask",4,{spore:1,fungus:1,vial:1},30,manual("Spore Smoke Flask","As an action, throw up to 20 feet. A 10-foot-radius cloud heavily obscures the area until the end of your next turn. Wind disperses it.","uncommon"),{talent:"1-1"}),
 "infernal-tonic":r("alchemy","Emberblood Tonic",6,{infernal:1,solvent:1,vial:1},30,manual("Emberblood Tonic","Drink as an action to gain fire resistance for 10 minutes.","rare"),{talent:"2-2"}),
 "gel-salve":r("alchemy","Soothing Salve",2,{gel:1,herb:1,vial:1},10,manual("Soothing Salve","Apply as an action to restore 1d4+1 hit points to a creature.","uncommon"),{talent:"0-0",restorative:true}),
 "reclaim-scrap":r("blacksmithing","Reforge Scrap Metal",1,{scrap:2,coal:1},30,mat("metal")),
 "reclaim-gears":r("blacksmithing","Reforge Precision Gears",4,{gear:2,coal:1},60,mat("alloy"),{talent:"2-1"}),
 "core-alloy":r("mining","Core-Forged Mithral",6,{core:1,metal:2,coal:1},60,mat("ingot-rare",2),{talent:"1-0"}),
 "restoration-record":r("archaeology","Relic Restoration Record",1,{relic:1,parchment:1,ink:1},30,result("Relic Restoration Record","A documented rubbing and study of a relic. The GM may reveal one fact about its provenance or purpose.")),
 "treasure-restoration":r("archaeology","Restored Sunken Treasure",4,{treasure:1,solvent:1,cloth:1},60,result("Restored Sunken Treasure","A cleaned and preserved find. The GM determines its identity and sale value."),{talent:"2-1"}),
 "fishing-bait":r("cooking","Prepare Fishing Bait",1,{"tag:food":1},10,mat("bait",3)),
 "fungal-reagent":r("alchemy","Distill Fungal Solvent",1,{fungus:2,spore:1},20,mat("solvent",2)),
 "essence-focus":r("enchanting","Condense Magical Residue",4,{"tag:essence:rare":2},60,mat("crystal"),{talent:"2-1"})
});

MATERIALS.flour=m("Flour","common","food flour");
MATERIALS.egg=m("Fresh Egg","common","food egg");
RECIPES["bone-ramen"]=r("cooking","Bone Broth Ramen",4,{bone:1,flour:1,egg:1,herb:1},30,result("Bone Broth Ramen","Consume during a rest to gain 6 temporary hit points until your next long rest.","consumable",{rarity:"uncommon"}),{talent:"1-0"});

// Textile refining: harvested plant fiber rarity determines cloth rarity.
export const CLOTH_TIERS=["common","uncommon","rare","epic","legendary","mythic"];
export const clothId=tier=>tier==="common"?"cloth":"cloth-"+tier;
export const textileRank=tier=>[1,2,4,6,8,10][CLOTH_TIERS.indexOf(tier)]??1;
for(const [i,tier] of CLOTH_TIERS.entries()){
 const id=clothId(tier),label=tier==="common"?"Linen Cloth":tier[0].toUpperCase()+tier.slice(1)+" Cloth";
 MATERIALS[id]=m(label,tier,"fiber cloth woven-textile");
 RECIPES[i===0?"weave-cloth":"weave-cloth-"+tier]=r("tailoring","Weave "+label,textileRank(tier),{["tag:plant-fiber:"+tier+":exact"]:2},10+i*5,mat(id,2),{fixedMaterialTier:true,source:"trainer"});
}
RECIPES["spin-thread"]=r("tailoring","Spin Thread",1,{"tag:plant-fiber:common:exact":1},5,mat("thread",2),{fixedMaterialTier:true});

 // Cooking v2: known recipes remain independent of talent/rank gates.
const meal=(servings,hp,extra={})=>({servings,hp,...extra});
const food=(key,name,rank,ingredients,talent,quality,mealData,source="trainer")=>{
 RECIPES[key]=r("cooking",name,rank,ingredients,1,result(name,mealDescription(mealData),"consumable",{rarity:quality}),{talent,source,meal:mealData});
};
for(const [id,m] of Object.entries({
 meal:meal(1,2), "mushroom-broth":meal(1,2), fishmeal:meal(4,5,{feast:true}),dragonfeast:meal(4,12,{feast:true,buff:"Each recipient has advantage on their next saving throw against being frightened before their next long rest"}),"hearty-monster-stew":meal(1,8),"planar-banquet":meal(4,15,{feast:true}),"bone-ramen":meal(1,6)
})){RECIPES[id].meal=m;}
RECIPES.fishmeal.talent="1-1";
RECIPES["bone-ramen"].talent="1-0";
food("hearth-bread","Hearth Bread",2,{flour:2,egg:1},"0-0","common",meal(1,4));
food("hearty-broth","Hearty Herb Broth",4,{bone:1,herb:2,fungus:1},"0-1","uncommon",meal(1,6));
food("fortifying-stew","Fortifying Stew",6,{"tag:food":2,herb:2,sap:1},"0-2","rare",meal(1,8,{buff:"Each recipient has advantage on Constitution saving throws against poison",minutes:60}));
food("master-nourishment","Master's Nourishing Stew",8,{"tag:food:rare":2,herb:2,egg:1},"0-3","rare",meal(1,12,{buff:"Each recipient has advantage on Constitution saving throws against exhaustion",minutes:60}),"drop");
food("monster-skewer","Monster Skewers",2,{"tag:meat":2,herb:1},"1-0","uncommon",meal(1,5));
food("planar-hotpot","Planar Hotpot",6,{"tag:fish:rare":2,herb:2,sap:1},"1-2","rare",meal(2,9,{buff:"Each recipient gains resistance to cold damage",minutes:10}),"drop");
food("shared-stew","Shared Camp Stew",2,{"tag:food":3,herb:2},"2-0","common",meal(3,3));
food("banquet-platter","Banquet Platter",4,{"tag:food":3,egg:2,herb:1},"2-1","uncommon",meal(4,5,{feast:true}));
food("guild-feast","Guild Feast",6,{"tag:food:rare":3,herb:2,flour:2},"2-2","rare",meal(4,8,{feast:true,buff:"Each recipient has advantage on Wisdom saving throws against fear",minutes:30}),"drop");
food("grand-banquet","Grand Banquet",8,{"tag:food:epic":3,herb:2,egg:2},"2-3","veryRare",meal(5,12,{feast:true,buff:"Each recipient has advantage on Wisdom saving throws against fear",minutes:60}),"drop");
food("legendary-table","Legend of the Hearth",10,{"tag:food:legendary":3,herb:2,egg:2,sap:1},"capstone","legendary",meal(5,18,{feast:true,buff:"Each recipient has advantage on Constitution saving throws",minutes:60}),"drop");
for(const r of Object.values(RECIPES))if(r.profession==="cooking"&&r.meal){r.output.system.description.value="<p>"+mealDescription(r.meal)+"</p>";r.output.img=craftedIcon(r,r.output);}

// Rank and known recipe are the cooking recipe gates; talents modify the craft itself.
const specialMeal=(key,name,rank,ingredients,quality,servings,effects,themes,source="drop")=>{
 food(key,name,rank,ingredients,null,quality,meal(servings,0,{baseEffects:effects}),source);
 RECIPES[key].lootThemes=themes;
};
const effect=(kind,value,label,minutes)=>({kind,value,label,minutes});
specialMeal("trail-herb-tea","Trailrunner's Herb Tea",1,{herb:2,"tag:botanical":1},"common",1,[effect("speed",5,"+5 ft walking speed",30)],[],"starter");
specialMeal("spiced-mushroom-bites","Spiced Mushroom Bites",1,{fungus:2,herb:1},"common",1,[effect("check:wis",1,"+1 to Wisdom checks",30)],[],"starter");
specialMeal("hunters-jerky","Hunter's Jerky",2,{"tag:meat":2,herb:1},"common",1,[effect("check:str",1,"+1 to Strength checks",60)],["humanoid","beast","giant"]);
specialMeal("scouts-skillet","Scout's Skillet",2,{"tag:meat":1,egg:1,herb:1},"common",1,[effect("check:dex",1,"+1 to Dexterity checks",60)],["humanoid","monstrosity"]);
specialMeal("clearwater-tea","Clearwater Tea",2,{herb:2,"tag:botanical":1},"common",1,[effect("save:wis",1,"+1 to Wisdom saving throws",60)],["fey","plant","celestial"]);
specialMeal("stoneheart-stew","Stoneheart Stew",4,{"tag:meat":2,bone:1,herb:1},"uncommon",1,[effect("maxhp",5,"+5 maximum HP",60)],["giant","construct","beast"]);
specialMeal("venomroot-broth","Venomroot Broth",4,{fungus:2,herb:2},"uncommon",1,[effect("resist:poison",1,"Resistance to poison damage",20)],["plant","monstrosity","ooze"]);
specialMeal("sages-infused-tea","Sage's Infused Tea",4,{herb:2,sap:1},"uncommon",1,[effect("check:int",2,"+2 to Intelligence checks",60)],["fey","aberration","humanoid"]);
specialMeal("silverfin-roast","Silverfin Roast",4,{"tag:fish":2,herb:1},"uncommon",1,[effect("save:dex",1,"+1 to Dexterity saving throws",60)],["humanoid","monstrosity","fey"]);
specialMeal("ember-pepper-roast","Ember Pepper Roast",6,{"tag:meat:uncommon":2,herb:2,sap:1},"rare",1,[effect("resist:fire",1,"Resistance to fire damage",30)],["dragon","fiend","elemental"]);
specialMeal("winterfish-chowder","Winterfish Chowder",6,{"tag:fish":2,fungus:1,herb:2},"rare",2,[effect("resist:cold",1,"Resistance to cold damage",30)],["elemental","dragon","giant"]);
specialMeal("mistwalker-soup","Mistwalker's Soup",6,{fungus:2,"tag:botanical":2,sap:1},"rare",1,[effect("speed",10,"+10 ft walking speed",60),effect("check:dex",1,"+1 to Dexterity checks",60)],["fey","plant","elemental"]);
specialMeal("sunblessed-bread","Sunblessed Bread",6,{flour:2,egg:1,herb:2},"rare",2,[effect("resist:necrotic",1,"Resistance to necrotic damage",30)],["celestial","undead"]);
specialMeal("mindshield-consomme","Mindshield Consommé",8,{"tag:meat:rare":2,fungus:2,herb:1},"veryRare",2,[effect("resist:psychic",1,"Resistance to psychic damage",30),effect("save:int",2,"+2 to Intelligence saving throws",60)],["aberration","fey"]);
specialMeal("stormcaller-feast","Stormcaller Feast",8,{"tag:fish":3,"tag:food:rare":2,herb:2},"veryRare",4,[effect("resist:lightning",1,"Resistance to lightning damage",30),effect("speed",5,"+5 ft walking speed",60)],["dragon","elemental","giant"]);
specialMeal("ironblood-banquet","Ironblood Banquet",8,{"tag:meat:rare":3,bone:2,herb:2},"veryRare",4,[effect("maxhp",10,"+10 maximum HP",120),effect("save:con",2,"+2 to Constitution saving throws",60)],["giant","construct","dragon"]);
specialMeal("celestial-banquet","Celestial Banquet",10,{"tag:food:epic":3,herb:2,sap:1},"legendary",5,[effect("maxhp",15,"+15 maximum HP",120),effect("save:wis",2,"+2 to Wisdom saving throws",60)],["celestial","dragon"]);
specialMeal("voidwalker-feast","Voidwalker Feast",10,{"tag:food:epic":3,fungus:2,sap:1},"legendary",5,[effect("resist:psychic",1,"Resistance to psychic damage",60),effect("resist:force",1,"Resistance to force damage",30)],["aberration","elemental"]);
food("arcanists-repose-tea","Arcanist's Repose Tea",8,{"tag:botanical:rare":2,herb:2,sap:1},"","veryRare",meal(1,0,{wizardTea:true}),"drop");
RECIPES["arcanists-repose-tea"].lootThemes=["fey","aberration","elemental"];
for(const r of Object.values(RECIPES))if(r.profession==="cooking"){delete r.talent;r.primaryIngredient=Object.keys(r.ingredients)[0];if(r.meal){r.meal.hp=baseMealHP(r.meal,r.output?.system?.rarity);r.output.system.description.value="<p>"+mealDescription(r.meal)+"</p>";}}

for(const [tier,name] of Object.entries({common:"Quartz",uncommon:"Amethyst",rare:"Sapphire",epic:"Ruby",legendary:"Diamond",mythic:"Planar Diamond"})){const raw=tier==="uncommon"?"gem":"rawjewel-"+tier,cut="jewel-"+tier;if(MATERIALS[raw])MATERIALS[raw].name="Uncut "+name;if(MATERIALS[cut])MATERIALS[cut].name="Cut "+name;if(RECIPES["cut-"+tier])RECIPES["cut-"+tier].name="Cut "+name;}
// Keep catalog previews and generated outputs aligned with actual inventory artwork.
for(const [id,m] of Object.entries(MATERIALS))m.img=materialIcon(id,m);
for(const r of Object.values(RECIPES))if(r.output)r.output.img=r.output.material?materialIcon(r.output.material,MATERIALS[r.output.material]):craftedIcon(r,r.output);

// Tailoring storage recipes require matching cloth rarity.
for(const [i,tier] of BAG_TIERS.entries())for(const profession of [null,...Object.keys(SPECIAL_BAGS)]){
 const output=bagData(i,profession),materialTier=CLOTH_TIERS[i],rank=textileRank(materialTier),clothKey="tag:cloth:"+materialTier+":exact",ingredients={[clothKey]:3+i*2,thread:2+i};
 if(i>=1)ingredients.silk=i+1;if(i>=2)ingredients["tag:cured-leather:"+["common","common","uncommon","rare","epic","legendary"][i]]=i+1;
 if(i>=4)ingredients["tag:essence:"+ (i===4?"rare":"epic")]=i-2;
 if(profession){ingredients[clothKey]+=2;ingredients.thread+=1;}
 RECIPES["inventory-bag-"+tier+"-"+(profession??"general")]=r("tailoring",output.name,rank,ingredients,10+i*15,output,{directOutput:true,inventoryBag:true,fixedMaterialTier:true});
}

// Universal bags are a distinct item line with the former secondary capacity.
for(const [i,tier] of BAG_TIERS.entries()){
 const standard=RECIPES["inventory-bag-"+tier+"-general"],output=universalBagData(i);
 RECIPES["inventory-bag-"+tier+"-universal"]=r("tailoring",output.name,standard.rank,{...standard.ingredients},standard.minutes,output,{directOutput:true,inventoryBag:true,fixedMaterialTier:true,source:i===0?"starter":"trainer"});
}
// Utility backpacks preserve the matching primary capacity, adding one
// universal equipment slot. The basic variant is the first starter upgrade.
for(const [i,tier] of BAG_TIERS.entries()){
 const standard=RECIPES["inventory-bag-"+tier+"-general"],output=utilityBackpackData(i),ingredients={...standard.ingredients,thread:Number(standard.ingredients.thread??0)+2};
 const clothKey="tag:cloth:"+CLOTH_TIERS[i]+":exact";ingredients[clothKey]+=2;
 RECIPES["inventory-bag-"+tier+"-utility"]=r("tailoring",output.name,standard.rank,ingredients,standard.minutes+5,output,{directOutput:true,inventoryBag:true,fixedMaterialTier:true,source:i===0?"starter":"trainer"});
}
{
 const output=utilityBackpackData(0,{basic:true});
 RECIPES["inventory-bag-basic-utility"]=r("tailoring",output.name,1,{"tag:cloth:common:exact":2,thread:2},10,output,{directOutput:true,inventoryBag:true,fixedMaterialTier:true,source:"starter"});
}

// Potion belts are fixed-capacity leatherworking equipment, not general bags.
for(const [i,tier] of BAG_TIERS.entries()){
 const output=potionBeltData(i),rank=[1,2,4,6,8,10][i],leatherTier=["common","common","rare","epic","legendary","mythic"][i];
 const ingredients={["tag:cured-leather:"+leatherTier+":exact"]:2+i,thread:1+i};
 if(i===1)ingredients.chitin=2;
 if(i>=2)ingredients.silk=i;
 RECIPES["potion-belt-"+tier]=r("leatherworking",output.name,rank,ingredients,10+i*15,output,{directOutput:true,potionBelt:true,fixedMaterialTier:true,source:i===0?"starter":"trainer"});
}

// Armor trades: flexible hide armor belongs to the leatherworker; forged or rigid
// plate/scale assemblies belong to the smith. Keep old recipe IDs for learned recipes.
Object.assign(MATERIALS,{
 "armor-straps":m("Armor Straps","common","leather organic armor-component"),
 "armor-underpadding":m("Armor Underpadding","common","organic leather armor-component"),
 "armor-rivets":m("Armor Rivets","common","metal armor-component")
});
const armorTrade=(key,recipe)=>{RECIPES[key]={...recipe,armorTrade:true};return RECIPES[key];};
armorTrade("armor-straps",r("leatherworking","Armor Straps",1,{"tag:cured-leather":1,thread:1},10,mat("armor-straps",4),{fixedMaterialTier:true}));
armorTrade("armor-underpadding",r("leatherworking","Armor Underpadding",1,{"tag:cured-leather":1,"tag:cloth":2,thread:1},15,mat("armor-underpadding",2),{fixedMaterialTier:true}));
armorTrade("armor-rivets",r("blacksmithing","Armor Rivets",1,{"tag:forge-metal":1},10,mat("armor-rivets",6),{fixedMaterialTier:true}));
const nativeArmor=(id,profession,name,rank,type,ingredients,minutes,structure,talent)=>armorTrade(id,r(profession,name,rank,ingredients,minutes,{lookup:name,type:"equipment",system:{type:{value:type}}},{gearCategory:"armor",runeStructure:structure,qualitySetsRarity:true,...(talent?{talent}:{})}));
nativeArmor("padded-armor","tailoring","Padded Armor",1,"light",{"tag:cloth":4,thread:2},60,["tag:cloth"]);
nativeArmor("hide-armor","leatherworking","Hide Armor",2,"medium",{"tag:cured-leather":5,"armor-straps":2,thread:2},90,["tag:cured-leather"]);
nativeArmor("studded-leather","leatherworking","Studded Leather Armor",3,"light",{"tag:cured-leather":4,"armor-rivets":6,thread:2},120,["tag:cured-leather"]);
const smithArmor=(id,name,rank,type,metal,straps,padding,rivets,minutes,talent)=>nativeArmor(id,"blacksmithing",name,rank,type,{"tag:forge-metal":metal,"armor-straps":straps,"armor-underpadding":padding,"armor-rivets":rivets},minutes,["tag:forge-metal"],talent);
smithArmor("chain-shirt","Chain Shirt",2,"medium",5,2,1,2,120);
smithArmor("scale-mail-metal","Scale Mail",3,"medium",6,3,1,4,180);
smithArmor("breastplate","Breastplate",4,"medium",8,3,1,4,240);
smithArmor("half-plate","Half Plate Armor",6,"medium",12,5,2,6,360,"1-1");
smithArmor("ring-mail","Ring Mail",2,"heavy",5,3,2,4,150);
smithArmor("chain-mail","Chain Mail",4,"heavy",9,4,2,4,240);
smithArmor("splint-armor","Splint Armor",6,"heavy",12,5,2,8,360,"1-1");
smithArmor("plate-armor","Plate Armor",8,"heavy",16,6,3,10,480,"1-3");
armorTrade("armor",{...RECIPES.armor,output:{...RECIPES.armor.output,system:{type:{value:"light"}}},gearCategory:"armor"});
armorTrade("shield",{...RECIPES.shield,ingredients:{"tag:forge-metal":3,"armor-straps":1,"armor-rivets":2},output:{...RECIPES.shield.output,system:{type:{value:"shield"}}},gearCategory:"armor"});
for(const id of ["chitinarmor","chitin-breastplate","scale-mail","dragon-scale-mail"]){
 const recipe=RECIPES[id],ingredients={...recipe.ingredients};
 delete ingredients.leather;
 Object.assign(ingredients,{"tag:forge-metal":id==="dragon-scale-mail"?3:2,"armor-straps":id==="dragon-scale-mail"?4:2,"armor-underpadding":id==="chitinarmor"?1:2,"armor-rivets":id==="dragon-scale-mail"?6:4});
 armorTrade(id,{...recipe,profession:"blacksmithing",ingredients,gearCategory:"armor"});
}
armorTrade("dragonarmor",{...RECIPES.dragonarmor,talent:"0-3",ingredients:{...RECIPES.dragonarmor.ingredients,"armor-straps":2},gearCategory:"armor"});
for(const recipe of Object.values(RECIPES))if(recipe.armorTrade&&recipe.output)recipe.output.img=recipe.output.material?materialIcon(recipe.output.material,MATERIALS[recipe.output.material]):craftedIcon(recipe,recipe.output);

// The harpoon uses its own weapon data rather than an unrelated native spear template.
RECIPES.harpoon.output=carvedWeapon("Monster Harpoon","spear","simpleM",6,"piercing",["thr","ver"],{value:20,long:60},8);
RECIPES.harpoon.output.system.description.value="<p>A barbed harpoon fitted with a tether for securing a struck creature.</p>";
RECIPES.harpoon.output.img=craftedIcon(RECIPES.harpoon,RECIPES.harpoon.output);
RECIPES.harpoon.directOutput=true;
for(const recipe of Object.values(RECIPES))if(recipe.output?.system?.description?.value)recipe.output.system.description.value=immersiveItemDescription(recipe.output.system.description.value);

// Progression catalog v1: existing learned recipe IDs remain valid.
for(const [id,recipe] of Object.entries(RECIPES))RECIPES[id]=paceRecipe(recipe);
// Standard equipment must become available before the magical endgame.
for(const [id,rank] of Object.entries({"armor":3,"shield":3,"hide-armor":4,"chain-shirt":5,"ring-mail":5,"studded-leather":8,"scale-mail-metal":8,"chain-mail":10,"breastplate":12,"splint-armor":14,"half-plate":16,"plate-armor":18})){
 const recipe=RECIPES[id];if(!recipe)continue;recipe.rank=rank;recipe.xp=10+Math.floor(rank/5)*3;recipe.source="trainer";delete recipe.talent;
}
for(const [id,talent] of [["cure-mythic","0-3"],["cut-mythic","2-3"]]){if(RECIPES[id]){RECIPES[id].rank=45;RECIPES[id].talent=talent;}}
const addProgressionRecipe=(id,recipe)=>{
 if(RECIPES[id])throw Error("Duplicate progression recipe "+id);
 RECIPES[id]={...recipe,progressionVersion:1,output:{...recipe.output,img:recipe.output.material?materialIcon(recipe.output.material,MATERIALS[recipe.output.material]):craftedIcon(recipe,recipe.output)}};
};
MATERIALS["leather-uncommon"]={...m("Uncommon Cured Leather","uncommon","hide organic cured-leather"),img:materialIcon("leather-uncommon",m("Uncommon Cured Leather","uncommon","hide organic cured-leather"))};
addProgressionRecipe("cure-uncommon",r("leatherworking","Cure Uncommon Hide",5,{"tag:raw-hide:uncommon:exact":2},30,mat("leather-uncommon",2),{source:"trainer",fixedMaterialTier:true,talent:"0-0"}));
// Six material grades provide repeatable equipment upgrades for each combat role.
// The native base item supplies attack activities, weapon properties and armor requirements.
const forgeGrades=["common","uncommon","rare","epic","legendary","mythic"];
const forgeNames=["","Tempered ","Mithral ","Adamantine ","Astral ","Voidmetal "];
const hideNames=["","Reinforced ","Runewoven ","Exalted ","Sovereign ","Planar "];
const weaponFamilies=[
 ["dagger","Dagger","simpleM",2],["mace","Mace","simpleM",3],["spear","Spear","simpleM",3],
 ["quarterstaff","Quarterstaff","simpleM",2],["handaxe","Handaxe","simpleM",3],["light-hammer","Light Hammer","simpleM",2],
 ["shortsword","Shortsword","martialM",4],["rapier","Rapier","martialM",4],["longsword","Longsword","martialM",5],
 ["battleaxe","Battleaxe","martialM",5],["warhammer","Warhammer","martialM",5],["greatsword","Greatsword","martialM",7],
 ["greataxe","Greataxe","martialM",7],["maul","Maul","martialM",7],["glaive","Glaive","martialM",6],
 ["shortbow","Shortbow","simpleR",3],["longbow","Longbow","martialR",5],["light-crossbow","Light Crossbow","simpleR",4],["heavy-crossbow","Heavy Crossbow","martialR",6]
];
for(const [key,name,category,metal] of weaponFamilies){
 for(let i=0;i<forgeGrades.length;i++){
  if(i===0&&key==="dagger")continue;
  const tier=forgeGrades[i],rank=i===0?(category.startsWith("martial")?3:1):TIER_RANKS[i]+(category.startsWith("martial")?2:0);
  const label=forgeNames[i]+name,tag="tag:forge-metal:"+tier+":exact",ingredients={[tag]:metal+Math.floor((i+1)/2)};
  if(category.endsWith("R")){ingredients.thread=2+i;ingredients.wood=3+i;}
  else if(metal>=4)ingredients["armor-straps"]=1;
  addProgressionRecipe("forge-"+key+"-"+tier,r("blacksmithing",label,rank,ingredients,60+30*i,{lookup:name,name:label,type:"weapon",system:{type:{value:category}}},{source:rank===1?"starter":"trainer",constructionRank:[1,4,4,6,8,10][i],runeStructure:[tag],qualitySetsRarity:true,gearCategory:"weapon",xp:10+i*5}));
 }
}
const armorFamilies=[
 ["armor","Leather Armor","light","leatherworking"],["studded-leather","Studded Leather Armor","light","leatherworking"],["hide-armor","Hide Armor","medium","leatherworking"],
 ["padded-armor","Padded Armor","light","tailoring"],["chain-shirt","Chain Shirt","medium","blacksmithing"],["scale-mail-metal","Scale Mail","medium","blacksmithing"],
 ["breastplate","Breastplate","medium","blacksmithing"],["half-plate","Half Plate Armor","medium","blacksmithing"],["ring-mail","Ring Mail","heavy","blacksmithing"],
 ["chain-mail","Chain Mail","heavy","blacksmithing"],["splint-armor","Splint Armor","heavy","blacksmithing"],["plate-armor","Plate Armor","heavy","blacksmithing"],["shield","Shield","shield","blacksmithing"]
];
for(const [key,name,type,profession] of armorFamilies){
 const base=RECIPES[key];if(!base)continue;
 for(let i=1;i<forgeGrades.length;i++){
  const tier=forgeGrades[i],rank=Math.max(base.rank,TIER_RANKS[i]+(type==="heavy"&&key==="plate-armor"?3:0));if(i===1&&base.rank>10)continue;
  const tag=(profession==="blacksmithing"?"tag:forge-metal":profession==="tailoring"?"tag:cloth":"tag:cured-leather")+":"+tier+":exact";
  const ingredients={...base.ingredients};const primary=Object.keys(ingredients).find(k=>k.startsWith(profession==="blacksmithing"?"tag:forge-metal":profession==="tailoring"?"tag:cloth":"tag:cured-leather"));if(!primary)continue;
  ingredients[tag]=ingredients[primary]+Math.floor((i+1)/2);delete ingredients[primary];
  const label=(profession==="blacksmithing"?forgeNames:hideNames)[i]+name;
  addProgressionRecipe("upgrade-"+key+"-"+tier,r(profession,label,rank,ingredients,base.minutes+30*i,{lookup:base.output.lookup??name,name:label,type:"equipment",system:{type:{value:type}}},{source:"trainer",armorTrade:true,gearCategory:"armor",runeStructure:[tag],qualitySetsRarity:true,xp:12+i*6}));
 }
}
for(const [id,name,rank,tier,herbs] of [["greater","Potion of Greater Healing",12,"uncommon",3],["superior","Potion of Superior Healing",25,"rare",4],["supreme","Potion of Supreme Healing",38,"epic",5]]){
 addProgressionRecipe("healing-"+id,r("alchemy",name,rank,{["tag:botanical:"+tier]:herbs,solvent:2,vial:1},30,{lookup:name,type:"consumable"},{source:"trainer",restorative:true,xp:15+Math.floor(rank/2)}));
}
for(const [i,tier] of forgeGrades.entries()){
 if(!i)continue;
 const rank=TIER_RANKS[i]+2, label=["","Trail","Hunter's","Expedition","Sovereign","Planar"][i]+" Rations";
 addProgressionRecipe("rations-"+tier,r("cooking",label,rank,{["tag:food:"+tier]:2,herb:1},1,result(label,mealDescription(meal(1,2+i*2)),"consumable",{rarity:["common","uncommon","rare","veryRare","legendary","artifact"][i]}),{source:"trainer",meal:meal(1,2+i*2),primaryIngredient:"tag:food:"+tier,xp:10+i*5}));
}
for(const [i,tier] of forgeGrades.entries()){
 if(!i)continue;
 const rank=TIER_RANKS[i]+2,label=["","Preserved Curio","Restored Antiquity","Ancient Artifact","Sovereign Relic","Planar Relic"][i];
 addProgressionRecipe("restore-relic-"+tier,r("archaeology",label,rank,{relic:2+i,["tag:essence:"+tier]:1,solvent:1,cloth:1},30+i*15,result(label,"A carefully restored relic, ready for appraisal and trade.","loot",{rarity:["common","uncommon","rare","veryRare","legendary","artifact"][i]}),{source:"trainer",xp:12+i*6}));
}

// Basic refining is standard instruction, never a random recipe bottleneck.
for(const [i,tier] of forgeGrades.entries()){
 const ids=[i===0?"cure":"cure-"+tier,i===0?"smelt":i===1?"smelt-silver":"refine-"+tier,i===0?"weave-cloth":"weave-cloth-"+tier,"cut-"+tier];
 for(const id of ids){
  const recipe=RECIPES[id];if(!recipe)continue;
  recipe.rank=TIER_RANKS[i];recipe.source=i?"trainer":"starter";recipe.fixedMaterialTier=true;
  if(i===0)delete recipe.talent;
  if(id==="cure"||id.startsWith("cure-"))recipe.ingredients={["tag:raw-hide:"+tier+":exact"]:2};
  // Material grade, not a capstone or rare random drop, controls basic processing.
  if(i>0)delete recipe.talent;
 }
}
if(RECIPES.alloy){RECIPES.alloy.ingredients={metal:1,"silver-ingot":1,coal:1};RECIPES.alloy.output.qty=2;RECIPES.alloy.rank=5;RECIPES.alloy.source="trainer";RECIPES.alloy.fixedMaterialTier=true;}
// Standard item grades are explicit, including native equipment templates.
// Rank and material rarity are distinct: ordinary plate remains Common.
// High-grade stock produces more fittings per unit, with the same component IDs.
for(const [i,tier] of forgeGrades.entries()){
 if(!i)continue;
 for(const [id,tag] of [["armor-straps","cured-leather"],["armor-rivets","forge-metal"],["armor-underpadding","cured-leather"]]){
  const base=RECIPES[id],qty=base.output.qty+i*(id==="armor-rivets"?3:2);
  const ingredients={...base.ingredients,["tag:"+tag+":"+tier+":exact"]:1};
  delete ingredients["tag:"+tag];
  addProgressionRecipe(id+"-"+tier,r(base.profession,base.name+" x"+qty,TIER_RANKS[i]+1,ingredients,base.minutes,mat(id,qty),{source:"trainer",fixedMaterialTier:true}));
 }
}
// Late restoration uses familiar 2014 consumables, with better yield per vial.
for(const [rank,tier,count] of [[37,"legendary",2],[47,"mythic",3]]){
 const name="Supreme Healing - "+count+" doses";
 addProgressionRecipe("distill-"+tier,r("alchemy",name,rank,{["tag:botanical:"+tier+":exact"]:5,solvent:count,vial:count},60,
  {lookup:"Potion of Supreme Healing",type:"consumable",system:{rarity:"veryRare"},doses:count},{source:"trainer",talent:"0-3",restorative:true}));
}
// Excavated stones still need a gemcutter before they can power runes.
for(const [i,tier] of forgeGrades.entries()){
 const rank=TIER_RANKS[i]+3,stone=i===1?"gem":"rawjewel-"+tier;
 addProgressionRecipe("excavate-"+tier,r("archaeology","Recover "+MATERIALS[stone].name,rank,
  {relic:2+i,[i===0?"iron":i===1?"silver":"ore-"+tier]:2,solvent:1},45,mat(stone),{source:"trainer",talent:"1-0",fixedMaterialTier:true}));
}
const nativeGrades=["common","uncommon","rare","veryRare","legendary","artifact"];
for(const [id,recipe] of Object.entries(RECIPES)){
 const grade=forgeGrades.findIndex(t=>id.endsWith("-"+t));
 if((id.startsWith("forge-")||id.startsWith("upgrade-"))&&grade>=0){
  recipe.output.system??={};recipe.output.system.rarity=nativeGrades[grade];recipe.standardGrade=forgeGrades[grade];
 }
 if(id==="healing"||id.startsWith("healing-")){
  const g=({"healing":0,"healing-greater":1,"healing-superior":2,"healing-supreme":3})[id];
  if(g!=null){recipe.rank=[1,7,17,27][g];recipe.source=g?"trainer":"starter";recipe.output.system??={};recipe.output.system.rarity=nativeGrades[g];recipe.restorative=true;
   recipe.ingredients={["tag:botanical:"+forgeGrades[g]+":exact"]:2+g,...(g?{solvent:1}:{}),vial:1};}
 }
 // All paid recipe runs are comparable by tier and cost; batch output does
 // not multiply XP. Long, material-intensive crafts earn a modest premium.
 const band=professionTierRank(recipe.rank),units=Object.values(recipe.ingredients??{}).reduce((n,q)=>n+Number(q||0),0);
 const base=[12,15,18,23,28,35][band],premium=Math.min(8,Math.max(0,Math.floor((units-3)*1.25)));
 recipe.xp=base+premium;
}
// Rankable endgame refinements keep established talent keys and earned points.
for(const profession of ["blacksmithing","alchemy","enchanting","leatherworking","tailoring","archaeology"]){
 const def=PROFESSIONS[profession];
 for(const branch of def.branches){
  const perks=["4% per point to preserve one main ingredient.","+2 quality percentage points per point, or 2% extra conservation for fixed grades.","3% per point to preserve one other ingredient (or a main ingredient for single-material recipes)."];
  branch.nodes.slice(0,3).forEach((node,j)=>{
   node.max=6;node.rankStep=4;
   node.description+=" "+perks[j]+" Applies to "+branch.name+" recipes. Single-unit material crafts roll for an extra output instead.";
  });
  branch.nodes.push({name:branch.name+" Mastery",rank:36,max:5,rankStep:3,description:"+2 quality percentage points per rank in this branch. Fixed grades gain conservation instead."});
 }
 def.capstoneDescription="Gain +5 percentage points to crafting quality in this profession. Existing recipe unlocks are retained.";
}
export function advancedCraftQuality(state,recipe){
 const p=state?.learned?.[recipe.profession];if(!p||!["blacksmithing","alchemy","enchanting","leatherworking","tailoring","archaeology"].includes(recipe.profession))return 0;
 const mastery=recipe.specialty!=null?0:Math.min(10,[0,1,2].reduce((sum,i)=>sum+2*Math.min(5,Math.max(0,Number(p.talents?.[i+"-4"])||0)),0));
 return craftSpecialty(p,recipe).quality+mastery+(p.talents?.capstone?5:0);
}

function specialtyIndex(id,r){
 switch(r.profession){
  case "blacksmithing":return r.output.type==="weapon"?0:r.output.type==="equipment"?1:2;
  case "leatherworking":return id.startsWith("armor-")?1:r.potionBelt||id.startsWith("upgrade-")?2:0;
  case "tailoring":return r.inventoryBag||id==="bandage"?1:r.output.material?2:0;
  case "enchanting":return r.runeCategory==="weapon"?0:id.startsWith("cut-")||id==="essence-focus"?2:1;
  case "alchemy":return r.restorative||id==="antidote"?0:["poison","widow","spore-smoke"].includes(id)?1:2;
  case "archaeology":return id.startsWith("excavate-")?1:id==="restoration-record"||id==="treasure-restoration"?0:2;
 }
}
for(const [id,r] of Object.entries(RECIPES)){
 const branch=specialtyIndex(id,r);
 if(branch!==undefined)r.specialty=branch;
 if(id.startsWith("upgrade-")){
  const shield=r.output.system.type.value==="shield";
  r.constructionAC=({rare:1,epic:1,legendary:shield?1:2,mythic:shield?1:2})[r.standardGrade]??0;
 }
}
export function craftSpecialty(p,r){
 const points=j=>Math.min(6,Math.max(0,Number(p?.talents?.[r.specialty+"-"+j])||0));
 const fixed=r.fixedMaterialTier||r.fishingGear||r.output?.system?.rarity==="artifact";
 const bonus=2*(points(1)+Math.min(5,points(4)));
 return {main:4*points(0)+(fixed?bonus:0),quality:fixed?0:bonus,other:3*points(2)};
}
export function extraStock(p,r,records,rng=Math.random){
 if(!r.fixedMaterialTier||!r.output?.material||records.length!==1)return 0;
 const {main,other}=craftSpecialty(p,r);
 return main+other>0&&rng()*100<main+other?1:0;
}
export function specialtyRefunds(p,r,records,rng=Math.random){
 const saved=new Map(),bonus=craftSpecialty(p,r);
 if(!bonus.main&&!bonus.other)return saved;
 const rows=records.filter(x=>!x.extra&&Object.hasOwn(r.ingredients,x.key));
 const key=r.runeStructure?.find(k=>r.ingredients[k])??r.primaryIngredient??Object.keys(r.ingredients)[0];
 const main=rows.find(x=>x.key===key),other=rows.find(x=>x.key!==key)??rows[1];
 let remaining=rows.length;
 for(const [row,chance] of [[main,bonus.main],[other,bonus.other]]){
  if(row&&remaining>1&&chance&&rng()*100<chance){
   saved.set(row.id,(saved.get(row.id)??0)+1);remaining--;
  }
 }
 return saved;
}
