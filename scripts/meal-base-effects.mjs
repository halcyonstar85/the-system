import {ingredientEffect} from "./edible-materials.mjs";
export function mealBaseChange(b){
 if(b.kind==="maxhp")return {key:"system.attributes.hp.bonuses.overall",mode:2,value:String(b.value),priority:20};
 return ingredientEffect(b);
}
export function scaleMealBaseEffects(effects=[],durationScale=1,fortify=false,upgraded=false){
 return effects.map(b=>{
  const numeric=!b.kind.startsWith("resist:")&&!b.kind.startsWith("advantage:"),factor=fortify?2:1;
  const value=numeric?Number(b.value)*factor:b.value;
  const minutes=b.minutes?Math.round(b.minutes*durationScale*factor*(upgraded?1.25:1)*100)/100:undefined;
  return {...b,value,label:numeric&&value!==b.value?b.label.replace(/^\+\d+/,"+"+value):b.label,...(minutes?{minutes}:{})};
 });
}
export function mealBaseDescription(b){return b.label+(b.minutes?" for "+b.minutes+" minutes":" until the next long rest");}
