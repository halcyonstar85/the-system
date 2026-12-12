import {validAncestrySizes} from "./creator-size.mjs";
// Shared requirement hints for genuinely disabled workflow buttons.
// A focusable wrapper receives pointer events even when the button cannot.
export function setRequirementButton(button,blocked,reasons=[]){
 if(!button)return;
 button.disabled=blocked;
 let wrapper=button.parentElement;
 const wrapped=wrapper?.classList.contains("ts-requirement-hover");
 if(!blocked){if(wrapped)wrapper.replaceWith(button);return;}
 if(!wrapped){
  wrapper=button.ownerDocument.createElement("span");
  wrapper.className="ts-requirement-hover";
  wrapper.tabIndex=0;
  button.before(wrapper);wrapper.append(button);
 }
 const message="Before continuing:\n"+(reasons.length?reasons:["Complete the required selections."]).map(reason=>"• "+reason).join("\n");
 wrapper.dataset.requirements=message;
 wrapper.setAttribute("aria-label",button.textContent.trim()+". "+message);
}
export function missingGalleryRequirements(choice){
 return choice.race?(validAncestrySizes(choice.race,choice.raceSizes)?[]:["Select your ancestry size."]):[choice.family?"Select an ancestry variant.":"Select an extraplanar ancestry."];
}
export function missingSelectionRequirements(choices,count,{optional=false,allowed=true,hint="",quotas=null}={}){
 const missing=[];
 if(quotas){
  for(const [group,total] of quotas){
   const remaining=total-choices.filter(o=>o.group===group).length;
   if(remaining>0&&!optional)missing.push("Select "+remaining+" more: "+group+".");
   if(remaining<0)missing.push("Remove "+(-remaining)+" from: "+group+".");
  }
 }else if(!optional&&choices.length<count){
  const remaining=count-choices.length;
  missing.push("Select "+remaining+" more option"+(remaining===1?"":"s")+".");
 }
 if(!allowed)missing.push("Adjust your selections to satisfy the selection restrictions.");
 if(hint&&!quotas&&missing.length)missing.push("Required: "+hint+".");
 return missing;
}
export function missingAttributeRequirements(remaining){
 return remaining>0?["Allocate "+remaining+" remaining attribute point"+(remaining===1?"":"s")+"."]:[];
}
