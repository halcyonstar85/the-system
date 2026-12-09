import {materialIcon,runeIcon} from "./item-icons.mjs";
import {nativeItemRarity,setNativeRarity} from "./item-rarity-frame.mjs";
export const RETIRED=new Set(["engineering","inscription","salvaging","herbalism","jewelcrafting"]);
export const OLD_RECIPES=new Set(["rune","ward","mechanism","web","ink","glyph"]);
export const TIERS=["common","uncommon","rare","epic","legendary","mythic"];
const NATIVE=["common","uncommon","rare","veryRare","legendary","artifact"];
export const nativeRarity=t=>NATIVE[TIERS.indexOf(t)]??"common";
export const JEWELS={},JEWEL_RECIPES={};
for(const [i,tier] of TIERS.entries()){
 const label=["Chipped","Polished","Fine","Pristine","Sovereign","Mythic"][i],raw=i===1?"gem":"rawjewel-"+tier,cut="jewel-"+tier;
 if(i!==1)JEWELS[raw]={name:"Uncut "+label+" Jewel",rarity:tier,tags:["gem","uncut-jewel"],img:materialIcon("gem")};
 JEWELS[cut]={name:label+" Jewel",rarity:tier,tags:["gem","rune-jewel"],img:materialIcon("gem")};
 JEWEL_RECIPES["cut-"+tier]={profession:"enchanting",name:"Cut "+label+" Jewel",rank:[1,2,4,6,8,10][i],ingredients:{[raw]:1},minutes:15+15*i,output:{material:cut,qty:1},...(i?{talent:i===5?"capstone":"2-"+(i-1)}:{})};
}
const def=(name,category,tier,kind,description,rank,talent,ingredients,extra={})=>({name,category,tier,kind,description,rank,talent,ingredients,...extra});
const req=(tier,extra)=>({["jewel-"+tier]:1,...extra});
export const RUNES={
 "weapon-refinement":def("Weapon Rune of Refinement","weapon","uncommon","enhance","+1 to weapon attack and damage rolls; raises rarity by one tier, at least Uncommon.",2,"0-0",req("uncommon",{crystal:1})),
 "armor-refinement":def("Armor Rune of Refinement","armor","uncommon","enhance","+1 AC; raises rarity by one tier, at least Uncommon.",2,"1-0",req("uncommon",{crystal:1})),
 "accessory-refinement":def("Accessory Rune of Refinement","accessory","uncommon","enhance","+1 to saving throws while equipped and attuned; raises rarity by one tier.",2,"1-0",req("uncommon",{crystal:1}),{attune:true}),
 life:def("Weapon Rune of Lifedrain","weapon","epic","manual","Once per turn on a hit, deal an extra 1d4 necrotic damage and regain HP equal to that damage actually dealt. Requires attunement. Resolve manually.",8,"0-3",req("epic",{"tag:essence:epic":1,spectral:1}),{attune:true}),
 frostbind:def("Weapon Rune of Frostbinding","weapon","epic","manual","Once per turn on a hit, roll a d6. On a 6, target makes DC 15 Constitution save or its speed becomes 0 until the start of your next turn. Requires attunement. Resolve manually.",8,"0-3",req("epic",{"tag:essence:epic":2}),{attune:true}),
 widow:def("Weapon Rune of the Widow","weapon","epic","manual","Once per turn on a hit, roll a d6. On a 6, target makes DC 15 Constitution save or is poisoned until the end of its next turn. Requires attunement. Resolve manually.",8,"0-3",req("epic",{umbral:1,dridervenom:1}),{attune:true}),
 dread:def("Weapon Rune of Dread","weapon","legendary","manual","Once per turn on a hit, roll a d6. On a 6, target makes DC 16 Wisdom save or is frightened of you until the end of its next turn. Requires attunement. Resolve manually.",8,"0-3",req("legendary",{"tag:essence:legendary":1,psychic:1}),{attune:true}),
 renewal:def("Armor Rune of Renewal","armor","legendary","manual","Once per long rest when reduced to 0 HP but not killed outright, drop to 1 HP instead. Requires attunement. Resolve manually.",8,"1-3",req("legendary",{"tag:essence:legendary":1,radiant:1}),{attune:true}),
 aegis:def("Accessory Rune of the Eternal Aegis","accessory","mythic","manual","Once per long rest when you fail a saving throw, choose to succeed instead. Requires attunement. Resolve manually.",10,"capstone",req("mythic",{"tag:essence:mythic":1,radiant:2}),{attune:true}),
 clarity:def("Shatter Rune of Clarity","consumable","common","buff","+1 to ability checks for 10 minutes. Shatter as an action; affects only you.",1,null,req("common",{fey:1}),{seconds:600,changes:[{key:"system.rolls.ability.check.bonus",mode:2,value:"1",priority:20}]}),
 resolve:def("Shatter Rune of Resolve","consumable","uncommon","buff","+1 to saving throws for 10 minutes. Shatter as an action; affects only you.",2,"1-0",req("uncommon",{radiant:1}),{seconds:600,changes:[{key:"system.rolls.ability.save.bonus",mode:2,value:"1",priority:20}]}),
 vigor:def("Shatter Rune of Vigor","consumable","rare","buff","+10 feet walking speed for 10 minutes. Shatter as an action; affects only you.",4,"1-1",req("rare",{elemental:1}),{seconds:600,changes:[{key:"system.attributes.movement.speeds.walk",mode:2,value:"10",priority:20}]}),
 fortitude:def("Shatter Rune of Fortitude","consumable","epic","buff","+2 to saving throws for 1 minute. Shatter as an action; affects only you.",6,"1-2",req("epic",{"tag:essence:epic":1}),{seconds:60,changes:[{key:"system.rolls.ability.save.bonus",mode:2,value:"2",priority:20}]})
};
for(const [damage,title] of [["acid","Corrosion"],["cold","Frost"],["fire","Flame"],["lightning","Storm"],["thunder","Thunder"]]){
 RUNES["strike-"+damage]=def("Weapon Rune of "+title,"weapon","rare","damage","Weapon attacks deal an extra 1d4 "+damage+" damage.",4,"0-1",req("rare",{elemental:2}),{damage});
 for(const category of ["armor","accessory"])RUNES[category+"-"+damage]=def(category[0].toUpperCase()+category.slice(1)+" Rune of "+title+" Ward",category,"epic","resistance","While equipped and attuned, grants resistance to "+damage+" damage.",6,"1-2",req("epic",{elemental:2}),{damage,attune:true});
}
Object.assign(RUNES,{
 "ancient-worldbreaker":def("Ancient Rune of the Worldbreaker","weapon","legendary","manual","Requires attunement. Once per long rest after a hit, deal an additional 4d6 force damage. Huge or smaller target must succeed on DC 17 Strength save or fall prone.",null,null,{}, {ancient:true,attune:true}),
 "ancient-phoenix":def("Ancient Rune of the Phoenix","armor","legendary","manual","Requires attunement. Once per long rest when reduced to 0 HP without dying outright, instead regain 3d8+5 HP.",null,null,{}, {ancient:true,attune:true}),
 "ancient-void":def("Ancient Rune of the Voidwalker","accessory","legendary","manual","Requires attunement. Once per long rest as a bonus action teleport up to 60 feet to an unoccupied space you see; gain resistance to all damage except force until start of your next turn.",null,null,{}, {ancient:true,attune:true}),
 "ancient-starfall":def("Ancient Rune of Starfall","weapon","mythic","manual","Requires attunement. Once per long rest on a critical hit, target and creatures of your choice within 10 feet take 4d8 radiant damage (DC 18 Dexterity save for half).",null,null,{}, {ancient:true,attune:true}),
 "ancient-stasis":def("Ancient Rune of Stasis","armor","mythic","manual","Requires attunement. Once per long rest as a reaction when you take damage, reduce that instance of damage to zero.",null,null,{}, {ancient:true,attune:true}),
 "ancient-fates":def("Ancient Rune of the Fates","accessory","mythic","manual","Requires attunement. Once per long rest after you or a creature you see within 30 feet rolls a d20 for an attack, check, or save, before outcome is resolved, replace the roll with a 20 or 1.",null,null,{}, {ancient:true,attune:true})
});
export function runeCapacity(tier){return [1,1,2,2,3,4][Math.max(0,TIERS.indexOf(tier))];}
export function validateRuneSet(recipe,ids,capacity){
 if(!Array.isArray(ids)||ids.length>capacity||new Set(ids).size!==ids.length)throw Error("Rune capacity exceeded or duplicate rune selected.");
 if(ids.some(id=>!runeEligible(recipe,id)))throw Error("Incompatible rune category.");
 if(ids.filter(id=>RUNES[id].ancient).length>1)throw Error("Only one Ancient Rune per item.");
 if(ids.filter(id=>RUNES[id].kind==="enhance").length>1)throw Error("Refinement bonuses do not stack.");
 return ids;
}
export const runeMaterialId=id=>"runestone-"+id;
export function runeMaterials(){return Object.fromEntries(Object.entries(RUNES).filter(([,r])=>r.category!=="consumable").map(([id,r])=>[runeMaterialId(id),{name:r.name,rarity:r.tier,tags:["rune","rune-"+r.category,...(r.ancient?["ancient-rune"]:[])],rune:id,description:r.description+(r.ancient?" Ancient Rune — loot only; cannot be manufactured.":""),img:runeIcon(r.category)}]));}
export function runeConsumable(id){const r=RUNES[id];return {name:r.name,type:"consumable",img:runeIcon(r.category),system:{type:{value:"other"},source:{rules:"2014"},rarity:nativeRarity(r.tier),quantity:1,description:{value:"<p>"+r.description+"</p>"},uses:{max:"1",spent:0,autoDestroy:false},activities:{tsRuneShatter001:{_id:"tsRuneShatter001",type:"utility",name:"Shatter",activation:{type:"action",value:1},target:{affects:{type:"self"},template:{type:""}},range:{units:"self"}}}},flags:{"the-system":{consumable:{kind:"rune",rune:id}}}};}
export function runeRecipes(){return Object.fromEntries(Object.entries(RUNES).filter(([,r])=>!r.ancient).map(([id,r])=>["create-rune-"+id,{profession:"enchanting",name:r.name,rank:r.rank,...(r.talent?{talent:r.talent}:{}),ingredients:r.ingredients,minutes:r.rank>=8?120:r.rank>=6?60:30,output:r.category==="consumable"?runeConsumable(id):{material:runeMaterialId(id),qty:1},runeCategory:r.category}]));}
export function outputCategory(r){if(r?.fishingGear)return null;const o=r?.output;if(!o||o.material)return null;if(o.type==="weapon")return "weapon";if(o.type!=="equipment")return null;return r.gearCategory??(["light","medium","heavy","shield","natural"].includes(o.system?.type?.value)||/armor|armour|shield/i.test(o.lookup??o.name??"")?"armor":"accessory");}
export const runeEligible=(r,id)=>!!RUNES[id]&&RUNES[id].category!=="consumable"&&RUNES[id].category===outputCategory(r);
const index=v=>Math.max(0,NATIVE.indexOf(v));
const effect=(r,key,value,mode=2)=>({name:r.name,img:"icons/svg/aura.svg",transfer:true,disabled:false,changes:[{key,value:String(value),mode,priority:20}]});
export function imbueCraftedOutput(data,recipe,id){
 const r=RUNES[id];if(!runeEligible(recipe,id))throw Error("This rune does not fit the crafted item.");
 const prior=data.flags?.["the-system"]?.appliedRunes??[];if(prior.includes(id))throw Error("Duplicate rune.");
 const sys=data.system??={},category=outputCategory(recipe),props=new Set(sys.properties??[]);props.add("mgc");sys.properties=[...props];
 const base=index(nativeItemRarity(sys)),tier=TIERS.indexOf(r.tier);setNativeRarity(sys,NATIVE[Math.max(base,tier,r.kind==="enhance"&&base<4?base+1:base)]);sys.equipped=false;sys.attuned=false;if(r.attune)sys.attunement="required";
 data.effects??=[];
 if(r.kind==="enhance"){
  if(category==="weapon"){if(String(sys.magicalBonus??"").trim()&&!/^0$/.test(String(sys.magicalBonus)))throw Error("Weapon already has a magical bonus.");sys.magicalBonus="1";}
  else if(category==="armor"){sys.armor??={};if(String(sys.armor.magicalBonus??"").trim()&&!/^0$/.test(String(sys.armor.magicalBonus)))throw Error("Armor already has a magical bonus.");sys.armor.magicalBonus="1";}
  else data.effects.push(effect(r,"system.rolls.ability.save.bonus","1"));
 }
 if(r.kind==="damage"){const attacks=Object.values(sys.activities??{}).filter(a=>a.type==="attack");if(!attacks.length)throw Error("The weapon needs an attack activity to receive this rune.");for(const attack of attacks){attack.damage??={};attack.damage.parts??=[];attack.damage.parts.push({number:1,denomination:4,bonus:"",types:[r.damage],custom:{enabled:false,formula:""},scaling:{mode:""}});}}
 if(r.kind==="resistance")data.effects.push(effect(r,"system.traits.dr.value",r.damage));
 sys.description??={};sys.description.value=(sys.description.value??"")+"<hr><p><strong>"+r.name+"</strong> — "+r.description+"</p>";
 data.name+=" ["+r.name.replace(/^(Weapon|Armor|Accessory) Rune of /,"")+"]";data.flags??={};data.flags["the-system"]??={};data.flags["the-system"].appliedRunes=[...prior,id];return data;
}
export function migrateProfessionState(s){
 if(s.professionRevision===2)return s;
 s.learned??={};s.retiredProfessions??={};
 for(const k of RETIRED)if(s.learned[k]){s.retiredProfessions[k]=s.learned[k];delete s.learned[k];}
 const make=()=>({xp:0,talents:{},crafted:{},gathered:{}});
 const herbal=s.retiredProfessions.herbalism,jewel=s.retiredProfessions.jewelcrafting;
 if(herbal){s.learned.harvesting??=make();s.learned.harvesting.xp=Math.max(s.learned.harvesting.xp??0,herbal.xp??0);}
 if(jewel){s.learned.enchanting??=make();s.learned.enchanting.xp=Math.max(s.learned.enchanting.xp??0,jewel.xp??0);}
 if(s.learned.enchanting){s.retiredEnchantingTalents=s.learned.enchanting.talents??{};s.learned.enchanting.talents={};}
 for(const project of s.projects??[])if(project.profession==="jewelcrafting"){project.profession="enchanting";if(project.station?.type==="jewelcrafting")project.station.type="enchanting";}
 if(s.restCraft&&OLD_RECIPES.has(s.restCraft.recipe))delete s.restCraft;
 s.professionRevision=2;return s;
}
