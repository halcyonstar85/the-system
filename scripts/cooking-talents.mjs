import {mealIngredientBonuses} from "./edible-materials.mjs";
import {scaleMealBaseEffects,mealBaseDescription} from "./meal-base-effects.mjs";
import {tierRank,nativeItemRarity} from "./item-rarity-frame.mjs";
export const FOOD_HP=[2,4,6,8,10,12];
export const foodBaselineHP=rarity=>FOOD_HP[tierRank(rarity)]??FOOD_HP[0];
export function baseMealHP(meal,rarity){return Math.max(Number(meal?.hp)||0,foodBaselineHP(rarity));}
export const WIZARD_TEA_TEXT="On your next completed short rest before a long rest, regain all expended regular spell slots and you may change your prepared Wizard spells. This does not grant other long-rest benefits.";
export const COOKING_CAPSTONE="Apply your unlocked Monster Cuisine and Presentation quality bonuses to bulk crafting. Bulk crafts still roll independently.";
export const COOKING_BRANCHES=[
 {name:"Hearthcraft",icon:"fire",nodes:[
  {name:"Hearty Meals",rank:1,max:5,description:"+1 temporary HP per point; timed food effects last 5% longer per point (up to 25%)."},
  {name:"Resourceful Cook",rank:2,max:5,description:"Chance to save one primary ingredient after crafting: 6% at rank 1 (up to 33%)."},
  {name:"Fortifying Meals",rank:3,max:1,description:"Optionally add one extra primary ingredient to double the meal's numeric effects and durations."}
 ]},
 {name:"Monster Cuisine",icon:"drumstick",nodes:[
  {name:"Monster Chef",rank:1,max:5,description:"+2 percentage points to quality chance per point when using harvested monster ingredients (up to +10)."},
  {name:"Exotic Palate",rank:2,max:5,description:"Chance to save one supporting ingredient after crafting: 6% at rank 1 (up to 33%)."},
  {name:"Master Chef",rank:3,max:1,description:"Individual recipes at least two ranks below you using harvested primary ingredients always become Masterwork."}
 ]},
 {name:"Presentation",icon:"utensils",nodes:[
  {name:"Finishing Touch",rank:1,max:5,description:"Optionally use one extra supporting ingredient for +3 quality points per point (up to +15)."},
  {name:"Appetizing Presentation",rank:2,max:5,description:"Meals grant advantage on the next Wisdom save within 10 minutes at rank 1 (up to 60 minutes)."},
  {name:"Bulk Preparation",rank:3,max:1,description:"Unlock bulk crafting of recipes at least two ranks below your Cooking rank."}
 ]}
];
const specialties=[
 ["Slow Simmer","Timed meal effects last 3% longer per point."],
 ["Whole Beast","When cooking harvested ingredients, add 2 percentage points per point to primary ingredient conservation."],
 ["Plating","Gain 1 quality percentage point per point on meals with a supporting ingredient. Bulk requires the capstone."]
];
for(const [i,[name,description]] of specialties.entries())COOKING_BRANCHES[i].nodes.push({name,description,rank:12,max:9});
export const COOKING_KEYS=["0-0","0-1","0-2","1-0","1-1","1-2","2-0","2-1","2-2","0-3","1-3","2-3","capstone"];
export const cookingRank=(p,k)=>{if(!COOKING_KEYS.includes(k)||!Object.prototype.hasOwnProperty.call(p?.talents??{},k))return 0;const v=Number(p.talents[k]);return Number.isFinite(v)?Math.max(0,Math.min(k==="capstone"||k.endsWith("-2")?1:k.endsWith("-3")?9:5,Math.floor(v))):0;};
export const cookingRankMap=p=>Object.fromEntries(COOKING_KEYS.map(k=>[k,cookingRank(p,k)]));
export function purchaseCookingRank(p,k,rank){
 if(!COOKING_KEYS.includes(k)||!cookingTalentReady(p,k,rank))throw Error("Talent prerequisites not met.");
 const next=cookingRankMap(p);next[k]+=1;return next;
}
const savings=[0,6,12,19,26,33],wisdom=[0,10,20,30,40,60];
export function cookingTalentDescription(p,k){
 const current=cookingRank(p,k),n=current||1;
 const prefix=current?"":"At rank 1: ";
 const values={
  "0-0":prefix+"+"+n+" temporary HP (up to +5) and "+5*n+"% longer timed food effects (up to 25%).",
  "0-1":prefix+savings[n]+"% chance to save one primary ingredient after crafting (up to 33%).",
  "1-0":prefix+"+"+2*n+"% quality upgrade chance when using harvested monster ingredients (up to +10%).",
  "1-1":prefix+savings[n]+"% chance to save one supporting ingredient after crafting (up to 33%).",
  "2-0":prefix+"Add one extra supporting ingredient for +"+3*n+"% quality upgrade chance (up to +15%).",
  "2-1":prefix+"Meals grant advantage on the next Wisdom saving throw within "+wisdom[n]+" minutes (up to 60 minutes)."
 };
 const [b,t]=k.split("-").map(Number);return values[k]??(k==="capstone"?COOKING_CAPSTONE:COOKING_BRANCHES[b]?.nodes[t]?.description??"");
}

export const cookingPoints=(p,rank)=>Math.max(0,rank-1-Object.keys(p.talents??{}).filter(k=>k==="capstone"||/^[0-2]-[0-3]$/.test(k)).reduce((n,k)=>n+cookingRank(p,k),0));
export const tierSpent=(p,t)=>[0,1,2].reduce((n,b)=>n+cookingRank(p,b+"-"+t),0);
export function cookingTalentReady(p,k,rank){
 if(!p||cookingPoints(p,rank)<1)return false;
 if(k==="capstone")return rank>=50&&!cookingRank(p,k)&&tierSpent(p,2)>=1;
 const [b,t]=k.split("-").map(Number),node=COOKING_BRANCHES[b]?.nodes[t];if(!node||cookingRank(p,k)>=node.max)return false;
 if(t===3)return rank>=12+4*cookingRank(p,k)&&cookingRank(p,b+"-0")>=2;
 const current=cookingRank(p,k),required=[2,15,32][t]+current*5;
 if(rank<required)return false;
 return t===0||cookingRank(p,b+"-"+(t-1))>0&&tierSpent(p,t-1)>=5;
}
export function migrateCooking(state){
 const p=state.learned?.cooking;if(!p)return state;
 if(p.treeVersion!==3){p.previousCookingTalents={...(p.talents??{})};p.talents={};p.treeVersion=3;}
 p.talents=cookingRankMap(p);
 return state;
}
const owns=(s,k)=>cookingRank(s?.learned?.cooking,k);
export const primaryKey=r=>r.primaryIngredient??Object.keys(r.ingredients??{})[0];
export const supportingKeys=r=>Object.keys(r.ingredients??{}).filter(k=>k!==primaryKey(r));
export function cookingOptions(state,r,options={},bulk=false){
 if(r.profession!=="cooking")return {slots:options.slots??{}};
 const supporting=options.supporting||"",fortify=!!options.fortify;
 if(supporting&&(!owns(state,"2-0")||!supportingKeys(r).includes(supporting)||bulk&&!owns(state,"capstone")))throw Error("Finishing Touch is not available for this craft.");
 if(fortify&&(!r.meal||!owns(state,"0-2")))throw Error("Fortifying Meals is not available for this craft.");
 const ingredients=Object.fromEntries(Object.entries(options.ingredients??{}).filter(([key,id])=>Object.hasOwn(r.ingredients,key)&&typeof id==="string"&&id));return {supporting,fortify,ingredients,slots:options.slots??{}};
}
export function cookingCosts(state,r,mats,options={}){
 const costs={...r.ingredients};if(r.profession!=="cooking")return costs;
 if(options.supporting)costs[options.supporting]+=1;
 if(options.fortify)costs[primaryKey(r)]+=1;
 return costs;
}
const harvested=m=>!!m?.origin;
export function cookingQuality(state,r,score,inputs,quantity,options={},bulk=false){
 if(r.profession!=="cooking"||bulk&&!owns(state,"capstone"))return 0;
 const plating=supportingKeys(r).length?owns(state,"2-3"):0;
 return plating+((inputs??[]).some(harvested)?2*owns(state,"1-0")+(options.supporting?3*owns(state,"2-0"):0):(options.supporting?3*owns(state,"2-0"):0));
}
export function guaranteedCooking(state,r,records,rank,bulk=false){
 return r.profession==="cooking"&&!bulk&&owns(state,"1-2")&&rank-r.rank>=2&&records.some(x=>x.key===primaryKey(r)&&harvested(x.material));
}
export function cookingRefunds(state,r,records,q,rng=Math.random){
 const result=new Map();if(r.profession!=="cooking")return result;
 const chances=[0,6,12,19,26,33];
 for(let run=0;run<q;run++)for(const [talent,primary] of [["0-1",true],["1-1",false]]){
  const chance=(chances[owns(state,talent)]||0)+(primary&&records.some(x=>x.run===run&&harvested(x.material))?2*owns(state,"1-3"):0);if(!chance)continue;
  const candidates=records.filter(x=>x.run===run&&(x.key===primaryKey(r))===primary&&!x.extra);
  if(candidates.length&&rng()*100<chance){const row=candidates[0];result.set(row.id,(result.get(row.id)??0)+1);}
 }
 return result;
}
export function cookingMeal(state,recipe,inputs,upgraded,options={},finalRarity=null){
 if(!recipe.meal)return null;const m={...recipe.meal},hearth=owns(state,"0-0"),presentation=owns(state,"2-1");
 const baseTier=nativeItemRarity(recipe.output?.system)||"common",base=foodBaselineHP(baseTier),final=foodBaselineHP(finalRarity??(upgraded?["common","uncommon","rare","veryRare","legendary","artifact"][Math.min(5,tierRank(baseTier)+1)]:baseTier));
 m.hp=baseMealHP(m,baseTier)+Math.max(0,final-base)+hearth;m.foodHPVersion=1;
 const duration=1+.05*hearth+.03*owns(state,"0-3");
 if(m.minutes)m.minutes*=duration;
 if(m.baseEffects?.length)m.baseEffects=scaleMealBaseEffects(m.baseEffects,duration,!!options.fortify,!!upgraded);
 if(presentation)m.wisMinutes=[0,10,20,30,40,60][presentation];
 const bonuses=mealIngredientBonuses(inputs,duration,options.fortify);for(const b of bonuses)if(b.kind==="hp")m.hp=(Number(m.hp)||0)+b.value;
 if(bonuses.length)m.ingredientBonuses=bonuses;
 if(options.fortify){if(m.hp)m.hp*=2;if(m.minutes)m.minutes*=2;if(m.wisMinutes)m.wisMinutes*=2;}
 if(m.hp&&state.backgroundTraining?.id==="ordinary-upbringing")m.hp+=2;if(m.minutes)m.minutes=Math.round(m.minutes*100)/100;return m;
}
export function mealDescription(m){
 const lines=[m.servings===1?"Consume to immediately gain the following benefits.":"Up to "+m.servings+" creatures share this meal and immediately gain the following benefits."];
 if(m.hp)lines.push("Each recipient gains "+m.hp+" temporary hit points until their next long rest.");
 if(m.wizardTea)lines.push(WIZARD_TEA_TEXT);
 if(m.buff)lines.push(m.buff+(m.minutes?" for "+m.minutes+" minutes.":"."));
 for(const b of m.baseEffects??[])lines.push("Each recipient gains "+mealBaseDescription(b)+".");
 for(const b of m.ingredientBonuses??[])lines.push(b.source+": "+(b.kind==="hp"?"additional temporary HP included in the total":b.label+(b.minutes?" for "+b.minutes+" minutes":""))+".");
 if(m.wisMinutes)lines.push("Each recipient has advantage on their next Wisdom saving throw within "+m.wisMinutes+" minutes.");
 return lines.join(" ")+" Temporary hit points do not stack. Each recipient becomes Well Fed and cannot benefit from another meal until completing a long rest.";
}
