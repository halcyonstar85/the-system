export const NATIVE_TIERS=["common","uncommon","rare","veryRare","legendary","artifact"];
export const rarityIndex=v=>Math.max(0,NATIVE_TIERS.indexOf(v));
export const challengeDifficulty=(r,rarity,quality=0)=>Math.max(0,Math.min(5,Math.max(rarityIndex(rarity),Number(quality)||0,Math.ceil((Number(r.rank)||1)/2)-1)));
const H=(name,tool,ms=1400)=>({kind:"hold",name,tool,ms}),T=(name,tool)=>({kind:"timing",name,tool}),C=(name,tool,answer,...wrong)=>({kind:"choose",name,tool,answer,options:[answer,...wrong]}),W=(name,tool,ms)=>({kind:"wait",name,tool,ms});
const JOBS={
 cooking:[T("Prepare ingredients","Cutting board"),H("Roll or mix the ingredients","Rolling pin / mixing bowl"),H("Stir the broth or mixture","Cooking pot",1700),C("Combine the components","Cooking pot","Prepared ingredients","Raw scraps","Empty bowl"),T("Adjust the heat","Stove"),H("Fold in the seasoning","Mixing bowl"),T("Finish the garnish","Serving plate"),T("Plate the dish","Serving plate")],
 blacksmithing:[H("Heat the workpiece","Forge"),T("Strike the workpiece","Anvil"),H("Shape the component","Anvil"),T("Quench at the right moment","Quenching trough"),C("Assemble the components","Workbench","Align and fit","Leave loose","Discard"),T("Polish the edge or surface","Grinding stone"),H("Finish the fittings","Workbench"),T("Inspect the final shape","Anvil")],
 alchemy:[T("Measure the reagents","Scales"),H("Grind the ingredients","Mortar and pestle"),H("Stir the mixture","Flask",1700),T("Control the temperature","Brazier"),C("Combine the extracts","Flask","Prepared extract","Empty flask","Spent residue"),H("Filter the solution","Filter"),T("Bottle the mixture","Vial rack"),T("Seal the vial","Vial rack")],
 enchanting:[H("Prepare the jewel or focus","Gemcutting bench"),T("Align the channels","Enchanting table"),H("Channel the essence","Enchanting table",1800),T("Stabilize resonance","Focus"),C("Complete the pattern","Enchanting table","Close the pattern","Break the pattern","Discard the focus"),T("Balance the resonance","Focus"),H("Bind the final essence","Enchanting table"),T("Seal the finished work","Focus")],
 leatherworking:[H("Prepare the hide or scales","Workbench"),T("Cut the pattern","Leather knife"),H("Join the pieces","Stitching bench"),T("Set the fittings","Workbench"),C("Assemble the panels","Workbench","Prepared panels","Loose scraps","Empty pattern"),H("Work the finish","Workbench"),T("Check the seams","Stitching bench"),T("Inspect the fit","Workbench")],
 tailoring:[T("Cut the fabric","Shears"),H("Stitch the first seam","Sewing table"),H("Weave or join the pieces","Loom"),T("Set the seam","Sewing table"),C("Assemble the garment","Pattern table","Prepared panels","Loose threads","Empty pattern"),H("Finish the hem","Sewing table"),T("Fit the fastenings","Workbench"),T("Inspect the stitching","Sewing table")],
 archaeology:[H("Clean the fragments","Brush"),T("Align the pieces","Restoration table"),H("Stabilize the surface","Restoration table"),T("Fit the fragments","Restoration table"),C("Complete the restoration","Restoration table","Matching fragments","Loose debris","Empty tray"),H("Preserve the surface","Brush"),T("Inspect the joins","Restoration table"),T("Finish restoration","Restoration table")]
};
function cookingStages(recipe,d){
 const name=String(recipe.name??"").toLowerCase();
 const ramen=name.includes("ramen"),fish=name.includes("fisherman"),mushroom=name.includes("mushroom"),bait=name.includes("bait"),stew=name.includes("stew")||name.includes("banquet")||name.includes("feast");
 const prep=ramen?T("Cut the broth ingredients","Cutting board"):fish?T("Clean and fillet the fish","Cutting board"):mushroom?T("Slice the mushrooms","Cutting board"):bait?T("Chop the bait ingredients","Cutting board"):T("Prepare the meat and vegetables","Cutting board");
 const mix=ramen?H("Roll out the noodle dough","Rolling pin",1600):fish?H("Prepare the herb seasoning","Mixing bowl"):mushroom?H("Crush the herbs","Mortar and pestle"):bait?H("Mash the bait mixture","Mixing bowl"):H("Mix the seasoning","Mixing bowl");
 const stir=ramen?H("Stir the bone broth","Cooking pot",1900):fish?H("Stir the cooking sauce","Cooking pot",1700):bait?H("Bind the bait mixture","Mixing bowl",1400):H(stew?"Stir the stew":"Stir the broth","Cooking pot",1700);
 const combine=ramen?C("Add the prepared noodles to the broth","Cooking pot","Rolled noodles","Raw flour","Empty bowl"):fish?C("Combine the fish and seasoning","Cooking pot","Prepared fish","Raw scraps","Empty plate"):bait?C("Portion the prepared mixture","Mixing bowl","Prepared bait","Loose scraps","Empty bowl"):C("Combine the prepared components","Cooking pot","Prepared ingredients","Raw scraps","Empty bowl");
 const finish=T(ramen?"Add the poached egg":bait?"Pack the finished bait":"Add the finishing ingredient",bait?"Bait pouch":"Serving plate");
 const count=Math.max(ramen?4:1,Math.min(5,d+1));
 const steps=count===1?[stir]:count===2?[mix,finish]:count===3?[mix,stir,finish]:count===4?[mix,stir,combine,finish]:[prep,mix,stir,combine,finish];
 if(!bait&&count>1)steps.splice(steps.length-1,0,W(ramen?"Let the noodles simmer":"Let the dish simmer","Cooking pot",1700+150*d));
 return steps;
}
export const CHECK_SECONDS=60;
export function challengePlan(recipe,difficulty){
 const d=Math.max(0,Math.min(5,Math.floor(Number(difficulty)||0))),count=Math.min(5,d+1);
 const stages=recipe.profession==="cooking"?cookingStages(recipe,d):(JOBS[recipe.profession]??JOBS.blacksmithing).slice(0,count).map(s=>({...s}));
 const checks=stages.filter(s=>s.kind!=="wait").length;
 return {stages,count:checks,difficulty:d,seconds:checks*CHECK_SECONDS};
}
export function craftScore(success,total){
 const t=Math.max(0,Math.min(5,Math.floor(Number(total)||0))),s=Math.max(0,Math.min(t,Math.floor(Number(success)||0)));
 return {success:s,total:t,chance:s*5};
}
export function qualityRoll(score,rarity,rng=Math.random){
 const s=craftScore(score?.success,score?.total),tier=rarityIndex(rarity),roll=s.chance>0&&tier<5?Math.floor(rng()*100)+1:null,upgraded=roll!==null&&roll<=s.chance;
 return {...s,roll,upgraded,from:NATIVE_TIERS[tier],to:NATIVE_TIERS[upgraded?tier+1:tier]};
}
export function runCraftChallenge(recipe,difficulty,mode="challenge",rapid=false){
 const plan=challengePlan(recipe,difficulty);
 return new Promise(resolve=>{
  const modal=document.createElement("dialog");modal.className="ts-craft-game";
  const h=document.createElement("div");h.className="ts-craft-game-inner";modal.append(h);document.body.append(modal);
  h.innerHTML='<header><div><strong class="ts-craft-title"></strong><small>CRAFTING CHALLENGE</small></div><button type="button" class="ts-craft-skip">Skip</button></header><div class="ts-craft-timer"><i></i></div><div class="ts-craft-status"><span class="ts-craft-count"></span><span class="ts-craft-clock"></span></div><div class="ts-craft-step"></div><div class="ts-craft-message" aria-live="polite"></div>';
  h.querySelector(".ts-craft-title").textContent=recipe.name;
  const step=h.querySelector(".ts-craft-step"),msg=h.querySelector(".ts-craft-message"),clock=h.querySelector(".ts-craft-clock"),count=h.querySelector(".ts-craft-count"),bar=h.querySelector(".ts-craft-timer i");
  let index=0,success=0,completed=0,deadline=0,stageDeadline=0,stageStart=0,holding=false,held=0,last=0,raf=0,done=false,advanceAt=0,animation=null,pressed=null,stage=null,standard=mode!=="challenge",timer=0,startedAt=0;
  const release=()=>{holding=false;pressed?.classList.remove("holding");pressed=null;};
  const finish=(skip=false)=>{if(done)return;done=true;clearTimeout(timer);cancelAnimationFrame(raf);document.removeEventListener("visibilitychange",release);window.removeEventListener("blur",release);if(modal.open)modal.close();modal.remove();resolve(craftScore(skip||standard?0:success,skip||standard?0:plan.count));};
  const pass=ok=>{if(done||advanceAt||!stage)return;if(performance.now()>=deadline){finish();return;}if(stage.kind!=="wait"&&performance.now()>=stageDeadline)ok=false;release();if(stage.kind!=="wait"){completed++;if(ok)success++;}msg.textContent=stage.kind==="wait"?"Ready":ok?"Success!":"Missed — continue";msg.dataset.result=ok?"success":"miss";if(index===plan.stages.length-1){finish();return;}advanceAt=performance.now()+Math.min(300,Math.max(0,deadline-performance.now()));for(const b of step.querySelectorAll("button"))b.disabled=true;};
  const button=(label,fn)=>{const b=document.createElement("button");b.type="button";b.textContent=label;b.addEventListener("click",fn);return b;};
  function draw(){
   if(index>=plan.stages.length){finish();return;}stage=plan.stages[index];stageStart=performance.now();stageDeadline=Math.min(deadline,stageStart+CHECK_SECONDS*1000);held=0;holding=false;last=stageStart;advanceAt=0;animation=null;msg.textContent="";step.replaceChildren();
   const tool=document.createElement("small");tool.textContent=stage.tool;const title=document.createElement("h3");title.textContent=stage.name;step.append(tool,title);
   count.textContent=success+" successful · "+completed+"/"+plan.count+" checks";
   if(stage.kind==="choose"){
    const info=document.createElement("p");info.textContent="Select the correct prepared component.";step.append(info);
    const options=[...stage.options];for(let i=options.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[options[i],options[j]]=[options[j],options[i]];}
    for(const option of options)step.append(button(option,()=>pass(option===stage.answer)));
   }else if(stage.kind==="timing"){
    const info=document.createElement("p");info.textContent="Click when the marker is inside the highlighted zone.";step.append(info);
    const track=document.createElement("div");track.className="ts-craft-track";const zone=document.createElement("i");zone.className="zone";const marker=document.createElement("i");marker.className="marker";
    const width=.30-plan.difficulty*.035,center=.25+Math.random()*.50,period=1800-plan.difficulty*120;zone.style.left=(center-width/2)*100+"%";zone.style.width=width*100+"%";track.append(zone,marker);step.append(track);
    const pos=t=>{const x=((t-stageStart)/period)%2;return x<=1?x:2-x;};animation=t=>{marker.style.left=pos(t)*100+"%";};
    step.append(button("Time it!",()=>{const x=pos(performance.now());pass(Math.abs(x-center)<=width/2);}));
   }else{
    const ring=document.createElement("div");ring.className="ts-craft-ring";ring.style.setProperty("--fill","0%");ring.innerHTML='<span>0%</span>';step.append(ring);
    const duration=stage.ms+(stage.kind==="hold"?plan.difficulty*110:0);animation=t=>{if(stage.kind==="hold"&&holding)held+=Math.min(100,t-last);last=t;const value=Math.min(1,(stage.kind==="wait"?t-stageStart:held)/duration);ring.style.setProperty("--fill",value*100+"%");ring.firstElementChild.textContent=Math.floor(value*100)+"%";if(value>=1)pass(true);};
    if(stage.kind==="hold"){
     const b=button("Hold to prepare",()=>{});const press=e=>{if(advanceAt||done||holding)return;if(e.type==="keydown"&&![" ","Enter"].includes(e.key))return;e.preventDefault();holding=true;pressed=b;b.classList.add("holding");if(e.type==="pointerdown")try{b.setPointerCapture(e.pointerId);}catch{};};
     b.addEventListener("pointerdown",press);b.addEventListener("keydown",press);for(const ev of ["pointerup","pointercancel","lostpointercapture","keyup","blur"])b.addEventListener(ev,release);step.append(b);
    }else{const info=document.createElement("p");info.textContent="Allow the components to finish. This step is not scored.";step.append(info);}
   }
  }
  function tick(t){
   if(done)return;if(t>=deadline){finish();return;}
   const left=Math.max(0,deadline-t);bar.style.width=left/Math.max(1,deadline-startedAt)*100+"%";
   const fmt=ms=>Math.ceil(Math.max(0,ms)/1000)+"s";
   clock.textContent=standard?fmt(left)+" remaining":(stage?.kind==="wait"?"Simmering":fmt(stageDeadline-t)+" this check")+" · "+fmt(left)+" total";
   if(!standard){
    if(advanceAt&&t>=advanceAt){index++;draw();}
    else if(!advanceAt){if(stage?.kind!=="wait"&&t>=stageDeadline)pass(false);else animation?.(t);}
   }
   if(!done)raf=requestAnimationFrame(tick);
  }
  function switchToStandard(){
   if(done||standard)return;standard=true;success=0;if(rapid){deadline=Math.min(deadline,startedAt+plan.seconds*500);clearTimeout(timer);timer=setTimeout(()=>finish(),Math.max(0,deadline-performance.now()));}release();advanceAt=0;animation=null;step.replaceChildren();
   const title=document.createElement("h3");title.textContent="Crafting "+recipe.name;const info=document.createElement("p");info.textContent="Standard crafting. Your item will be ready automatically when the remaining time expires.";step.append(title,info);count.textContent="Standard craft";msg.textContent="";h.querySelector(".ts-craft-skip").hidden=true;
  }
  startedAt=performance.now();deadline=startedAt+plan.seconds*1000;
  if(standard){standard=false;switchToStandard();}else{h.querySelector(".ts-craft-skip").textContent="Use standard crafting";draw();}
  h.querySelector(".ts-craft-skip").onclick=switchToStandard;modal.addEventListener("cancel",e=>{e.preventDefault();switchToStandard();});modal.addEventListener("close",()=>finish(true));document.addEventListener("visibilitychange",release);window.addEventListener("blur",release);
  clearTimeout(timer);timer=setTimeout(()=>finish(),Math.max(0,deadline-performance.now()));raf=requestAnimationFrame(tick);
  try{modal.showModal();}catch(e){clearTimeout(timer);cancelAnimationFrame(raf);standard=true;timer=setTimeout(()=>finish(true),Math.max(0,deadline-performance.now()));}
 });
}
