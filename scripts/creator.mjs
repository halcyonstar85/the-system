import {initializeInventory} from "./inventory-storage.mjs";

// Imported ancestries sometimes store separate language-only Trait records
// with identical pools. Consolidate compatible records on the copied item
// before native advancement runs; never change the original compendium.
export function consolidateRacialLanguages(data){
 const source=data.system?.advancement;if(!source)return data;
 const rows=Array.isArray(source)?source:Object.values(source);
 const groups=new Map(),removed=new Set();
 for(const row of rows){
  if(row.type!=="Trait")continue;
  const c=row.configuration??{},grants=Array.from(c.grants??[]),choices=Array.from(c.choices??[]);
  const keys=[...grants,...choices.flatMap(x=>Array.from(x.pool??[]))];
  if(!keys.length||!keys.every(k=>typeof k==="string"&&k.startsWith("languages:")))continue;
  if(Array.from(row.value?.chosen??[]).length)continue;
  // Preserve level, replacement policy and mode. Restricted pools retain
  // their individual choice definitions; native Trait still applies them.
  const key=JSON.stringify([row.level??0,c.mode??"default",!!c.allowReplacements]);
  const first=groups.get(key);
  if(!first){groups.set(key,row);continue;}
  const target=first.configuration;
  target.grants=[...new Set([...Array.from(target.grants??[]),...grants])];
  target.choices=[...Array.from(target.choices??[]),...choices];
  removed.add(row);
 }
 if(removed.size)data.system.advancement=Array.isArray(source)?rows.filter(row=>!removed.has(row)):Object.fromEntries(Object.entries(source).filter(([,row])=>!removed.has(row)));
 return data;
}

import {backgroundSlots,backgroundChoiceOptions,validBackgroundChoices,missingBackgroundChoices,randomBackgroundChoices,fixedBackgroundConflicts} from "./background-choices.mjs";
import {grantSideJumpsuit} from "./starter-clothing.mjs";
import {backgroundTrainingText} from "./background-training.mjs";
import {KIT_TYPES,STATION_TYPES} from "./crafting-stations.mjs";
import {attunementIntro,preloadCreatorArt} from "./attunement-intro.mjs";
import {classData,initialClassCatalog,coreFeatOptions} from "./skill-catalogue.mjs";
import {initialize,initialOrigin,applyInitialOrigin,rememberInitialFeatures} from "./progression.mjs";
import {towerBackgrounds,backgroundData,backgroundFeature} from "./backgrounds.mjs";
import {isFreshStart,eligibleBackground,randomBackgroundPool,clearIneligibleFreshStart,freshStartRequirements,freshStartAdvancement,auditFreshStart,FRESH_START_FEATS} from "./fresh-start.mjs";
import {applySystemAdvancement,workflowWindow,workflowPage,workflowPending,workflowStatus,completeCreatorMagic,completeCreatorExpertise,skipCreatorSpellFlow,completeClassChoices,missingClassChoices,beginCreatorReview,endCreatorReview,creatorBack} from "./advancement.mjs";
import {loadAncestries,NATIVE} from "./ancestries.mjs";
import {bindAncestryTooltips,clearAncestryTooltips,renderFullAncestry} from "./ancestry-tooltip.mjs";
import {creatorArtwork,creatorPrototypeToken,syncCreatorRingSubject,legacyCreatorRingRepair} from "./creator-art.mjs";
import "./creator-spawn.mjs";
import {bindCreatorSounds} from "./creator-ui-audio.mjs";
import {setCreatorProgress,clearCreatorProgress,sideBrand,progressMarkup,progressCounts} from "./creator-loading.mjs";
import {STAGES,PROMPTS,stageValid,missingStageRequirements,generateOrigins,originRecord,starChart,MINISTRY_STAMP,NATIVE_BORN_STAMP,birthRecord,setBirthplace,originProfile,auditIdentity,auditReferences,auditTraits,registerCreatorIdentity,identityHeader,extraGalleryChoice,confirmExtraChoice,fullCharacterName,rerollOrigins,reviewPortraitSources,reviewPortraitMarkup} from "./creator-registry.mjs";
import {validAncestrySizes,carryAncestrySizes,randomAncestrySizes} from "./creator-size.mjs";
import {setRequirementButton,missingGalleryRequirements} from "./creator-requirements.mjs";
import {state as progressionState} from "./progression.mjs";
import {auditStartingMagic,hasMissingFeatChoices,legalTraitOption} from "./advancement.mjs";
const ID="the-system";
const keys=["str","dex","con","int","wis","cha"],costs=[0,1,2,3,4,5,7,9];
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const pick=a=>a[Math.floor(Math.random()*a.length)];
const stamp=MINISTRY_STAMP;
function standardizeBackground(data){
 const original=data.system.advancement??{};
 // Preserve only reviewed occupational features, not original mechanical grants.
 const retained=Object.values(original).filter(a=>a.type==="ItemGrant"&&
 a.configuration?.items?.length===1&&/\.64N1NWh9kC1dI7zN$/.test(a.configuration.items[0].uuid));
 const trait=(name,pool,count=2)=>({_id:foundry.utils.randomID(),type:"Trait",name,level:0,configuration:{mode:"default",allowReplacements:false,grants:[],choices:[{count,pool}]},value:{chosen:[]}});
 const advancements=[trait("Skill Proficiencies",["skills:*"]),trait("Tools and Languages",["tool:*","languages:*"],isFreshStart(data.system.identifier)?1:2),...retained];
 data.system.advancement=Array.isArray(original)?advancements:Object.fromEntries(advancements.map(a=>[a._id,a]));
}
async function loadBackgroundOptions(){
 const trait=game.dnd5e?.documents?.Trait??globalThis.dnd5e?.documents?.Trait;
 if(!trait?.choices)throw Error("Native proficiency catalog unavailable.");
 const rows=await Promise.all(["skills","tool","languages"].map(k=>trait.choices(k,{prefixed:true})));
 const emptyActor={system:{traits:{languages:{value:[]}}}};
 const convert=(list,kind)=>list.asOptions().filter(o=>!o.disabled&&o.value&&!/:ALL$|:\*$/.test(o.value)&&legalTraitOption(o,emptyActor)).map(o=>({value:o.value,label:game.i18n.localize(o.label),group:kind==="skills"?"":kind==="tool"?"Tool proficiency":"Language"})).sort((a,b)=>a.label.localeCompare(b.label));
 return {skills:convert(rows[0],"skills"),extra:[...convert(rows[1],"tool"),...convert(rows[2],"languages")]};
}
async function runCreatorAudit(el,actor,selection,origin,api){
 const groups=[
 ["Identity & attunement",()=>auditIdentity(actor,selection,origin,progressionState(actor),api.professionState(actor).backgroundTraining)],
 ["Features & item grants",()=>[...auditReferences([...actor.items]),...auditFreshStart(actor,selection)]],
 ["Proficiencies & languages",()=>auditTraits(actor)],
 ["Class features & specializations",()=>missingClassChoices(actor,selection.class.key,1,origin??"")?["Required class choices are incomplete."]:[]],
 ["Spell access & feat grants",()=>[...auditStartingMagic(actor,selection.class.key),...(hasMissingFeatChoices(actor)?["A feat is missing required spell choices."]:[])]]];
 const results=[];
 const render=()=>{workflowPage(el,'<div class="ts-window ts-side-audit"><header>'+sideBrand()+'</header><main><div class="ts-side-load-card"><div class="ts-side-load-kicker"><i class="fas fa-shield-alt"></i> SECURITY PROTOCOL · REGISTRY VALIDATION</div><h2>S.I.D.E. audit in progress</h2><p>Please wait while your attunement record is verified.</p>'+progressMarkup(progressCounts(results.length,groups.length),"Security audit progress")+'<div class="ts-audit-checks">'+groups.map(([name],i)=>'<div><i class="fas '+(i<results.length?(results[i].length?"fa-exclamation-triangle":"fa-check"):i===results.length?"fa-circle-notch fa-spin":"fa-lock")+'"></i><span>'+esc(name)+'</span><small>'+(i<results.length?(results[i].length?"FLAGGED":"VERIFIED"):i===results.length?"VERIFYING":"QUEUED")+'</small></div>').join("")+'</div><small>SECURE SESSION · FINAL CONFIRMATION LOCKED</small></div></main></div>');el.setAttribute("aria-busy","true");};
 const paint=()=>new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));
 render();await paint();
 for(const [name,check] of groups){results.push(check().map(x=>name+": "+x));render();await paint();}
 const issues=results.flat();if(issues.length)throw Error("S.I.D.E. audit failed: "+issues.join(" | "));
}

function confirmCharacter(actor,selection,review){
 return new Promise(resolve=>{
 const el=workflowWindow(),controller=new AbortController();
 const skills=Object.entries(actor.system.skills??{}).filter(([,v])=>v.value>=1).map(([k])=>game.i18n.localize(CONFIG.DND5E.skills[k]?.label??k));
 const scores=keys.map(k=>k.toUpperCase()+" "+actor.system.abilities[k].value).join(" / ");
 const names=type=>actor.items.filter(i=>i.type===type).map(i=>esc(i.name)).sort().join(", ")||"None";
 const spells=actor.items.filter(i=>i.type==="spell"&&(Number(i.system.level)===0||i.system.prepared>0||!i.system.canPrepare)).map(i=>esc(i.name)).sort().join(", ")||"None";
 const bg=actor.items.find(i=>i.type==="background");const bgKeys=Object.values(bg?.toObject().system?.advancement??{}).filter(a=>a.type==="Trait").flatMap(a=>Array.from(a.value?.chosen??[]));const bgNames=bgKeys.map(k=>[...selection.backgroundOptions.skills,...selection.backgroundOptions.extra].find(o=>o.value===k)?.label??k.split(":").at(-1));
 const details='<h3>Background Proficiencies</h3><p>'+esc(bgNames.join(", "))+'</p><h3>Occupational Training</h3><p>'+esc(backgroundTrainingText(selection.background.id))+(selection.kit?" · "+esc(STATION_TYPES[selection.kit]):"")+'</p><h3>Specialization</h3><p>'+names("subclass")+'</p><h3>Features & Feats</h3><p>'+names("feat")+'</p><h3>Cantrips & Available Spells</h3><p>'+spells+'</p>';
 workflowPage(el,'<div class="ts-window ts-creator-review"><header><small>S.I.D.E. // AUDIT VERIFIED</small><h1>'+esc(actor.name)+'</h1></header><main class="ts-review-layout">'+reviewPortraitMarkup(actor,selection)+'<section class="ts-review-summary" tabindex="0" aria-label="Character summary"><aside><h3>'+esc(selection.race.name)+' · '+esc(selection.class.name)+' · '+esc(selection.background.name)+'</h3><p>'+esc(scores)+'</p><p>HP '+esc(actor.system.attributes.hp.max)+'</p><h3>Skill Proficiencies</h3><p>'+esc(skills.join(", "))+'</p>'+details+'</aside>'+originProfile(actor,"review")+'</section></main><footer><button data-final="discard">Discard Character</button><button data-final="back">Back</button><button data-final="create">Create Character</button></footer></div>');
 const portrait=el.querySelector(".ts-review-race-image"),sources=reviewPortraitSources(actor,selection);let sourceIndex=0;
 if(portrait){const next=()=>{if(++sourceIndex<sources.length)portrait.src=sources[sourceIndex];};portrait.addEventListener("error",next,{signal:controller.signal});if(portrait.complete&&!portrait.naturalWidth)next();}
 el.addEventListener("click",e=>{const action=e.target.closest("button")?.dataset.final;if(!action)return;controller.abort();workflowPending(el);resolve(action);},{signal:controller.signal});
 });
}


let loading=false;
async function openCreator(){
 const existing=document.getElementById("ts-creator");
 if(existing){existing.hidden=false;existing.style.display="flex";ui.notifications.warn("The System already has an open workflow. Cancel its current selection, or use Reload Foundry if it is stuck.");return;}
 if(loading){ui.notifications.info("The System is already loading character creation content.");return;}
 if(!game.user.can("ACTOR_CREATE"))return ui.notifications.warn("You need permission to create Actors.");
 loading=true;
 let el;
 try{
 el=workflowWindow();el.classList.add("ts-creation-session");bindCreatorSounds(el);
 const [ancestries,classes,backgroundOptions]=await attunementIntro(el,async(report)=>{
  let completed=0;const track=promise=>Promise.resolve(promise).then(value=>{report(++completed,3);return value;});
  const data=await Promise.all([track(loadAncestries()),track(initialClassCatalog()),track(loadBackgroundOptions())]);
  if(!data[1].length||!towerBackgrounds.length)throw Error("Missing 2014 class or background compendium content.");
  preloadCreatorArt(data[0],data[1]);return data;
 },workflowPage);
 const catalog={class:classes,background:towerBackgrounds.map(b=>({...b,uuid:"tower-background:"+b.id})).sort((a,b)=>a.name.localeCompare(b.name))};
 const groups=[...ancestries.native,{name:"Extraplanar",img:"modules/the-system/assets/backgrounds/extraplanar-arrow.svg",variants:ancestries.extra.flatMap(g=>g.variants)}];
 const s={kit:null,freshStartConsent:false,backgroundChoices:{},backgroundKnown:[],backgroundOptions,step:"ancestry",group:null,extraGroup:null,bornOnOrenthis:null,origins:null,originIndex:null,planetName:"",race:null,raceSizes:{},class:null,background:null,name:"",surname:"",scores:[8,8,8,8,8,8]};
 const spent=()=>s.scores.reduce((n,v)=>n+costs[v-8],0);
 el=workflowWindow();registerCreatorIdentity(el,s);let busy=false,controller,extraOverlay=null,backgroundDetail=false;
 const stages=()=>STAGES;
 const label={ancestry:"Identity & Ancestry",class:"Class & Attributes",background:"Background & Origin"};
 const card=(e,attr,selected,disabled=false,sub="")=>{
 const race=attr.startsWith("data-variant=")?e:((attr.startsWith("data-group=")||attr.startsWith("data-extra="))&&e.name!=="Extraplanar"&&e.variants?.length===1?e.variants[0]:null);
 return '<button type="button" '+attr+(race?' data-ancestry-tip="'+esc(race.uuid)+'"':"")+' class="'+(selected?"selected":"")+'" '+(disabled?"disabled":"")+'><img src="'+esc(e.img||"icons/svg/mystery-man.svg")+'" alt="">'+esc(e.name)+(sub?'<small>'+esc(sub)+'</small>':"")+'</button>';
 };
 function setRace(race){s.raceSizes=carryAncestrySizes(s.race,race,s.raceSizes);s.race=race;}
 function sizeMarkup(race,selected={}){return (race?.sizeChoices??[]).map(row=>'<section class="ts-race-size"><h3>Size</h3><div class="ts-race-size-options" role="group" aria-label="Ancestry size">'+row.sizes.map(size=>'<button type="button" data-race-size-id="'+esc(row.id)+'" data-race-size="'+esc(size)+'" class="'+(selected[row.id]===size?"selected":"")+'" aria-pressed="'+(selected[row.id]===size)+'">'+esc(game.i18n.localize(CONFIG.DND5E.actorSizes[size]?.label??size))+'</button>').join("")+'</div></section>').join("");}
 function selectSize(target,b){const row=target.race?.sizeChoices?.find(r=>r.id===b.dataset.raceSizeId);if(row?.sizes.includes(b.dataset.raceSize))target.raceSizes={...target.raceSizes,[row.id]:b.dataset.raceSize};}
 function selectGroup(g){if(g.name!=="Extraplanar"){s.bornOnOrenthis=null;s.origins=null;s.originIndex=null;s.planetName="";}s.group=g.name;s.extraGroup=null;setRace(g.name==="Extraplanar"?null:g.variants.length===1?g.variants[0]:null);}

 function variantGrid(g){if(!g)return '<div class="ts-variant-empty">Select an ancestry.</div>';if(g.variants.length===1)return '<h3>'+esc(g.variants[0].name)+'</h3>';return '<h3>'+esc(g.name)+'</h3><p class="ts-variant-prompt">Choose a variant to continue.</p><div class="ts-grid ts-variant-grid">'+g.variants.map((v,i)=>card(v,'data-variant="'+i+'"',s.race?.uuid===v.uuid)).join("")+'</div>';}
 function openExtraGallery(){
 if(extraOverlay)return;
 const underlying=el.querySelector(":scope > .ts-window");if(!underlying)return;
 const previousFocus=document.activeElement;
 clearAncestryTooltips(el);
 underlying.inert=true;underlying.setAttribute("aria-hidden","true");
 const overlay=document.createElement("div");overlay.className="ts-extra-overlay";overlay.setAttribute("role","dialog");overlay.setAttribute("aria-modal","true");overlay.setAttribute("aria-label","Select extraplanar ancestry");el.append(overlay);extraOverlay=overlay;
 let choice=extraGalleryChoice(ancestries.extra.find(g=>g.name===s.extraGroup),s.race,s.raceSizes),showDetails=!!choice.race,galleryScroll=0;
 const close=(confirmed=false)=>{
  if(confirmed&&!confirmExtraChoice(s,choice))return;
  clearAncestryTooltips(overlay);overlay.remove();extraOverlay=null;underlying.inert=false;underlying.removeAttribute("aria-hidden");
  if(confirmed){render();el.querySelector('[data-action="change-extra"]')?.focus();}
  else{bindAncestryTooltips(el,[...ancestries.native,...ancestries.extra].flatMap(g=>g.variants));previousFocus?.focus?.();}
 };
 function paint(){
  clearAncestryTooltips(overlay);
  const previousList=overlay.querySelector(".ts-ancestry-list");if(previousList)galleryScroll=previousList.scrollTop;
  const detailScroll=overlay.querySelector(".ts-ancestry-detail")?.scrollTop??0;
  const {family,race}=choice;
  const detail=family?'<h2>'+esc(family.name)+'</h2><p>'+(race?"Selected: "+esc(race.name)+". Confirm when ready.":"Choose your ancestry variation.")+'</p>'+sizeMarkup(race,choice.raceSizes)+'<div class="ts-grid ts-variant-grid">'+family.variants.map((v,i)=>card(v,'data-variant="'+i+'"',race?.uuid===v.uuid)).join("")+'</div>':'<h2>Extraplanar Registry</h2><p>Select an ancestry to view its variations.</p>';
  overlay.innerHTML='<div class="ts-window ts-extra-gallery"><header><small>S.I.D.E. // EXTRAPLANAR REGISTRY</small><h1>Who are you?</h1><p>Select your extraplanar ancestry.</p>'+identityHeader(s)+'</header><main><div class="ts-ancestry-layout">'+(showDetails&&race?'<section class="ts-ancestry-full-panel"><div class="ts-ancestry-full-toolbar"><button type="button" data-extra-action="browse"><i class="fas fa-arrow-left" aria-hidden="true"></i> Back to Ancestries</button><small>COMPLETE RACIAL RECORD</small></div><div class="ts-ancestry-full-content" tabindex="0" aria-label="Complete racial information"></div></section>':'<div class="ts-ancestry-list" tabindex="-1"><div class="ts-grid">'+ancestries.extra.map((g,i)=>card(g,'data-extra="'+i+'"',family?.name===g.name,!g.variants.length)).join("")+'</div></div>')+'<aside class="ts-ancestry-detail">'+detail+'</aside></div></main><footer><button data-extra-action="cancel">Cancel</button><button data-extra-action="fate">⚄ Let the Fates Decide</button><button data-extra-action="confirm" '+(race?"":"disabled")+'>Confirm</button></footer></div>';
  setRequirementButton(overlay.querySelector('[data-extra-action="confirm"]'),!race||!validAncestrySizes(race,choice.raceSizes),missingGalleryRequirements(choice));
  if(!showDetails||!race)bindAncestryTooltips(overlay,ancestries.extra.flatMap(g=>g.variants));
  const list=overlay.querySelector(".ts-ancestry-list");if(list)list.scrollTop=galleryScroll;
  const full=overlay.querySelector(".ts-ancestry-full-content");if(full&&race)void renderFullAncestry(full,race);
  const pane=overlay.querySelector(".ts-ancestry-detail");if(pane)pane.scrollTop=detailScroll;
 }
 overlay.addEventListener("click",event=>{
  const b=event.target.closest("button");if(!b||b.disabled)return;
  if(b.dataset.raceSize!==undefined){selectSize(choice,b);paint();return;}
  if(b.dataset.extraAction==="cancel"){close();return;}
  if(b.dataset.extraAction==="confirm"){close(true);return;}
  if(b.dataset.extraAction==="browse"){showDetails=false;paint();overlay.querySelector(".ts-ancestry-list")?.focus({preventScroll:true});return;}
  if(b.dataset.extraAction==="fate"){const g=pick(ancestries.extra.filter(g=>g.variants.length));if(g){choice=extraGalleryChoice(g,pick(g.variants));choice.raceSizes=randomAncestrySizes(choice.race);showDetails=!!choice.race;paint();overlay.querySelector('[data-extra-action="confirm"]')?.focus();}return;}
  if(b.dataset.extra!==undefined){const g=ancestries.extra[Number(b.dataset.extra)];if(!g?.variants.length)return;choice=extraGalleryChoice(g,choice.race,choice.raceSizes);showDetails=!!choice.race;paint();const pane=overlay.querySelector(".ts-ancestry-detail");if(pane)pane.scrollTop=0;overlay.querySelector('[data-variant="0"]')?.focus();return;}
  if(b.dataset.variant!==undefined){const i=Number(b.dataset.variant),v=choice.family?.variants[i];if(v){choice=extraGalleryChoice(choice.family,v,choice.race?.uuid===v.uuid?choice.raceSizes:{});showDetails=true;paint();overlay.querySelector('[data-variant="'+i+'"]')?.focus();}}
 });
 overlay.addEventListener("keydown",event=>{
  if(event.key==="Escape"){event.preventDefault();event.stopPropagation();close();return;}
  if(event.key!=="Tab")return;const buttons=[...overlay.querySelectorAll("button:not(:disabled),[tabindex=\"0\"]")];if(!buttons.length)return;
  const first=buttons[0],last=buttons.at(-1);if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
 });
 paint();overlay.querySelector("button:not(:disabled)")?.focus();
 }
 function currentRequirements(){
  const detail=s.step==="background"&&backgroundDetail;
  const missing=detail?[]:missingStageRequirements(s);
  if(detail&&!s.background)missing.push("Select a background.");
  if(detail&&(s.background?.training?.kit||s.background?.training?.choice)&&!s.kit)missing.push(s.background.training.choice?"Choose a crafting profession.":"Choose an artisan’s kit.");
  if(s.step==="background"&&s.background){
   for(const slot of missingBackgroundChoices(backgroundOptions,s.backgroundChoices,s.backgroundKnown,s.background.id))missing.push("Choose "+slot.label.toLowerCase()+".");
   missing.push(...freshStartRequirements(s));
  }
  return missing;
 }
 function valid(){return currentRequirements().length===0&&(s.step!=="background"||validBackgroundChoices(backgroundOptions,s.backgroundChoices,s.backgroundKnown,s.background?.id));}
 function refreshContinue(){
  const missing=currentRequirements();
  setRequirementButton(el.querySelector('[data-action="next"]'),!valid(),missing);
 }
 async function updateBackgroundKnown(){
  const docs=await Promise.all([s.race,s.class].map(e=>e?.uuid?fromUuid(e.uuid):null));
  s.backgroundKnown=docs.flatMap(d=>fixedBackgroundConflicts(d?.toObject?.()??d));
  for(const slot of backgroundSlots(s.background?.id)){if(!backgroundChoiceOptions(slot,backgroundOptions,s.backgroundChoices,s.backgroundKnown).some(o=>o.value===s.backgroundChoices[slot.key]))delete s.backgroundChoices[slot.key];}
 }
 function backgroundChoiceHTML(){
  return '<div class="ts-background-training"><h4>Background Proficiencies</h4><p>'+(isFreshStart(s.background?.id)?"Choose two skills and one tool proficiency or language.":"Choose two skills and two additional tool proficiencies or languages in any combination.")+'</p>'+backgroundSlots(s.background?.id).map(slot=>{
   const opts=backgroundChoiceOptions(slot,backgroundOptions,s.backgroundChoices,s.backgroundKnown);
   const options=rows=>rows.map(o=>'<option value="'+esc(o.value)+'" '+(s.backgroundChoices[slot.key]===o.value?"selected":"")+'>'+esc(o.label)+'</option>').join("");
   const group=(label,rows)=>rows.length?'<optgroup label="'+esc(label)+'">'+options(rows)+'</optgroup>':"";
   return '<label>'+esc(slot.label)+'<select data-background-choice="'+esc(slot.key)+'"><option value="">Choose '+(slot.kind==="skills"?"a skill":"a tool or language")+'</option>'+(slot.kind==="skills"?options(opts):group("Tool proficiencies",opts.filter(o=>o.group==="Tool proficiency"))+group("Languages",opts.filter(o=>o.group==="Language")))+'</select></label>';
  }).join("")+'</div>'+(isFreshStart(s.background?.id)?'<div class="ts-background-training"><h4>Unwritten Potential</h4><p>After ancestry and class choices, select one unlearned feat: '+esc(FRESH_START_FEATS.join(", "))+' .</p><h4>Voluntary Memory Erasure</h4><p>Autobiographical memories will be erased; essential knowledge and cognition remain intact.</p><label><input type="checkbox" id="ts-fresh-start-consent" '+(s.freshStartConsent?"checked":"")+'> I voluntarily authorize memory erasure.</label></div>':"");
 }
 function render(){
 if(clearIneligibleFreshStart(s))backgroundDetail=false;
 clearAncestryTooltips(el);
 clearCreatorProgress(el);
 const step=s.step,scroll=el.querySelector(".ts-ancestry-list")?.scrollTop??0,mainScroll=el.querySelector(".ts-window>main")?.scrollTop??0;let body="";
 if(step==="ancestry"){
 body='<div class="ts-grid ts-ancestry-groups">'+groups.map((g,i)=>card(g,'data-group="'+i+'"',s.group===g.name,!g.variants.length,g.name==="Extraplanar"?"Extraplanar":"Native")).join("")+'</div>';
 const g=groups.find(x=>x.name===s.group);
 if(g?.name==="Extraplanar"&&s.race)body+='<aside class="ts-extra-selection"><img src="'+esc(s.race.img||"icons/svg/mystery-man.svg")+'" alt=""><div><small>REGISTERED ANCESTRY</small><h3>'+esc(s.race.name)+'</h3>'+stamp+'<button data-action="change-extra">Change Ancestry</button></div></aside>';
 else if(g)body+='<div class="ts-creator-native-variants">'+variantGrid(g)+'</div>';
 body+=sizeMarkup(s.race,s.raceSizes);
 }else if(step==="class"){
 const grid='<div class="ts-grid">'+catalog.class.map((e,i)=>card(e,'data-choice="'+i+'"',s.class?.uuid===e.uuid)).join("")+'</div>';
 const stats='<h3>What are your strengths?</h3><p class="ts-creator-points">'+(27-spent())+' / 27 points available</p>'+keys.map((k,i)=>'<div class="ts-stat"><span>'+k.toUpperCase()+' · Cost '+costs[s.scores[i]-8]+'</span><button data-stat="'+i+'" data-delta="-1" '+(s.scores[i]===8?"disabled":"")+'>−</button><b>'+s.scores[i]+'</b><button data-stat="'+i+'" data-delta="1" '+(s.scores[i]===15||spent()+costs[s.scores[i]-7]-costs[s.scores[i]-8]>27?"disabled":"")+'>+</button></div>').join("")+'<p>Racial modifiers are applied after allocation.</p><div class="ts-creator-attribute-actions"><button data-action="reset">Reset</button><button data-action="fate-attributes">Randomize attributes</button></div>';
 body='<div class="ts-creator-combined"><section>'+grid+(s.class?'<aside><h3>'+esc(s.class.name)+'</h3><p>'+esc(s.class.description)+'</p></aside>':"")+'</section><aside class="ts-creator-stat-panel">'+stats+'</aside></div>';
 }else if(step==="background"){
 let originHTML="";
 if(s.group==="Extraplanar"){
 originHTML+='<section class="ts-origin-registry"><small>S.I.D.E. // EXTRAPLANAR ORIGIN REGISTRY</small><h3>Were you born on Orenthis?</h3><div class="ts-birthplace-options"><button type="button" data-born="yes" class="'+(s.bornOnOrenthis===true?"selected":"")+'" aria-pressed="'+(s.bornOnOrenthis===true)+'">Yes · Born on Orenthis</button><button type="button" data-born="no" class="'+(s.bornOnOrenthis===false?"selected":"")+'" aria-pressed="'+(s.bornOnOrenthis===false)+'">No · Born elsewhere</button></div>';
 if(s.bornOnOrenthis===true)originHTML+='<div class="ts-lineage-preview">'+NATIVE_BORN_STAMP+'</div>';
 else if(s.bornOnOrenthis===false){s.origins??=generateOrigins();originHTML+='<div class="ts-origin-heading"><h3>Which world do you call home?</h3><button type="button" data-origin-reroll><i class="fa-solid fa-dice" aria-hidden="true"></i> Reroll Star Systems</button></div><p>Select your universe and name your homeworld.</p><div class="ts-origin-grid">'+s.origins.map((o,i)=>'<button data-origin="'+i+'" class="'+(s.originIndex===i?"selected":"")+'" aria-pressed="'+(s.originIndex===i)+'">'+starChart(o)+'<strong>Universe '+esc(o.universe)+'</strong><small>'+esc(o.kind)+'</small></button>').join("")+'</div>'+(s.originIndex!==null?'<label class="ts-creator-name">Planet name<input id="ts-planet-name" maxlength="80" value="'+esc(s.planetName)+'" placeholder="Name your homeworld"></label>':"");}
 originHTML+='</section>';
 }
 if(!backgroundDetail)body+=originHTML;
 if(!backgroundDetail&&s.background)body+='<aside class="ts-background-summary"><h3>'+esc(s.background.name)+'</h3><p>'+esc(backgroundTrainingText(s.background.id))+'</p><p>'+(validBackgroundChoices(backgroundOptions,s.backgroundChoices,s.backgroundKnown,s.background?.id)&&(!(s.background.training?.kit||s.background.training?.choice)||s.kit)?"Background choices complete.":"Background choices incomplete — select the background to finish.")+'</p></aside>';
 if(!backgroundDetail)body+='<div class="ts-grid">'+catalog.background.map((e,i)=>eligibleBackground(e,s)?card(e,'data-choice="'+i+'"',s.background?.uuid===e.uuid):"").join("")+'</div>';
 if(backgroundDetail&&s.background)body+='<section class="ts-background-detail-page"><div class="ts-background-detail-header"><img src="'+esc(s.background.img)+'" alt=""><div><small>SELECTED BACKGROUND</small><h3>'+esc(s.background.name)+'</h3><p>'+esc(s.background.description)+'</p></div><button type="button" data-action="change-background">Change Background</button></div><div class="ts-background-detail-columns"><section class="ts-background-perks"><div class="ts-background-training"><h4>'+esc(s.background.feature)+'</h4><p>'+esc(s.background.benefit)+'</p></div>'+'<div class="ts-background-training"><h4>Occupational Training</h4><p>'+esc(backgroundTrainingText(s.background.id))+'</p>'+((s.background.training?.kit||s.background.training?.choice)?'<label>Training Profession / Kit<select id="ts-background-kit"><option value="">Choose a profession</option>'+KIT_TYPES.map(k=>'<option value="'+esc(k)+'" '+(s.kit===k?"selected":"")+'>'+esc(s.background.training?.choice?k.charAt(0).toUpperCase()+k.slice(1):STATION_TYPES[k])+'</option>').join("")+'</select></label>':"")+'</div></section><section class="ts-background-proficiency-panel">'+backgroundChoiceHTML()+'</section></div></section>';
 if(backgroundDetail)body+=originHTML;
 }
 const list=stages();
 workflowPage(el,'<div class="ts-window"><header><small>S.I.D.E. / ATTUNEMENT REGISTRY</small><h1>THE SYSTEM</h1><div data-identity-slot="'+(step==="ancestry"?"edit":"read")+'"></div><div class="ts-creator-progress" aria-label="Character initialization progress">'+list.map((k,i)=>'<span class="'+(i<list.indexOf(step)?"complete":i===list.indexOf(step)?"current":"")+'" '+(i===list.indexOf(step)?'aria-current="step"':"")+'>'+esc(label[k])+'</span>').join("")+'</div><div class="ts-registration-prompt"><h2>'+esc(PROMPTS[step])+'</h2>'+(step==="ancestry"?'<small>Where do you come from?</small>':"")+'</div></header><main>'+body+'</main><footer><button data-action="close">Cancel</button><button data-action="back" '+(step==="ancestry"?"disabled":"")+'>Back</button>'+'<button data-action="fate">⚄ Let the Fates Decide</button>'+'<button data-action="next" '+(!valid()?"disabled":"")+'>'+(step==="background"&&backgroundDetail?"Confirm":"Continue")+'</button></footer></div>');
 refreshContinue();
 if(step==="ancestry")bindAncestryTooltips(el,[...ancestries.native,...ancestries.extra].flatMap(g=>g.variants));
 const listScroll=el.querySelector(".ts-ancestry-list");if(listScroll)listScroll.scrollTop=scroll;const main=el.querySelector(".ts-window>main");if(main)main.scrollTop=mainScroll;
 el.querySelector("#ts-planet-name")?.addEventListener("input",e=>{s.planetName=e.target.value;refreshContinue();});
 for(const select of el.querySelectorAll("[data-background-choice]"))select.addEventListener("change",e=>{s.backgroundChoices[select.dataset.backgroundChoice]=e.target.value;render();});
 el.querySelector("#ts-fresh-start-consent")?.addEventListener("change",e=>{s.freshStartConsent=e.target.checked;refreshContinue();});
 el.querySelector("#ts-background-kit")?.addEventListener("change",e=>{s.kit=e.target.value||null;refreshContinue();});
 el.querySelector("#ts-name")?.addEventListener("input",e=>{s.name=e.target.value;refreshContinue();});
 el.querySelector("#ts-surname")?.addEventListener("input",e=>{s.surname=e.target.value;});
 }
 function randomAttributes(){do{s.scores=keys.map(()=>8);while(spent()<27){const options=keys.map((_,i)=>i).filter(i=>s.scores[i]<15&&spent()+costs[s.scores[i]-7]-costs[s.scores[i]-8]<=27);if(!options.length)break;s.scores[pick(options)]++;}}while(spent()!==27);}
 function fate(){if(s.step==="ancestry"){const g=pick(groups.filter(g=>g.variants.length));if(!g)return;selectGroup(g);setRace(pick(g.variants));s.raceSizes=randomAncestrySizes(s.race);if(g.name==="Extraplanar")s.extraGroup=ancestries.extra.find(x=>x.variants.some(v=>v.uuid===s.race.uuid))?.name??null;}
 else if(s.step==="class"){s.class=pick(catalog.class);randomAttributes();}
 else if(s.step==="background"){s.background=pick(randomBackgroundPool(catalog.background));s.freshStartConsent=false;s.kit=(s.background.training?.kit||s.background.training?.choice)?pick(KIT_TYPES):null;s.backgroundChoices=randomBackgroundChoices(backgroundOptions,s.backgroundKnown);if(s.group==="Extraplanar"&&s.bornOnOrenthis===false){s.origins??=generateOrigins();s.originIndex??=Math.floor(Math.random()*s.origins.length);}}
 }
 function bind(){controller?.abort();controller=new AbortController();el.addEventListener("click",onClick,{signal:controller.signal});render();}
 function errorPage(err,cleanupError){
 busy=false;const error=String(err?.message??err),cleanup=cleanupError?'<p>Draft cleanup failed. Check the Actors directory before retrying: '+esc(cleanupError)+'</p>':"";
 workflowPage(el,'<div class="ts-window"><header><small>THE SYSTEM</small><h1>INITIALIZATION FAILED</h1></header><main><aside role="alert"><h2>Character not completed</h2><p>'+esc(error)+'</p>'+cleanup+'<p>Your selections are retained. Return to Background to retry, or close the creator.</p></aside></main><footer><button data-error="close">Close</button><button data-error="back">Return to Background</button></footer></div>');
 const failController=new AbortController();
 el.addEventListener("click",e=>{const action=e.target.closest("button")?.dataset.error;if(!action)return;failController.abort();if(action==="close"){el.remove();return;}s.step="background";bind();},{signal:failController.signal});
 }
 async function finish(){
 if(busy||!valid())return;busy=true;controller.abort();const journal=[];let target=0;
 while(true){
 let draft=null,phase="Preparing character",completed=0;const review=beginCreatorReview(journal,target);
 const advance=()=>setCreatorProgress(el,++completed,10);setCreatorProgress(el,0,10);
 try{
 workflowStatus(el,phase,"Resolving initial class specialization.");
 const M=game.dnd5e?.applications?.advancement?.AdvancementManager??globalThis.dnd5e?.applications?.advancement?.AdvancementManager;
 if(!M?.forNewItem)throw Error("Native advancement manager unavailable.");
 const origin=await initialOrigin(s.class.key);advance();
 phase="Loading selected character content";workflowStatus(el,phase,"Ancestry, class and background.");
 // Retain the established class-first advancement order so level-one ancestry grants are available.
 const items=await Promise.all([s.class,s.race,s.background].map(async entry=>{
 const custom=entry.uuid.startsWith("tower-background:"),doc=custom?null:await fromUuid(entry.uuid);
 if(!custom&&!doc)throw Error("Missing compendium item: "+entry.name);
 const data=custom?backgroundData(entry):doc.toObject();delete data._id;delete data.folder;delete data.ownership;
 if(data.type==="background"){
  standardizeBackground(data);
  if(isFreshStart(entry.id)){
   const grant=freshStartAdvancement(foundry.utils.randomID(),await coreFeatOptions());
   if(Array.isArray(data.system.advancement))data.system.advancement.push(grant);else data.system.advancement[grant._id]=grant;
  }
 }
 if(data.type==="class")return classData(doc);
 if(["race","species"].includes(data.type)){data.name=entry.name;consolidateRacialLanguages(data);}
 return data;
 }));
 advance();phase="Creating draft actor";workflowStatus(el,phase,fullCharacterName(s));
 const art=creatorArtwork(s.race.img);
 draft=await Actor.create({name:fullCharacterName(s),type:"character",...(art.portrait?{img:art.portrait}:{}),prototypeToken:creatorPrototypeToken(art),ownership:{default:CONST.DOCUMENT_OWNERSHIP_LEVELS.NONE,[game.user.id]:CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER},system:{abilities:Object.fromEntries(keys.map((k,i)=>[k,{value:s.scores[i]}]))},flags:{[ID]:{draft:true,registeredName:{given:s.name.trim(),surname:s.surname.trim()},...(art.equipment?{equipmentArt:{path:art.equipment,avatarLayerStack:null}}:{}),ancestry:s.race.uuid,class:s.class.uuid,background:s.background.uuid,origin:NATIVE.includes(s.group)?"native":"extraplanar",...birthRecord(s),...(isFreshStart(s.background.id)?{voluntaryMemoryErasure:true}:{})}}});
 if(!draft)throw Error("Actor creation canceled.");advance();
 const deferredExpertise=[];
 const fixedRace=items.find(i=>["race","species"].includes(i.type));
 for(const data of items){
 phase="Applying "+data.name;workflowStatus(el,phase,"Processing 2014 advancement choices.");
 const before=new Set(draft.items.map(i=>i.id));await applySystemAdvancement(M,draft,data,{
 ...(data.type==="background"?{backgroundChoices:s.backgroundChoices}:{reservedBackgroundChoices:s.backgroundChoices}),
 ...(data.type==="class"?{reservedProficiencies:fixedBackgroundConflicts(fixedRace),skip:(flow,context)=>skipCreatorSpellFlow(flow,s.class.key,context)}:{}),
 ...(["race","species"].includes(data.type)?{ancestrySizes:s.raceSizes}:{}),
 deferExpertise:record=>deferredExpertise.push(record)
 });
 if(data.type==="class"){const added=draft.items.filter(i=>!before.has(i.id));if(added.length)await draft.updateEmbeddedDocuments("Item",added.map(i=>({_id:i.id,"flags.the-system.progressionSource":"class:"+s.class.key,"flags.the-system.progressionRank":1})));
 }
 advance();
 }
 phase="Initializing skill line";workflowStatus(el,phase,s.class.name);
 await initialize(draft,s.class.key,origin);
 await applyInitialOrigin(draft,s.class.key,origin);advance();
 phase="Resolving expertise";await completeCreatorExpertise(M,draft,deferredExpertise);
 phase="Choosing starting magic";await completeCreatorMagic(draft,s.class.key,origin??"");
 phase="Checking required class choices";if(missingClassChoices(draft,s.class.key,1,origin??""))await completeClassChoices(draft,s.class.key,1,origin??"",{managerClass:M,staged:false});
 advance();phase="Finishing character";workflowStatus(el,phase,"Setting background feature and maximum HP.");
 if(s.background.id&&!draft.items.some(i=>i.type==="feat"&&i.getFlag(ID,"backgroundId")===s.background.id)){const [feature]=await draft.createEmbeddedDocuments("Item",[backgroundFeature(s.background)]);if(!feature)throw Error("Background feature could not be created.");}
 const professionAPI=game.modules.get(ID)?.api;if(!professionAPI?.initializeBackgroundTraining)throw Error("Background profession training is unavailable.");await professionAPI.initializeBackgroundTraining(draft,s.background.id,s.kit);
 phase="Issuing S.I.D.E. jumpsuit";await grantSideJumpsuit(draft);
 await draft.update({"system.attributes.hp.value":draft.system.attributes.hp.max});advance();
 phase="S.I.D.E. security audit";await runCreatorAudit(el,draft,s,origin,professionAPI);
 const decision=await confirmCharacter(draft,s,review);
 if(decision==="back")throw creatorBack(review.cursor);
 if(decision!=="create"){await draft.delete();draft=null;el.remove();return;}
 workflowStatus(el,"Finalizing registration","Saving initial features and preparing deployment.");await rememberInitialFeatures(draft);
 
 // The native ring and texture are already in the prototype. The GM-side update hook
 // handles scene placement for players who cannot create tokens themselves.
 try{await initializeInventory(draft);}catch(error){console.warn(ID,"Inventory initialization deferred until first bag opening",error);}
 await draft.update({"system.currency.gp":s.background.id==="noble"?100:50,"flags.the-system.draft":false,"flags.the-system.nativeAdvancementComplete":true,"flags.the-system.creatorSpawn":{status:"pending",userId:game.user.id,sceneId:game.scenes.active?.id??null}});
 advance();const actor=draft;draft=null;
 el.remove();
 try{actor.sheet.render(true);}catch(e){console.error(ID,"Sheet opening failed",e);ui.notifications.warn("Character created, but the character sheet could not open automatically.");}
 ui.notifications.info("Character created.");return;
 }catch(err){
 if(err.code!=="TS_CREATOR_BACK"&&err.message!=="Character initialization canceled.")console.error(ID,"Character initialization failed during "+phase,err);
 let cleanupError=null;if(draft){try{await draft.delete();}catch(e){cleanupError=e.message;console.error(ID,"Draft cleanup failed",e);}}
 if(!el.isConnected)document.body.append(el);
 if(err.code==="TS_CREATOR_BACK"&&!cleanupError){
 if(err.target<0){busy=false;s.step="background";bind();return;}
 target=err.target;continue;
 }
 if(err.message==="Character initialization canceled."&&!cleanupError){busy=false;s.step="background";bind();return;}
 errorPage(new Error(phase+": "+(err.message??err)),cleanupError);return;
 }finally{endCreatorReview();}
 }
 }
 async function onClick(e){
 const b=e.target.closest("button");if(!b||b.disabled||busy||extraOverlay||b.closest(".ts-extra-overlay"))return;
 if(b.dataset.action==="change-extra"){openExtraGallery();return;}
 if(b.dataset.group!==undefined){const g=groups[Number(b.dataset.group)];if(g?.name==="Extraplanar"){openExtraGallery();return;}if(g)selectGroup(g);}
 if(b.dataset.variant!==undefined){const g=groups.find(g=>g.name===s.group);setRace(g?.variants[Number(b.dataset.variant)]??null);}
 if(b.dataset.raceSize!==undefined)selectSize(s,b);
 if(b.dataset.choice!==undefined&&(s.step==="class"||s.step==="background")){const choice=catalog[s.step][Number(b.dataset.choice)];if(!choice||(s.step==="background"&&!eligibleBackground(choice,s)))return;if(s.step==="background"&&s.background?.id!==choice.id){s.kit=null;s.freshStartConsent=false;if(isFreshStart(choice.id))delete s.backgroundChoices.extra2;}s[s.step]=choice;if(s.step==="background"){backgroundDetail=true;el.querySelector(".ts-window>main")?.scrollTo(0,0);}}
 if(b.dataset.born==="yes"||b.dataset.born==="no")setBirthplace(s,b.dataset.born==="yes");
 if(b.hasAttribute("data-origin-reroll"))rerollOrigins(s);
 if(b.dataset.origin!==undefined&&s.group==="Extraplanar"&&s.bornOnOrenthis===false){const index=Number(b.dataset.origin);if(s.origins?.[index])s.originIndex=index;}
 if(b.dataset.stat!==undefined){const i=Number(b.dataset.stat),v=s.scores[i]+Number(b.dataset.delta);if(v>=8&&v<=15&&spent()-costs[s.scores[i]-8]+costs[v-8]<=27)s.scores[i]=v;}
 switch(b.dataset.action){
 case "close":controller.abort();clearAncestryTooltips(el);el.remove();return;
 case "change-background":backgroundDetail=false;el.querySelector(".ts-window>main")?.scrollTo(0,0);break;
 case "back":{if(s.step==="background"&&backgroundDetail){backgroundDetail=false;el.querySelector(".ts-window>main")?.scrollTo(0,0);break;}const list=stages();s.step=list[Math.max(0,list.indexOf(s.step)-1)];el.querySelector(".ts-window>main")?.scrollTo(0,0);break;}
 case "reset":s.scores=keys.map(()=>8);break;
 case "fate-attributes":randomAttributes();break;
 case "fate":fate();if(s.step==="background"){backgroundDetail=true;el.querySelector(".ts-window>main")?.scrollTo(0,0);}break;
 case "next":
 if(!valid())return;
 if(s.step==="background"){if(backgroundDetail){backgroundDetail=false;render();el.querySelector(".ts-window>main")?.scrollTo(0,0);return;}clearAncestryTooltips(el);await finish();return;}
 if(s.step==="class"){busy=true;try{await updateBackgroundKnown();}catch(err){console.error(ID,err);ui.notifications.error("Unable to load background proficiencies: "+err.message);return;}finally{busy=false;}}s.step=stages()[stages().indexOf(s.step)+1];el.querySelector(".ts-window>main")?.scrollTo(0,0);break;
 }
 render();
 }
 bind();
 }catch(e){el?.remove();if(e.message!=="Catalogue loading canceled."){console.error(ID,e);ui.notifications.error("The System: "+e.message);}}finally{loading=false;}
}
Hooks.once("init",()=>{game.settings.register(ID,"creatorSounds",{name:"Character creation button sounds",hint:"Play short tactile clicks in the character creator.",scope:"client",config:true,type:Boolean,default:true});game.settings.register(ID,"untagged",{name:"Include untagged imported content",hint:"Only enable for imported 2014 content.",scope:"world",config:true,type:Boolean,default:false});game.keybindings.register(ID,"creator",{name:"Open character creator",editable:[{key:"KeyN",modifiers:["Alt"]}],onDown:()=>{openCreator();return true;}});});
Hooks.once("ready",()=>Object.assign(game.modules.get(ID).api??={},{openCreator}));
Hooks.on("renderActorDirectory",(app,html)=>{const root=html instanceof HTMLElement?html:html?.[0];if(!root)return;if(game.user.can("ACTOR_CREATE")&&!root.querySelector(".ts-launch")){const b=document.createElement("button");b.className="ts-launch";b.type="button";b.textContent="◆ The System — Create Character";b.onclick=openCreator;const header=root.querySelector(".directory-header,header.directory-header,.directory-controls,.header-actions");if(header)header.after(b);else {const list=root.querySelector(".directory-list");if(list)list.before(b);else root.append(b);}}});

// Prevent an old bundled ring subject from overriding manually selected token art.
Hooks.on("preUpdateActor",(actor,changes)=>syncCreatorRingSubject(actor.prototypeToken,changes,"prototypeToken."));
Hooks.on("preUpdateToken",(token,changes)=>syncCreatorRingSubject(token,changes));

// Repair existing prototypes and placed tokens once the active GM loads the world.
// The repair is idempotent and only writes documents with the old creator settings.
Hooks.once("ready",async()=>{
 if(!game.user.isGM||game.users.activeGM?.id!==game.user.id)return;
 const actors=game.actors.contents.flatMap(actor=>{
  const changes=legacyCreatorRingRepair(actor.prototypeToken,"prototypeToken.");
  return changes?[{_id:actor.id,...changes}]:[];
 });
 if(actors.length)try{await Actor.updateDocuments(actors);}catch(error){console.warn("The System | Could not repair creator prototype rings",error);}
 for(const scene of game.scenes.contents){
  const updates=scene.tokens.contents.flatMap(token=>{
   const changes=legacyCreatorRingRepair(token);
   return changes?[{_id:token.id,...changes}]:[];
  });
  if(updates.length)try{await scene.updateEmbeddedDocuments("Token",updates);}catch(error){console.warn("The System | Could not repair creator token rings",scene.id,error);}
 }
});
