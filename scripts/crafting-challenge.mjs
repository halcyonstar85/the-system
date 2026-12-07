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
 if(name==="camp meal"){const stages=[{kind:"ingredient",name:"Add the medicinal herb",tool:"Stove"},H("Stir the pot","Stove",1700)];stages[1].stove=true;for(let i=2;i<Math.min(5,d+1);i++)stages.push(T(["Adjust the heat","Season the meal","Finish the dish"][i-2],"Stove"));return stages;}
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
export function qualityRoll(score,rarity,rng=Math.random,bonus=0){
 const s=craftScore(score?.success,score?.total);s.chance=Math.min(50,s.chance+Math.max(0,Number(bonus)||0));const tier=rarityIndex(rarity),roll=s.chance>0&&tier<5?Math.floor(rng()*100)+1:null,upgraded=roll!==null&&roll<=s.chance;
 return {...s,roll,upgraded,from:NATIVE_TIERS[tier],to:NATIVE_TIERS[upgraded?tier+1:tier]};
}
export function runCraftChallenge(recipe,difficulty,rapid=false,onSession=null){
 const plan=challengePlan(recipe,difficulty);
 return new Promise((resolve,reject)=>{
  const modal=document.createElement("dialog");modal.className="ts-craft-game";
  const h=document.createElement("div");h.className="ts-craft-game-inner";modal.append(h);document.body.append(modal);
  h.innerHTML='<header><div><strong class="ts-craft-title"></strong><small>CRAFTING CHALLENGE</small></div></header><div class="ts-craft-timer"><i></i></div><div class="ts-craft-status"><span class="ts-craft-count"></span><span class="ts-craft-clock"></span></div><div class="ts-craft-step"></div><div class="ts-craft-message" aria-live="polite"></div>';
  h.querySelector(".ts-craft-title").textContent=recipe.name;
  const step=h.querySelector(".ts-craft-step"),msg=h.querySelector(".ts-craft-message"),clock=h.querySelector(".ts-craft-clock"),count=h.querySelector(".ts-craft-count"),bar=h.querySelector(".ts-craft-timer i");
  let index=0,success=0,completed=0,deadline=0,stageDeadline=0,stageStart=0,holding=false,held=0,last=0,raf=0,done=false,advanceAt=0,animation=null,pressed=null,stage=null,timer=0,startedAt=0,herbAdded=false;
  const release=()=>{holding=false;pressed?.classList.remove("holding");pressed=null;};
  const finish=(error=null)=>{if(done)return;done=true;clearTimeout(timer);cancelAnimationFrame(raf);document.removeEventListener("visibilitychange",release);window.removeEventListener("blur",release);release();if(error||!onSession){if(modal.open)modal.close();modal.remove();}else{step.replaceChildren();const status=document.createElement("h3");status.textContent="Finishing craft…";step.append(status);msg.textContent="";clock.textContent="";bar.style.width="100%";}if(error)reject(error);else resolve(craftScore(success,plan.count));};
  onSession?.({close:()=>{if(!done)finish(new Error("Crafting cancelled; materials retained."));else{if(modal.open)modal.close();modal.remove();}},reveal:project=>revealCraftResult(project,modal)});
  const pass=ok=>{if(done||advanceAt||!stage)return;if(performance.now()>=deadline){finish();return;}if(stage.kind!=="wait"&&performance.now()>=stageDeadline)ok=false;release();if(stage.kind!=="wait"){completed++;if(ok)success++;}if(stage.kind==="ingredient")herbAdded=true;msg.textContent=stage.kind==="wait"?"Ready":ok?"Success!":"Missed — continue";msg.dataset.result=ok?"success":"miss";if(index===plan.stages.length-1){finish();return;}advanceAt=performance.now()+Math.min(300,Math.max(0,deadline-performance.now()));for(const b of step.querySelectorAll("button"))b.disabled=true;};
  const button=(label,fn)=>{const b=document.createElement("button");b.type="button";b.textContent=label;b.addEventListener("click",fn);return b;};
  function draw(){
   if(index>=plan.stages.length){finish();return;}stage=plan.stages[index];stageStart=performance.now();stageDeadline=Math.min(deadline,stageStart+CHECK_SECONDS*1000);held=0;holding=false;last=stageStart;advanceAt=0;animation=null;msg.textContent="";step.replaceChildren();
   const tool=document.createElement("small");tool.textContent=stage.tool;const title=document.createElement("h3");title.textContent=stage.name;step.append(tool,title);
   count.textContent=success+" successful · "+completed+"/"+plan.count+" checks";
   if(stage.kind==="ingredient"){
    const {scene,pot}=stoveScene(step,false),herb=button("",()=>add());herb.className="ts-craft-herb";herb.setAttribute("aria-label","Add medicinal herb");herb.draggable=true;herb.innerHTML=herbArt+"<span>Medicinal Herb</span>";scene.append(herb);pot.tabIndex=-1;pot.setAttribute("aria-disabled","true");const add=()=>{if(done||advanceAt)return;scene.classList.add("added");herb.classList.add("used");pass(true);};herb.addEventListener("dragstart",e=>e.dataTransfer.setData("text/plain","ts-craft-herb"));pot.addEventListener("dragover",e=>e.preventDefault());pot.addEventListener("drop",e=>{e.preventDefault();if(e.dataTransfer.getData("text/plain")==="ts-craft-herb")add();});const info=document.createElement("p");info.textContent="Click or drag the herb into the pot.";step.append(info);
   }else if(stage.kind==="choose"){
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
    const ring=document.createElement("div");ring.className="ts-craft-ring";ring.style.setProperty("--fill","0%");ring.innerHTML='<span>0%</span>';let stove=null;if(stage.stove){stove=stoveScene(step,herbAdded);ring.classList.add("on-pot");stove.pot.append(ring);}else step.append(ring);
    const duration=(stage.ms+(stage.kind==="hold"?plan.difficulty*110:0))*(rapid&&stage.kind==="hold"?.5:1);animation=t=>{if(stage.kind==="hold"&&holding)held+=Math.min(100,t-last);last=t;const value=Math.min(1,(stage.kind==="wait"?t-stageStart:held)/duration);ring.style.setProperty("--fill",value*100+"%");ring.firstElementChild.textContent=Math.floor(value*100)+"%";if(value>=1)pass(true);};
    if(stage.kind==="hold"){
     const b=stove?stove.pot:button("Hold to prepare",()=>{});if(stove)b.setAttribute("aria-label","Hold to stir the pot");const press=e=>{if(advanceAt||done||holding)return;if(e.type==="keydown"&&![" ","Enter"].includes(e.key))return;e.preventDefault();holding=true;pressed=b;b.classList.add("holding");if(e.type==="pointerdown")try{b.setPointerCapture(e.pointerId);}catch{};};
     b.addEventListener("pointerdown",press);b.addEventListener("keydown",press);for(const ev of ["pointerup","pointercancel","lostpointercapture","keyup","blur"])b.addEventListener(ev,release);if(!stove)step.append(b);else{const info=document.createElement("p");info.textContent="Hold the pot to stir.";step.append(info);}
    }else{const info=document.createElement("p");info.textContent="Allow the components to finish. This step is not scored.";step.append(info);}
   }
  }
  function tick(t){
   if(done)return;if(t>=deadline){finish();return;}
   const left=Math.max(0,deadline-t);bar.style.width=left/Math.max(1,deadline-startedAt)*100+"%";
   const fmt=ms=>Math.ceil(Math.max(0,ms)/1000)+"s";
   clock.textContent=(stage?.kind==="wait"?"Simmering":fmt(stageDeadline-t)+" this check")+" · "+fmt(left)+" total";
   if(advanceAt&&t>=advanceAt){index++;draw();}
   else if(!advanceAt){if(stage?.kind!=="wait"&&t>=stageDeadline)pass(false);else animation?.(t);}
   if(!done)raf=requestAnimationFrame(tick);
  }
  startedAt=performance.now();deadline=startedAt+plan.seconds*1000;draw();
  modal.addEventListener("cancel",e=>e.preventDefault());modal.addEventListener("close",()=>{if(!done)finish(new Error("Crafting cancelled; materials retained."));});document.addEventListener("visibilitychange",release);window.addEventListener("blur",release);
  clearTimeout(timer);timer=setTimeout(()=>finish(),Math.max(0,deadline-performance.now()));raf=requestAnimationFrame(tick);
  try{modal.showModal();}catch(e){finish(e);}
 });
}

const stoveArt='<svg viewBox="0 0 360 232" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs><linearGradient id="ts-stove-metal" x2="0" y2="1"><stop stop-color="#68717b"/><stop offset="1" stop-color="#242d38"/></linearGradient><linearGradient id="ts-pot-metal" x2="1" y2="0"><stop stop-color="#332a25"/><stop offset=".48" stop-color="#98744b"/><stop offset="1" stop-color="#3d3028"/></linearGradient><radialGradient id="ts-fire-glow"><stop stop-color="#f7b344" stop-opacity=".55"/><stop offset="1" stop-color="#f7b344" stop-opacity="0"/></radialGradient></defs><ellipse cx="180" cy="218" rx="154" ry="9" fill="#070a0c" opacity=".65"/><path d="M68 142L91 119H269L292 142L279 200H81Z" fill="#24262a" stroke="#b48b4f" stroke-width="3"/><path d="M85 194L78 215H101L112 194M248 194L259 215H282L275 194" fill="#303136" stroke="#8b7047" stroke-width="3"/><path d="M70 146H290L282 157H78Z" fill="#a37a43" stroke="#e2be79" stroke-width="1.5"/><path d="M121 193V169Q180 145 239 169V193Z" fill="#0d1015" stroke="#b18b54" stroke-width="3"/><ellipse cx="180" cy="179" rx="48" ry="17" fill="#b16b31" opacity=".25"/><path d="M136 190L224 169M137 170L223 191" stroke="#684329" stroke-width="8" stroke-linecap="round"/><g fill="#e5ac55"><path d="M153 187Q140 175 156 163Q155 175 166 178Q170 165 179 162Q178 177 187 187Z"/><path d="M186 187Q178 174 194 164Q194 176 209 187Z"/></g><path d="M92 155V190M268 155V190" stroke="#b48b4f" stroke-width="4"/><g fill="#d2a361"><circle cx="92" cy="159" r="3"/><circle cx="92" cy="190" r="3"/><circle cx="268" cy="159" r="3"/><circle cx="268" cy="190" r="3"/></g><path d="M107 168L99 176L107 184L115 176Z M253 168L245 176L253 184L261 176Z" fill="#61d9da" stroke="#b6f8f0"/><path d="M51 178V129Q51 115 67 115H89M309 178V129Q309 115 293 115H271" fill="none" stroke="#b68749" stroke-width="7" stroke-linecap="round"/><path d="M51 178V129Q51 115 67 115H89M309 178V129Q309 115 293 115H271" fill="none" stroke="#e2bd76" stroke-width="2"/><circle cx="51" cy="179" r="9" fill="#5c3c26" stroke="#cda46a" stroke-width="2"/><circle cx="309" cy="179" r="9" fill="#5c3c26" stroke="#cda46a" stroke-width="2"/><ellipse cx="180" cy="131" rx="106" ry="26" fill="#18191c" stroke="#bb9254" stroke-width="3"/><ellipse cx="180" cy="134" rx="102" ry="36" fill="url(#ts-fire-glow)"/><path d="M96 136Q180 164 264 136" fill="none" stroke="#69dcdf" stroke-width="2" stroke-dasharray="4 10"/><g class="ts-craft-flames" fill="#f5a73d" stroke="#ffce6c" stroke-width="1.5"><path d="M107 137Q92 121 114 106Q109 120 127 125Q129 107 142 103Q143 126 151 137Z"/><path d="M153 139Q143 122 161 110Q163 125 175 130Q182 106 190 102Q188 122 203 139Z"/><path d="M208 137Q199 122 218 109Q216 126 232 130Q236 111 248 109Q244 127 253 137Z"/></g><g class="ts-craft-pot-art"><path d="M104 80H80Q64 80 67 97Q68 105 95 105M256 80H280Q296 80 293 97Q292 105 265 105" fill="none" stroke="#859da4" stroke-width="8" stroke-linecap="round"/><path d="M99 75L110 125Q116 139 180 139Q244 139 250 125L261 75Z" fill="url(#ts-pot-metal)" stroke="#a7bcc2" stroke-width="2"/><ellipse cx="180" cy="75" rx="81" ry="25" fill="#a7bcc2" stroke="#d4dfe0" stroke-width="2"/><ellipse cx="180" cy="76" rx="72" ry="19" fill="#976033"/><ellipse cx="180" cy="76" rx="65" ry="15" fill="#c18b48"/><g class="ts-craft-herbs-in" fill="#558e49"><ellipse cx="150" cy="73" rx="7" ry="3" transform="rotate(-26 150 73)"/><ellipse cx="194" cy="81" rx="8" ry="3" transform="rotate(20 194 81)"/><ellipse cx="212" cy="69" rx="6" ry="3"/><ellipse cx="166" cy="84" rx="6" ry="3"/></g><g fill="#e9c58a"><circle cx="139" cy="80" r="2"/><circle cx="179" cy="70" r="3"/><circle cx="219" cy="80" r="2"/></g><g class="ts-craft-steam" fill="none" stroke="#d9e7e9" stroke-width="3" stroke-linecap="round"><path d="M149 50Q136 39 149 27T149 7"/><path d="M183 49Q197 37 183 25T183 5"/><path d="M215 51Q201 39 215 28"/></g></g></svg>';
const herbArt='<svg viewBox="0 0 70 74" aria-hidden="true"><g fill="none" stroke="#c0c98b" stroke-width="3" stroke-linecap="round"><path d="M35 66Q30 35 21 13M35 66Q45 32 52 10M35 66V17"/></g><g fill="#6ba659" stroke="#abd78a" stroke-width="1"><ellipse cx="17" cy="18" rx="8" ry="13" transform="rotate(-35 17 18)"/><ellipse cx="30" cy="31" rx="8" ry="12" transform="rotate(35 30 31)"/><ellipse cx="37" cy="15" rx="7" ry="13"/><ellipse cx="53" cy="15" rx="8" ry="13" transform="rotate(30 53 15)"/><ellipse cx="49" cy="38" rx="8" ry="12" transform="rotate(40 49 38)"/><ellipse cx="20" cy="43" rx="8" ry="11" transform="rotate(-40 20 43)"/></g><path d="M28 58L43 58" stroke="#d2af71" stroke-width="5" stroke-linecap="round"/></svg>';
function stoveScene(step,added){
 const scene=document.createElement("div");scene.className="ts-craft-stove"+(added?" added":"");scene.innerHTML=stoveArt;step.append(scene);
 const pot=document.createElement("button");pot.type="button";pot.className="ts-craft-pot-target";pot.setAttribute("aria-label","Cooking pot");scene.append(pot);return {scene,pot};
}
const rarityNames=["Common","Uncommon","Rare","Epic","Legendary","Mythic"],rarityColors=["#c1c5c9","#6bd28a","#75b0ff","#d39aff","#ffbe59","#ff7379"];
export function revealCraftResult(project,modal=null){
 if(!modal){modal=document.createElement("dialog");modal.className="ts-craft-game";document.body.append(modal);}
 if(!modal.isConnected)return;
 const tier=rarityIndex(project.output?.system?.rarity),upgraded=!!project.challenge?.upgraded;
 modal.classList.add("ts-craft-result-dialog");modal.classList.toggle("masterwork",upgraded);modal.style.setProperty("--result-rarity",rarityColors[tier]);
 const panel=document.createElement("div");panel.className="ts-craft-result";panel.innerHTML='<div class="ts-craft-burst" aria-hidden="true"></div><div class="ts-craft-result-label"></div><div class="ts-craft-result-item"><img alt=""><span class="ts-craft-result-quantity"></span></div><h2></h2><div class="ts-craft-result-rarity"></div><div class="ts-craft-result-score"></div><button type="button">Continue</button>';
 panel.querySelector(".ts-craft-result-label").textContent=upgraded?"QUALITY INCREASED":project.challenge?.bulk?"BULK CRAFT COMPLETE":"CRAFT COMPLETE";
 panel.querySelector("img").src=project.output?.img||"icons/svg/item-bag.svg";panel.querySelector(".ts-craft-result-quantity").textContent="×"+project.outputQty;panel.querySelector("h2").textContent=project.name;
 panel.querySelector(".ts-craft-result-rarity").textContent=upgraded?rarityNames[rarityIndex(project.challenge.from)]+" → "+rarityNames[tier]:rarityNames[tier];
 panel.querySelector(".ts-craft-result-score").textContent=project.challenge?.bulk?project.outputs.map(x=>x.output.name+" ×"+x.quantity).join(" · ")+" · "+project.challenge.duplicates+" bonus items":project.challenge?.total?project.challenge.success+"/"+project.challenge.total+" successful checks · "+project.challenge.chance+"% quality chance":"";
 if(project.xpAward){const a=project.xpAward,x=document.createElement("div");x.className="ts-craft-result-score";x.textContent="+"+a.total+" PXP"+(a.masterworkXP?" · Masterwork +"+a.masterworkXP:"")+(a.first?" · New discovery +"+a.discoveryXP:"")+(a.firstMaster?" · Masterwork discovery +"+a.masterworkDiscoveryXP:"");panel.insertBefore(x,panel.querySelector("button"));}
 const burst=panel.querySelector(".ts-craft-burst");for(let i=0;i<(upgraded?24:8);i++){const spark=document.createElement("i");spark.style.setProperty("--angle",(i*360/(upgraded?24:8))+"deg");spark.style.setProperty("--distance",(upgraded?105+i%3*22:48+i%3*12)+"px");spark.style.setProperty("--delay",(i%4*35)+"ms");burst.append(spark);}
 const close=()=>{if(modal.open)modal.close();modal.remove();};panel.querySelector("button").onclick=close;modal.addEventListener("close",()=>modal.remove(),{once:true});modal.addEventListener("cancel",e=>{e.preventDefault();close();});modal.replaceChildren(panel);if(!modal.open)modal.showModal();panel.querySelector("button").focus();
}
