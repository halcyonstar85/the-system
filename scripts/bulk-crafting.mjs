// Bulk crafting is a talent-gated alternative to individual skill challenges.
export function bulkRules(record,recipe,rank){
 if(recipe.profession==="mining")return record?.talents?.["1-3"]&&Number(rank)-Number(recipe.rank)>=2?{quality:5,duplicate:0}:null;
 if(recipe.profession!=="cooking"||!record?.talents?.["2-2"]||Number(rank)-Number(recipe.rank)<2)return null;
 const t=record.talents;
 return {quality:5,duplicate:0};
}
export function bulkSeconds(rarity,outputCount=1){
 const tier=["common","uncommon","rare","veryRare","legendary","artifact"].indexOf(rarity);
 return [15,30,60,60,60,60][Math.max(0,tier)]*outputCount;
}
export function bulkRoll(rules,rarity,rng=Math.random){
 const tiers=["common","uncommon","rare","veryRare","legendary","artifact"],tier=Math.max(0,tiers.indexOf(rarity)),chance=rules.quality;
 const roll=tier<5?Math.floor(rng()*100)+1:null,upgraded=roll!==null&&roll<=chance,duplicate=rules.duplicate>0&&Math.floor(rng()*100)+1<=rules.duplicate;
 return {bulk:true,success:0,total:0,chance,roll,upgraded,duplicate,from:tiers[tier],to:tiers[upgraded?tier+1:tier]};
}
export function waitForBulk(name,seconds,outputCount,onSession){
 return new Promise((resolve,reject)=>{
  const modal=document.createElement("dialog");modal.className="ts-craft-game";const panel=document.createElement("div");panel.className="ts-craft-game-inner";panel.innerHTML='<header><strong></strong><button type="button" class="ts-bulk-cancel">Cancel</button></header><div class="ts-craft-timer"><i></i></div><div class="ts-craft-status"><span class="ts-bulk-count"></span><span class="ts-bulk-clock"></span></div>';modal.append(panel);document.body.append(modal);
  panel.querySelector("strong").textContent="Bulk Craft · "+name;const clock=panel.querySelector(".ts-bulk-clock"),bar=panel.querySelector(".ts-craft-timer i"),count=panel.querySelector(".ts-bulk-count"),cancel=panel.querySelector(".ts-bulk-cancel"),start=performance.now(),duration=seconds*1000;let done=false,timer,frame;
  const finish=error=>{if(done)return;done=true;clearTimeout(timer);cancelAnimationFrame(frame);if(error){if(modal.open)modal.close();modal.remove();reject(error);}else{bar.style.width="100%";clock.textContent="Finishing…";count.textContent=outputCount+"/"+outputCount;cancel.disabled=true;resolve({bulk:true});}};
  const close=()=>{if(!done)finish(new Error("Bulk crafting cancelled; materials retained."));else{if(modal.open)modal.close();modal.remove();}};
  cancel.onclick=close;modal.addEventListener("cancel",e=>{e.preventDefault();close();});modal.addEventListener("close",()=>{if(!done)close();});
  onSession?.({close,modal});
  const tick=()=>{if(done)return;const elapsed=Math.min(duration,performance.now()-start);bar.style.width=100*elapsed/duration+"%";clock.textContent=Math.ceil((duration-elapsed)/1000)+"s";count.textContent=Math.floor(outputCount*elapsed/duration)+"/"+outputCount+" items";if(elapsed>=duration)finish();else frame=requestAnimationFrame(tick);};
  try{modal.showModal();timer=setTimeout(()=>finish(),duration);tick();}catch(e){finish(e);}
 });
}
