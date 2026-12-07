export const COOKING_CAPSTONE="On a craft with at least one successful check, +10 percentage points to quality chance. Reduce one ingredient by 1 (minimum 1; shared savings cap). Allows signature recipes to be crafted once learned.";
export const COOKING_BRANCHES=[
 {name:"Hearthcraft",icon:"fire",nodes:[
  {name:"Camp Cook",rank:2,description:"Common or Uncommon meals: save 1 basic ingredient per recipe unit. Minimum 1."},
  {name:"Hearty Meals",rank:4,description:"Meals that grant temporary HP grant +1; timed meal buffs last 25% longer."},
  {name:"Fortifying Meals",rank:6,description:"+5 quality points after a successful check; one missed check counts as another +5 points."},
  {name:"Master Nutrition",rank:8,description:"Common through Rare meals: save 1 ingredient. Masterwork meals grant another +2 temporary HP and +25% base timed-buff duration."}
 ]},
 {name:"Monster Cuisine",icon:"drumstick",nodes:[
  {name:"Monster Chef",rank:2,description:"+5 quality points when a successful check accompanies harvested monster ingredients."},
  {name:"Exotic Palate",rank:4,description:"Rare-or-better food recipes save 1 supporting ingredient. Perfect checks grant +5 quality points."},
  {name:"Planar Cuisine",rank:6,description:"+10 quality points on meals using Rare-or-better food after a successful check. Upgraded exotic meals grant +2 temporary HP."},
  {name:"Master Chef",rank:8,description:"Perfect checks grant +10 quality points. Epic-or-better food recipes save 1 supporting ingredient."}
 ]},
 {name:"Feastmaking",icon:"utensils",nodes:[
  {name:"Shared Meal",rank:2,description:"Group meals feed 1 additional creature. Unlock bulk crafting for recipes at least 2 ranks below your Cooking rank."},
  {name:"Banquet Prep",rank:4,description:"Group meals save 1 basic ingredient. Bulk crafting gains +2 percentage points to quality chance."},
  {name:"Feast",rank:6,description:"Group meals gain +5 quality points after a successful check, +25% timed-buff duration and +1 temporary HP. Bulk crafts have a 5% duplicate chance."},
  {name:"Grand Banquet",rank:8,description:"Feasts and banquets feed 1 more creature and gain +10 quality points after a successful check. Masterwork feasts grant +2 temporary HP. Bulk quality chance gains another +3 points; duplicate chance becomes 10%."}
 ]}
];
const tiers=["common","uncommon","rare","epic","legendary","mythic"],native=["common","uncommon","rare","veryRare","legendary","artifact"];
const tier=t=>Math.max(0,tiers.indexOf(t),native.indexOf(t));
const owns=(s,k)=>!!s?.learned?.cooking?.talents?.[k];
const foodKey=(key,mats)=>key.startsWith("tag:")?/^(food|fish|meat|dragon-meat)$/.test(key.split(":")[1]):(mats[key]?.tags??[]).includes("food");
const keyTier=(key,mats)=>key.startsWith("tag:")?tier(key.split(":")[2]):tier(mats[key]?.rarity);
export function cookingCosts(state,recipe,mats){
 const costs={...recipe.ingredients};if(recipe.profession!=="cooking")return costs;
 const quality=tier(recipe.output?.system?.rarity??mats[recipe.output?.material]?.rarity),foodTier=Math.max(0,...Object.keys(costs).filter(k=>foodKey(k,mats)).map(k=>keyTier(k,mats)));
 let savings=0;
 const save=predicate=>{if(savings>=2)return;const k=Object.keys(costs).filter(k=>Number(costs[k])>1&&predicate(k)).sort((a,b)=>keyTier(a,mats)-keyTier(b,mats)||costs[b]-costs[a]||a.localeCompare(b))[0];if(k){costs[k]--;savings++;}};
 const basic=k=>keyTier(k,mats)<=0, support=k=>!foodKey(k,mats)&&k!=="bone";
 if(recipe.meal){
  if(owns(state,"0-0")&&quality<=1)save(basic);
  if(owns(state,"0-3")&&quality<=2)save(()=>true);
  if(owns(state,"1-1")&&foodTier>=2)save(support);
  if(owns(state,"1-3")&&foodTier>=3)save(support);
  if(owns(state,"2-1")&&recipe.meal.servings>1)save(basic);
 }
 if(owns(state,"capstone"))save(()=>true);
 return costs;
}
export function cookingQuality(state,recipe,score,inputs,quantity){
 if(recipe.profession!=="cooking"||!score?.success)return 0;
 const perfect=score.success===score.total&&score.total>0,rare=(inputs??[]).some(m=>(m.tags??[]).includes("food")&&tier(m.rarity)>=2);
 const monster=(inputs??[]).some(m=>!!m.origin&&((m.tags??[]).includes("food")||(m.tags??[]).includes("bone")));
 let bonus=0;
 if(recipe.meal){
  if(owns(state,"0-2"))bonus+=5+(score.success<score.total?5:0);
  if(owns(state,"1-0")&&monster)bonus+=5;
  if(owns(state,"1-1")&&perfect)bonus+=5;
  if(owns(state,"1-2")&&rare)bonus+=10;
  if(owns(state,"1-3")&&perfect)bonus+=10;
  if(owns(state,"2-2")&&recipe.meal.servings>1)bonus+=5;
  if(owns(state,"2-3")&&recipe.meal.feast)bonus+=10;
 }
 if(owns(state,"capstone"))bonus+=10;
 return bonus;
}
export function cookingMeal(state,recipe,inputs,upgraded){
 if(!recipe.meal)return null;const m={...recipe.meal};const group=m.servings>1,rare=(inputs??[]).some(x=>(x.tags??[]).includes("food")&&tier(x.rarity)>=2);
 if(owns(state,"0-1")){if(m.hp)m.hp+=1;if(m.minutes)m.minutes*=1.25;}
 if(group&&owns(state,"2-0"))m.servings++;
 if(group&&owns(state,"2-2")){if(m.hp)m.hp++;if(m.minutes)m.minutes+=recipe.meal.minutes*.25;}
 if(m.feast&&owns(state,"2-3"))m.servings++;
 if(upgraded){if(m.hp)m.hp+=2;if(owns(state,"0-3")){if(m.hp)m.hp+=2;if(m.minutes)m.minutes+=recipe.meal.minutes*.25;}if(owns(state,"1-2")&&rare&&m.hp)m.hp+=2;if(owns(state,"2-3")&&m.feast&&m.hp)m.hp+=2;}
 if(m.minutes)m.minutes=Math.round(m.minutes*100)/100;return m;
}
export function mealDescription(m){
 const lines=[m.servings===1?"Consume during a short or long rest.":"Up to "+m.servings+" creatures share this meal during a short or long rest."];
 if(m.hp)lines.push("Each recipient gains "+m.hp+" temporary hit points until their next long rest.");
 if(m.buff)lines.push(m.buff+(m.minutes?" for "+m.minutes+" minutes.":"."));
 return lines.join(" ")+" Temporary hit points do not stack. Resolve food effects manually.";
}
