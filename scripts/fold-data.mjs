export const FOLD="Architect of the Fold",PRICE="price-of-tomorrow";
const ID="the-system",image="modules/the-system/assets/illustrated/crystal-architect.svg";
export function foldCrystal(){
 return {name:FOLD+" Ascension Crystal",type:"consumable",img:"modules/the-system/assets/illustrated/crystal-architect.svg",
  system:{type:{value:"other"},quantity:1,rarity:"legendary",uses:{max:"1",spent:0,autoDestroy:false},
   description:{value:"<p>Unique Wizard ascension. Reserve this line now or replace your current Wizard specialization. Features unlock at Wizard ranks 2, 6, 10 and 14.</p>"}},
  flags:{[ID]:{uniqueAscension:true,rewardTier:"mythic",consumable:{kind:"ascension",key:"ascension:wizard:architectofthefold",cls:"wizard",name:FOLD,tier:"mythic"}}}};
}
export const tomorrow={title:"The Price of Tomorrow",description:"Return to life through a Revive Crystal and sacrifice your levels.",
 reward:{kind:"custom",name:"The Price of Tomorrow · Curated System Cache",contents:[foldCrystal()]}};
export const features=[
 [2,"origin","Fold Space","","When you cast a Wizard spell with a range other than Self, choose a point you can see within 60 feet. Measure the spell’s range, area and cover from that point. You must still see any target the spell requires you to see."],
 [2,"step","Spatial Displacement","bonus","Teleport to an unoccupied space you can see within 15 feet. This distance increases to 60 feet during Sovereign Geometry."],
 [6,"repeat","Recursive Casting","special","When you cast a 1st–5th-level Wizard spell that can target only one creature at its cast level, spend one use to target a second eligible creature in range. The spell cannot have a range of Self or require concentration. Resolve each target separately. You spend only the original slot.","max(1, @abilities.int.mod)"],
 [6,"anchor","Dimensional Anchor","","While a creature is affected by one of your Wizard spells and is grappled, restrained or paralyzed, it cannot teleport or travel to another plane. The anchor ends as soon as either requirement ends."],
 [10,"miss","Impossible Distance","reaction","When an attack hits you, use your reaction before damage is rolled to make that attack miss you instead.","max(1, @abilities.int.mod)"],
 [10,"collapse","Spatial Collapse","special","Once per turn when a creature fails a saving throw against your Wizard spell, teleport it up to 30 feet to an unoccupied space you can see. During Sovereign Geometry, the distance increases to 60 feet."],
 [14,"domain","Sovereign Geometry","bonus","For 1 minute, a 60-foot domain moves with you without concentration. Enemies treat its ground as difficult terrain. Your Wizard spells ignore half and three-quarters cover in the domain. Spatial Displacement and Spatial Collapse both reach 60 feet. Once on each of your turns you can cast an additional Wizard spell of 3rd level or lower without an action. Pay its normal slot and components. Normal concentration limits apply.","1"]
];
export function foldFeature([level,key,name,activation,description,max]){
 const system={identifier:"fold-"+key,type:{value:"class",subtype:""},source:{rules:"2014"},description:{value:"<p>"+description+"</p>"}};
 if(max)system.uses={spent:0,max,recovery:[{period:"lr",type:"recoverAll"}]};
 if(activation){
  const id="foldActivity0001";
  system.activities={[id]:{_id:id,name,type:"utility",activation:{type:activation,value:activation==="special"?null:1},
   consumption:{targets:max?[{type:"itemUses",target:"",value:"1"}]:[]},duration:key==="domain"?{value:"1",units:"minute",concentration:false}:{units:"inst"},
   description:{chatFlavor:description}}};
 }
 return {name,type:"feat",img:image,system,flags:{[ID]:{foldKey:key,foldLevel:level}}};
}
