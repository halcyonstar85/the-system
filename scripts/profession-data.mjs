export const THRESHOLDS=[0,30,70,120,180,250,330,420,520,630];
export const TITLES=["Novice","Beginner","Apprentice","Journeyman","Artisan","Expert","Specialist","Master","Grandmaster","Virtuoso"];
export const rankOf=x=>Math.max(1,THRESHOLDS.filter(n=>Number(x)>=n).length);
export const pointsOf=p=>Math.max(0,rankOf(p.xp)-1-Object.values(p.talents??{}).filter(Boolean).length);
const b=(name,...nodes)=>({name,nodes:nodes.map(([name,description],i)=>({name,description,rank:[2,4,6,8][i]}))});
const p=(name,category,icon,capstone,...branches)=>({name,category,icon,capstone,branches});
export const PROFESSIONS={
 blacksmithing:p("Blacksmithing","craft","hammer","Legendary Forge",
 b("Weaponsmithing",["Keen Edge","During a rest, spend a metal component to give a weapon +1 damage on its next three hits."],["Combat Forging","Use portable smithing tools to modify compatible weapons."],["Monster Weapons","Unlock monster weapon recipes."],["Master Bladesmith","Unlock advanced weapon modifications."]),
 b("Armorsmithing",["Reinforcement","During a rest, spend a metal component to absorb 3 damage from the next hit on a suit of armor."],["Field Repairs","Repair damaged gear without a workshop."],["Monster Armor","Unlock monster armor recipes."],["Master Armorer","Unlock advanced armor modifications."]),
 b("Metallurgy",["Efficient Smelting","Reduce ordinary metal ingredient costs by 20%, rounded up."],["Alloycraft","Unlock alloy recipes."],["Exotic Metals","Unlock extraplanar metal recipes."],["Master Metallurgist","Unlock exceptional alloys."])),
 alchemy:p("Alchemy","craft","flask","Philosopher's Art",
 b("Restoration",["First Aid","Unlock emergency antidotes."],["Potent Remedies","Unlock improved restorative recipes."],["Rapid Preparation","Halve restorative recipe durations."],["Master Physician","Unlock advanced restorative elixirs."]),
 b("Toxicology",["Venom Handling","Unlock basic venom recipes."],["Coating Specialist","Unlock advanced weapon coatings."],["Antitoxin Expert","Unlock improved antidotes."],["Master Toxicologist","Unlock rare monster poisons."]),
 b("Transmutation",["Reagent Study","Identify unusual reagents."],["Catalysis","Unlock elemental reagent recipes."],["Conservation","Reduce common reagent costs by 20%, rounded up."],["Master Transmuter","Unlock advanced elemental elixirs."])),
 enchanting:p("Enchanting","craft","wand-magic-sparkles","Arcane Masterwork",
 b("Imbuement",["Minor Imbuement","Unlock minor enchantments."],["Elemental Imbuement","Unlock elemental enhancements."],["Greater Imbuement","Unlock greater enhancements."],["Master Enchanter","Unlock advanced equipment enchantments."]),
 b("Runecarving",["Rune Etching","Unlock temporary runes."],["Warding Runes","Unlock defensive runes."],["Linked Runes","Unlock paired rune recipes."],["Runic Mastery","Unlock permanent runes."]),
 b("Disenchanting",["Essence Sense","Identify magical residues."],["Essence Recovery","Extract essence from an eligible magic item with GM approval."],["Refined Essence","Unlock refined essences."],["Pure Essence","Unlock exceptional essence recipes."])),
 leatherworking:p("Leatherworking","craft","shirt","Living Armor",
 b("Hideworking",["Curing","Unlock cured leather recipes."],["Tough Hide","Unlock reinforced leather."],["Monstrous Hides","Unlock exotic hide armor."],["Master Tanner","Unlock exceptional hide equipment."]),
 b("Scaleworking",["Scale Sorting","Unlock scale preparations."],["Carapace Craft","Unlock chitin gear."],["Dragon Scales","Unlock dragon scale gear."],["Master Scaleworker","Unlock advanced scale gear."]),
 b("Outfitting",["Travel Gear","Unlock protective field gear."],["Packmaker","Unlock expanded containers."],["Hazard Gear","Unlock extreme-environment clothing."],["Master Outfitter","Unlock advanced survival equipment."])),
 tailoring:p("Tailoring","craft","scissors","Threads of Fate",
 b("Spellweaving",["Mage Thread","Unlock magical cloth."],["Woven Wards","Unlock warded clothing."],["Spell Garments","Unlock spellcaster garments."],["Master Spellweaver","Unlock advanced magical robes."]),
 b("Garmentcraft",["Bandages","Unlock field dressings."],["Travel Clothing","Unlock environmental clothing."],["Fine Stitching","Unlock fine cloaks."],["Master Tailor","Unlock exceptional garments."]),
 b("Exotic Textiles",["Silkworker","Unlock monster silk."],["Spiderweave","Unlock spider silk cloaks."],["Planar Fabric","Unlock extraplanar textiles."],["Master Weaver","Unlock rare woven materials."])),
 jewelcrafting:p("Jewelcrafting","craft","gem","Starforged Jewel",
 b("Gemcutting",["Polishing","Unlock polished gemstones."],["Precision Cut","Unlock fine gems."],["Exotic Gems","Unlock rare gem recipes."],["Master Gemcutter","Unlock exceptional gems."]),
 b("Jewelry",["Setting","Unlock basic rings."],["Amulets","Unlock protective amulets."],["Monster Jewelry","Unlock monster-core jewelry."],["Master Jeweler","Unlock advanced accessories."]),
 b("Crystalcraft",["Crystal Analysis","Identify magical crystals."],["Crystal Foci","Unlock magical foci."],["Crystal Resonance","Unlock resonant crystals."],["Master Crystalcrafter","Unlock advanced crystal recipes."])),
 engineering:p("Engineering","craft","gears","Impossible Machine",
 b("Demolition",["Spark Charge","Unlock small charges."],["Controlled Blast","Unlock breaching devices."],["Elemental Charge","Unlock elemental devices."],["Master Demolitionist","Unlock advanced charges."]),
 b("Mechanisms",["Mechanic","Unlock basic mechanisms."],["Trapmaker","Unlock portable traps."],["Grapnel","Unlock grapple devices."],["Master Mechanist","Unlock advanced mechanisms."]),
 b("Extraplanar Technology",["Circuit Study","Identify unusual technology."],["Power Systems","Unlock power components."],["Portal Devices","Unlock extraplanar gadgets."],["Master Engineer","Unlock advanced devices."])),
 inscription:p("Inscription","craft","scroll","Living Script",
 b("Scrollcraft",["Scribing","Unlock basic scroll recipes."],["Arcane Ink","Unlock magical inks."],["Greater Scrolls","Unlock advanced scroll recipes."],["Master Scribe","Unlock rare scrolls."]),
 b("Glyphcraft",["Marking","Unlock temporary glyphs."],["Wards","Unlock protective glyphs."],["Linked Glyphs","Unlock linked wards."],["Master Glyphwright","Unlock advanced glyphs."]),
 b("Research",["Decipher","Study unknown writing."],["Copyist","Unlock copying recipes."],["Ancient Script","Study extraplanar scripts."],["Master Researcher","Unlock lost script recipes."])),
 harvesting:p("Harvesting","gather","knife","Perfect Harvest",
 b("Anatomy",["Careful Incision","+10 percentage points to organic recovery and +1 possible yield."],["Organ Extraction","+10 points to organ recovery."],["Precision Dissection","+15 points to rare organ recovery."],["Master Anatomist","+1 possible organic yield."]),
 b("Skinning",["Clean Cut","+10 points to hide/chitin recovery and +1 possible yield."],["Preservation","+10 points to rare hide/chitin recovery."],["Scale Extraction","+15 points to rare hide/chitin recovery."],["Master Skinner","+1 possible hide/chitin yield."]),
 b("Essence Extraction",["Essence Sense","+5 points to essence recovery."],["Essence Capture","+10 points to essence recovery."],["Soul Residue","+15 points to rare essence recovery."],["Master Extractor","+1 possible essence yield."])),
 mining:p("Mining","gather","pickaxe","Heart of the Mountain",
 b("Prospecting",["Ore Sense","Gather one additional unit from mining nodes."],["Vein Study","Access uncommon mining nodes."],["Rich Veins","Access rare mining nodes."],["Master Prospector","Gather an extra mining unit."]),
 b("Excavation",["Stonecraft","Identify unstable rock."],["Deep Mining","Access deep deposits."],["Careful Excavation","Access rare deposits."],["Master Excavator","Unlock exceptional deposits."]),
 b("Crystallography",["Crystal Sense","Identify magic crystals."],["Crystal Extraction","Access uncommon crystal nodes."],["Pure Crystals","Access rare crystal nodes."],["Master Crystallographer","Unlock exceptional crystals."])),
 herbalism:p("Herbalism","gather","leaf","Verdant Mastery",
 b("Botany",["Plant Lore","Gather one additional unit from herbalism nodes."],["Rare Flora","Access uncommon herbs."],["Exotic Flora","Access rare herbs."],["Master Botanist","Gather an extra herb."]),
 b("Cultivation",["Seed Saving","Identify viable seeds."],["Gardencraft","Unlock growing projects."],["Exotic Gardens","Unlock rare cultivation."],["Master Grower","Unlock exceptional gardens."]),
 b("Mycology",["Spore Sense","Identify fungi."],["Spore Harvest","Access uncommon fungal nodes."],["Deep Fungi","Access rare fungi."],["Master Mycologist","Unlock exceptional fungi."])),
 salvaging:p("Salvaging","gather","screwdriver-wrench","Second Life",
 b("Scavenging",["Scrap Eye","Gather one extra unit from salvage nodes."],["Rare Scrap","Access uncommon salvage."],["Planar Scrap","Access rare salvage."],["Master Scavenger","Gather one extra salvage unit."]),
 b("Dismantling",["Disassembly","Identify removable components."],["Power Extraction","Access power components."],["Precision Dismantling","Access rare components."],["Master Dismantler","Unlock exceptional salvage."]),
 b("Reconstruction",["Repair","Repair basic mechanisms."],["Refurbishment","Unlock refurbished components."],["Reassembly","Unlock advanced reconstruction."],["Master Reconstructor","Unlock exceptional reconstruction."])),
 fishing:p("Fishing","secondary","fish","Master of the Waters",
 b("Angling",["Steady Cast","+2 to fishing checks."],["Efficient Bait","Bait is retained on a failed cast."],["Double Catch","25% chance of another ordinary fish."],["Perfect Cast","Reroll a failed cast once per day."]),
 b("Lunker Hunting",["Big Game","Unlock lunker sightings at eligible spots."],["Strong Line","+2 on lunker checks."],["Monster Angler","Unlock legendary lunker sightings."],["Living Legend","Unlock exceptional lunker rewards."]),
 b("Treasure Fishing",["Lucky Hook","5% chance of ordinary treasure at eligible spots."],["Deep Waters","Access deep fishing spots."],["Relic Hunter","Improve treasure chance by 5%."],["Fortune Seeker","Unlock exceptional treasure rewards."])),
 cooking:p("Cooking","secondary","utensils","Legendary Feast",
 b("Nutrition",["Camp Cook","Unlock basic meals."],["Hearty Meals","Unlock hearty meals."],["Fortifying Meals","Unlock defensive food."],["Master Nutritionist","Unlock advanced meals."]),
 b("Exotic Cuisine",["Monster Chef","Unlock monster meat recipes."],["Aquatic Cuisine","Unlock unusual fish recipes."],["Planar Cuisine","Unlock planar cuisine."],["Master Chef","Unlock exceptional ingredients."]),
 b("Banquets",["Shared Meal","Unlock group meals."],["Feast","Unlock feast recipes."],["Grand Banquet","Unlock advanced group meals."],["Master Host","Unlock extraordinary feasts."])),
 archaeology:p("Archaeology","secondary","landmark","Keeper of Ages",
 b("Appraisal",["Relic Eye","Gather one extra unit from relic sites."],["Ancient Appraisal","Access uncommon relics."],["Planar Appraisal","Access rare relics."],["Master Appraiser","Gather another relic unit."]),
 b("Excavation",["Brushwork","Identify delicate relics."],["Careful Dig","Access buried artifacts."],["Deep Excavation","Access rare artifacts."],["Master Excavator","Unlock exceptional sites."]),
 b("Restoration",["Fragments","Identify reconstructable artifacts."],["Relic Assembly","Unlock restoration recipes."],["Ancient Devices","Unlock lost mechanisms."],["Master Restorer","Unlock exceptional restoration."]))
};
export const talentId=(branch,index)=>branch+"-"+index;
export const talentReady=(p,d,k)=>{if(p.talents?.[k]||pointsOf(p)<1)return false;if(k==="capstone")return rankOf(p.xp)>=10&&d.branches.some((b,i)=>b.nodes.every((n,j)=>p.talents?.[talentId(i,j)]));const [i,j]=k.split("-").map(Number),n=d.branches[i]?.nodes[j];return !!n&&rankOf(p.xp)>=n.rank&&(j===0||p.talents?.[talentId(i,j-1)]);};
const m=(name,rarity,tags)=>({name,rarity,tags:tags.split(" "),img:tags.includes("metal")?"icons/commodities/metal/ingot-iron.webp":tags.includes("essence")?"icons/commodities/gems/gem-faceted-round-blue.webp":"icons/commodities/materials/feather-white.webp"});
export const MATERIALS={
 iron:m("Iron Ore","common","metal ore"),silver:m("Silver Ore","uncommon","metal ore"),coal:m("Coal","common","fuel"),metal:m("Iron Ingot","common","metal"),alloy:m("Tempered Alloy","uncommon","metal"),herb:m("Medicinal Herb","common","herb reagent"),fungus:m("Cave Mushroom","common","herb reagent"),vial:m("Glass Vial","common","container"),solvent:m("Alchemical Solvent","common","reagent"),hide:m("Raw Hide","common","hide raw-hide organic"),leather:m("Cured Leather","common","hide organic"),bone:m("Bone","common","bone organic"),meat:m("Monster Meat","common","food meat organic"),tooth:m("Fang","common","bone organic"),chitin:m("Chitin","uncommon","hide chitin organic"),silk:m("Spider Silk","uncommon","fiber organic"),venom:m("Venom Sac","uncommon","venom reagent organic"),scale:m("Dragon Scale","rare","hide scale organic"),elemental:m("Elemental Essence","rare","essence reagent"),spectral:m("Spectral Essence","rare","essence reagent"),radiant:m("Radiant Essence","rare","essence reagent"),infernal:m("Infernal Ichor","rare","essence reagent"),psychic:m("Psychic Residue","rare","essence reagent"),fey:m("Glamour Dust","uncommon","essence reagent"),gel:m("Ooze Gel","uncommon","reagent organic"),sap:m("Enchanted Sap","uncommon","reagent herb"),spore:m("Magical Spore","uncommon","herb reagent"),cloth:m("Linen Cloth","common","fiber"),thread:m("Thread","common","fiber"),parchment:m("Parchment","common","paper"),ink:m("Magical Ink","uncommon","reagent"),scrap:m("Mechanical Scrap","common","metal salvage"),gear:m("Precision Gear","uncommon","salvage"),core:m("Power Core","rare","salvage essence"),gem:m("Uncut Gem","uncommon","gem"),crystal:m("Crystallized Magic","rare","gem essence"),relic:m("Relic Fragment","uncommon","relic"),driderchitin:m("Drider Chitin","rare","hide chitin organic"),silkgland:m("Silk Gland","rare","fiber organic"),dridervenom:m("Potent Venom Sac","rare","venom reagent organic"),umbral:m("Umbral Heart","epic","essence boss"),fish:m("River Trout","common","fish food"),cavefish:m("Cave Eel","uncommon","fish food"),icefish:m("Frostfin","uncommon","fish food"),feyfish:m("Glimmer Carp","rare","fish food"),planarfish:m("Voidfin","rare","fish food"),inferfish:m("Emberfin","rare","fish food"),bait:m("Fishing Bait","common","bait"),treasure:m("Waterlogged Treasure","uncommon","relic")
};
export const PROFILES={aberration:{bone:1,psychic:1},beast:{hide:2,bone:1,meat:2,tooth:1},celestial:{radiant:1},construct:{scrap:2,gear:1},dragon:{scale:3,hide:3,tooth:2,bone:2,meat:4,elemental:1},elemental:{elemental:1},fey:{fey:1,thread:1},fiend:{infernal:1,bone:1},giant:{bone:2,hide:2,meat:2},humanoid:{cloth:1,scrap:1},monstrosity:{chitin:2,bone:1,meat:1},ooze:{gel:2},plant:{sap:1,spore:1},undead:{bone:1,spectral:1},spider:{chitin:3,silk:2,venom:1},drider:{driderchitin:6,silkgland:2,dridervenom:2,umbral:1}};
const result=(name,description,type="loot",system={})=>({name,type,system:{description:{value:"<p>"+description+"</p>"},...system}});
const r=(profession,name,rank,ingredients,minutes,output,extra={})=>({profession,name,rank,ingredients,minutes,output,...extra});
const mat=(id,qty=1)=>({material:id,qty});
export const RECIPES={
 smelt:r("blacksmithing","Smelt Iron",1,{iron:2,coal:1},30,mat("metal",2)),
 alloy:r("blacksmithing","Tempered Alloy",4,{metal:3,silver:1},60,mat("alloy"),{talent:"2-1"}),
 dagger:r("blacksmithing","Dagger",1,{metal:2},60,{lookup:"Dagger",type:"weapon"}),
 shield:r("blacksmithing","Shield",2,{metal:3,leather:1},120,{lookup:"Shield",type:"equipment"}),
 harpoon:r("blacksmithing","Monster Harpoon",6,{alloy:2,tooth:2},180,result("Monster Harpoon","A tether-ready spear. Use spear statistics; the tether uses the Harpooner subclass rules.","weapon",{type:{value:"simpleM"},damage:{base:{number:1,denomination:6,types:["piercing"]}},properties:["thr","ver"],range:{value:20,long:60,units:"ft"}}),{talent:"0-2"}),
 healing:r("alchemy","Potion of Healing",1,{herb:2,vial:1},10,{lookup:"Potion of Healing",type:"consumable"}),
 antidote:r("alchemy","Antitoxin",2,{herb:2,solvent:1,vial:1},10,{lookup:"Antitoxin",type:"consumable"},{talent:"0-0",restorative:true}),
 poison:r("alchemy","Basic Poison",2,{venom:1,solvent:1},10,{lookup:"Basic Poison",type:"consumable"},{talent:"1-0"}),
 resistance:r("alchemy","Elemental Resistance Elixir",4,{elemental:2,solvent:2,vial:1},30,result("Elemental Resistance Elixir","Drink as an action; choose acid, cold, fire, lightning or thunder when crafted. Gain resistance to that type for 1 hour; GM applies effect.","consumable"),{talent:"2-1"}),
 widow:r("alchemy","Widow's Venom",8,{dridervenom:1,solvent:1},30,result("Widow's Venom","Coat one weapon or three pieces of ammunition. On the next hit within one minute, target makes DC 15 Constitution save or takes 3d6 poison damage, half on success.","consumable"),{talent:"1-3",discovery:true}),
 rune:r("enchanting","Rune of the Widow",6,{umbral:1,ink:1},120,result("Rune of the Widow","Apply to a weapon during a short rest. Once per long rest, on a hit, deal an extra 2d6 poison damage.","loot"),{talent:"0-2",discovery:true}),
 ward:r("enchanting","Warding Rune",4,{radiant:1,ink:1},60,result("Warding Rune","Consume to gain +1 AC for one minute. Does not stack with another Warding Rune.","consumable"),{talent:"1-1"}),
 cure:r("leatherworking","Cure Hide",1,{hide:2},30,mat("leather",2)),
 armor:r("leatherworking","Leather Armor",2,{leather:4,thread:2},120,{lookup:"Leather Armor",type:"equipment"},{talent:"0-0"}),
 chitinarmor:r("leatherworking","Chitinweave Armor",4,{driderchitin:4,leather:2},180,result("Chitinweave Armor","Light armor, AC 12 + Dexterity modifier. Advantage on ability checks to escape webs.","equipment",{type:{value:"light"},armor:{value:12}}),{talent:"1-1",discovery:true}),
 bandage:r("tailoring","Field Dressing",2,{cloth:2,herb:1},5,result("Field Dressing","As an action, stabilize a dying creature. Consumed on use.","consumable"),{talent:"1-0"}),
 cloak:r("tailoring","Spiderthread Cloak",4,{silk:3,silkgland:1,thread:2},120,result("Spiderthread Cloak","While worn, advantage on Strength (Athletics) checks made to climb.","equipment",{type:{value:"clothing"}}),{talent:"2-1",discovery:true}),
 ring:r("jewelcrafting","Silver Ring",2,{silver:2,gem:1},60,result("Silver Ring","A finely crafted silver ring.","equipment",{type:{value:"ring"}}),{talent:"1-0"}),
 pendant:r("jewelcrafting","Umbral Pendant",6,{umbral:1,silver:2},120,result("Umbral Pendant","Requires attunement. Once per long rest, as an action, become invisible until the end of your next turn or until you attack or cast a spell.","equipment",{type:{value:"trinket"},attunement:"required"}),{talent:"1-2",discovery:true}),
 mechanism:r("engineering","Precision Gear",1,{scrap:3},30,mat("gear")),
 web:r("engineering","Web Launcher",4,{silkgland:1,gear:2,metal:1},90,result("Web Launcher","As an action, target a creature within 30 feet. DC 13 Dexterity save or restrained by web until it uses an action to succeed on a DC 13 Strength check. Single-use device.","consumable"),{talent:"1-1",discovery:true}),
 ink:r("inscription","Magical Ink",1,{fey:1,solvent:1,vial:1},10,mat("ink")),
 glyph:r("inscription","Protective Glyph",4,{ink:1,parchment:1,radiant:1},30,result("Protective Glyph","As an action, place a ward. The first ally to step on it gains 5 temporary hit points. Lasts 1 hour.","consumable"),{talent:"1-1"}),
 meal:r("cooking","Camp Meal",1,{"tag:food":2,herb:1},30,result("Camp Meal","During a short rest, consume to gain 2 temporary hit points until the next long rest.","consumable")),
 fishmeal:r("cooking","Fisherman's Feast",4,{"tag:fish":3,herb:1},30,result("Fisherman's Feast","Up to four creatures eating together during a rest gain 5 temporary hit points until their next long rest.","consumable"),{talent:"1-1"}),
 dragonfeast:r("cooking","Dragonfire Feast",8,{"tag:dragon-meat:epic":3,herb:2},60,result("Dragonfire Feast","Up to four creatures sharing this feast during a rest gain 12 temporary hit points and advantage on their next saving throw against being frightened before their next long rest. Apply manually.","consumable",{rarity:"veryRare"}),{talent:"1-3"}),
 dragonarmor:r("leatherworking","Dragonhide Armor",8,{"tag:dragon-hide:epic":4,"tag:dragon-scale:epic":2,thread:2},480,result("Dragonhide Armor","Light armor, AC 13 + Dexterity modifier. Requires attunement. While worn and attuned, advantage on saving throws against the Frightful Presence of dragons. Apply advantage manually.","equipment",{type:{value:"light"},armor:{value:13},rarity:"veryRare",attunement:"required"}),{talent:"1-3"}),
 relic:r("archaeology","Reassembled Relic",4,{relic:3,solvent:1},60,result("Reassembled Relic","An ancient restored object. The GM determines its provenance and value."),{talent:"2-1"})
};
export const FISH_TABLES={freshwater:["fish","fish","fish"],underground:["cavefish","cavefish","fish"],frozen:["icefish","icefish","fish"],fey:["feyfish","fish","fish"],extraplanar:["planarfish","cavefish","fish"],infernal:["inferfish","cavefish","fish"]};
export const CONTRACTS={medical:{name:"Crimson Hawks — Medical Supplies",profession:"alchemy",material:null,recipe:"healing",quantity:3,xp:20},mining:{name:"Mining Corps — Mineral Survey",profession:"mining",material:"crystal",quantity:2,xp:20},salvage:{name:"Pact of the Hammer — Salvage",profession:"salvaging",material:"gear",quantity:3,xp:20},fish:{name:"Guild Kitchen — Fresh Catch",profession:"fishing",material:"fish",quantity:5,xp:20}};
