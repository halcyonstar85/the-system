import {preparationLimit} from "./spell-preparation.mjs";
import {selectedAdvancementSize} from "./creator-size.mjs";
import {preferredBackgroundChoices,traitIdentity} from "./background-choices.mjs";
import {isFreshStart,eligibleFreshStartFeat} from "./fresh-start.mjs";
import {FEAT_SPELL_CLASSES,SPELL_FEATS,featSpellKey,eligibleFeatSpell,spellAdvancement,featGrantLevel,linkedSpellIds,missingSpellFeatChoices} from "./feat-choices.mjs";
import {cleanFoundryReferences,formatRulesHTML} from "./rules-description.mjs";
import {isInvocation,invocationEligible,invocationChoice,advancementRank,spellChoiceWithinRank} from "./invocation-rules.mjs";
import {PHB_FEATS,coreFeatOptions,permitted,normalProgressionOption,norm,specialization,ascensionReady} from "./skill-catalogue.mjs";
import {WORLDFISH_SPELLS} from "./fishing-ascensions.mjs";
import {loadingPanel,showCreatorPending} from "./creator-loading.mjs";
import {attachCreatorIdentity} from "./creator-registry.mjs";
import {setRequirementButton,missingSelectionRequirements,missingAttributeRequirements} from "./creator-requirements.mjs";
// Custom advancement UI for D&D5e 6.0.6. All changes are staged on the native manager clone.
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const random=a=>a[Math.floor(Math.random()*a.length)];
const label=s=>game.i18n.localize(s||"Selection");
export function workflowWindow(){
 let el=document.getElementById("ts-creator");
 if(!el){el=document.createElement("section");el.id="ts-creator";document.body.append(el);}
 return el;
}
export function workflowPending(el){
 // Keep the current page mounted while asynchronous document operations run.
 el.querySelectorAll("button,input").forEach(b=>b.disabled=true);
 el.setAttribute("aria-busy","true");
 if(el.classList.contains("ts-creation-session"))showCreatorPending(el);
}
export function workflowPage(el,html){
 el.removeAttribute("aria-busy");
 // Preserve the outer window, replacing only its contents between steps.
 const template=document.createElement("template");template.innerHTML=html;
 const next=template.content.firstElementChild;
 const existing=el.querySelector(":scope > .ts-window");
 if(existing&&next?.classList.contains("ts-window")){existing.className=next.className;existing.replaceChildren(...next.childNodes);}
 else el.replaceChildren(template.content);
 if(el.classList.contains("ts-creation-session"))attachCreatorIdentity(el);
}
// Display the actual active stage instead of leaving an old disabled page visible.
export function workflowStatus(el,heading,detail=""){
 if(!el?.isConnected)return;
 if(el.classList.contains("ts-creation-session"))workflowPage(el,loadingPanel(el,heading,detail));
 else workflowPage(el,'<div class="ts-window"><header><small>THE SYSTEM</small><h1>INITIALIZING</h1></header><main><aside role="status" aria-live="polite"><h2>'+esc(heading)+'</h2><p>'+esc(detail)+'</p><p><i class="fas fa-spinner fa-spin"></i> Processing</p><p class="ts-workflow-slow" hidden>This operation is taking longer than expected. The current stage is shown above. Check the Foundry console for errors if it does not complete.</p></aside></main></div>');
 el.setAttribute("aria-busy","true");
 const slow=el.querySelector(".ts-workflow-slow");
 if(slow){
 const reload=document.createElement("button");reload.type="button";reload.textContent="Reload Foundry";reload.title="Abandon the current client session and reload; an unfinished draft actor may remain.";reload.onclick=()=>{if(window.confirm("Reload Foundry? Any unfinished character may remain as a draft in the Actors directory."))window.location.reload();};
 slow.after(reload);reload.hidden=true;setTimeout(()=>{if(slow.isConnected){slow.hidden=false;reload.hidden=false;}},15000);
 }
}
export async function workflowConfirm(heading,html,{confirmLabel="Confirm",compact=false,override=false}={}){
 const el=workflowWindow();
 return new Promise(resolve=>{
 const controller=new AbortController();
 workflowPage(el,'<div class="ts-window'+(compact?" ts-window-compact":"")+(override?" ts-side-override":"")+'"><header><small>'+(override?"// WARNING! REMOTE SYSTEM ACCESS DETECTED! //":"THE SYSTEM")+'</small><h1>'+esc(heading)+'</h1></header><main><aside>'+html+'</aside></main><footer><button data-confirm="no">Cancel</button><button data-confirm="yes">'+esc(confirmLabel)+'</button></footer></div>');
 el.addEventListener("click",e=>{const value=e.target.closest("button")?.dataset.confirm;if(!value)return;controller.abort();workflowPending(el);resolve(value==="yes");},{signal:controller.signal});
 });
}


 // Creator-only decision journal. Rebuild a fresh draft when going back;
 // never apply a second choice on top of an already-committed advancement.
 let creatorReview=null;
 export function beginCreatorReview(journal=[],target=0){creatorReview={journal,target,cursor:0};return creatorReview;}
 export function endCreatorReview(){creatorReview=null;}
 export function creatorBack(index=creatorReview?.cursor??0){
 const err=new Error("Return to previous character creation choice.");err.code="TS_CREATOR_BACK";err.target=index-1;return err;
 }
 function reviewStep(kind,title){
 if(!creatorReview)return null;
 const session=creatorReview,index=session.cursor++,old=session.journal[index];
 if(old&&(old.kind!==kind||old.title!==title)){session.journal.length=index;session.target=index;return {session,index,old:null,replay:false};}
 return {session,index,old,replay:index<session.target&&!!old};
 }
 function resolveRecordedOptions(record,options,count,optional){
 if(!record||!Array.isArray(record.answer))return null;
 const result=[];
 for(const answer of record.answer){
 const exact=options.findIndex((o,i)=>!o.disabled&&!result.includes(i)&&o.value===answer.value&&o.label===answer.label);
 const matches=options.flatMap((o,i)=>!o.disabled&&!result.includes(i)&&o.label===answer.label?[i]:[]);
 const index=exact>=0?exact:matches.length===1?matches[0]:-1;
 if(index<0)return null;result.push(index);
 }
 if(result.length>count||!optional&&result.length!==count)return null;
 return result;
 }
 function recordReview(step,answer){
 if(!step)return;
 const {session,index}=step;
 const previous=session.journal[index];
 // Changes invalidate all later decisions, including dependent choices.
 const same=previous&&previous.kind===answer.kind&&previous.title===answer.title&&JSON.stringify(previous.answer)===JSON.stringify(answer.answer);
 if(!same)session.journal.length=index;
 session.journal[index]=same?{...previous,...answer}:answer;
 }

// Description previews are non-interactive: show rule text rather than roll
// controls, internal Foundry commands, document UUIDs, or HTML markup.
const abilityNames={str:"Strength",dex:"Dexterity",con:"Constitution",int:"Intelligence",wis:"Wisdom",cha:"Charisma"};
function readableCommand(command,caption=""){
 if(caption.trim())return caption.trim();
 const input=command.trim(),match=input.match(/^\/([a-z]+)\s*(.*)$/i);
 if(!match)return input.replace(/^\/(?:r|roll)\s+/i,"").trim();
 const [,kind,body]=match,action=kind.toLowerCase();
 const args={};const positional=[];
 // Tokenize quoted values as well as unquoted parameters.
 for(const part of body.match(/(?:[^\s"']|"[^"]*"|'[^']*')+/g)??[]){
 const equal=part.indexOf("=");
 if(equal>0)args[part.slice(0,equal).toLowerCase()]=part.slice(equal+1).replace(/^["']|["']$/g,"");
 else positional.push(part);
 }
 const abilities=(args.ability??args.abilities??positional.join(" ")).toLowerCase().split(/[\s,|/]+/).map(k=>abilityNames[k]).filter(Boolean);
 const formula=(args.formula??positional.join(" ")).trim();
 const type=args.type??args.damageType??"";
 const dc=args.dc&&/^\d+$/.test(args.dc)?"DC "+args.dc+" ":"";
 if(action==="save"||action==="savingthrow")return dc+(abilities.length?abilities.join(" or ")+" ":"")+"saving throw";
 if(action==="check"||action==="skill")return dc+(abilities.length?abilities.join(" or ")+" ":positional.length?positional.join(" ").replace(/^[a-z]/,c=>c.toUpperCase())+" ":"")+"check";
 if(action==="damage")return [formula,type,"damage"].filter(Boolean).join(" ");
 if(action==="heal"||action==="healing")return [formula,"healing"].filter(Boolean).join(" ");
 if(action==="attack")return "attack roll";
 if(action==="concentration")return "Constitution saving throw to maintain concentration";
 if(["r","roll","gmroll","gmr","br","blindroll","sr","selfroll"].includes(action))return formula||"roll";
 if(action==="item"||action==="activity")return args.name??"associated "+action;
 return formula||action.replace(/([a-z])([A-Z])/g,"$1 $2");
}
export function readableRulesText(text){
 return cleanFoundryReferences(text)
 .replace(/\[\[([\s\S]*?)\]\](?:\{([^{}]*)\})?/g,(_,command,caption)=>readableCommand(command,caption??""))
 .replace(/@(?:UUID|Compendium|Item|Actor|JournalEntry|Reference|Embed)\[[^\]]*\](?:\{([^{}]*)\})?/gi,(_,caption)=>caption??"referenced entry")
 .replace(/@(?:save|check|damage|heal|attack)\[([^\]]*)\](?:\{([^{}]*)\})?/gi,(full,command,caption)=>readableCommand("/"+full.match(/^@([a-z]+)/i)[1]+" "+command,caption??""))
 .replace(/@(?:abilities|attributes|scale|details|prof|mod)(?:\.[\w-]+)*/g,ref=>{
 const parts=ref.slice(1).split("."),last=parts.at(-1);
 if(parts[0]==="abilities"&&abilityNames[parts[1]])return abilityNames[parts[1]]+(last==="mod"?" modifier":"");
 if(parts[0]==="prof")return "proficiency bonus";
 if(parts[0]==="mod")return "ability modifier";
 if(parts[0]==="scale")return last.replace(/[-_]/g," ")+" (class scaling)";
 return parts.slice(1).join(" ").replace(/[-_]/g," ")||parts[0];
 });
}

 export function itemDescription(doc){
 const raw=doc?.system?.description?.value??"";
 if(!raw)return "";
 const parsed=new DOMParser().parseFromString(String(raw),"text/html");
 parsed.querySelectorAll("section.secret,.secret,script,style").forEach(n=>n.remove());
 // Preserve list and paragraph separation without injecting compendium HTML.
 for(const node of parsed.querySelectorAll("p,li,div,h1,h2,h3,h4,br,tr"))node.append("\n");
 return readableRulesText(parsed.body.textContent).replace(/\n[ \t]+/g,"\n").replace(/\n{3,}/g,"\n\n").trim();
 }
 export function documentOption(doc,value=doc.uuid){
 return {...option(value,doc.name,doc.img),description:itemDescription(doc),descriptionHTML:formatRulesHTML(doc?.system?.description?.value,readableRulesText)};
 }

const selectableOptions=options=>options.filter(o=>!o.disabled);
export function choose(title,options,count=1,{optional=false,initialValues=[],selectionAllowed=()=>true,selectionHint="",selectionQuotas=null}={}){
 if(count===0)return Promise.resolve([]);
 if(!selectableOptions(options).length){if(optional)return Promise.resolve([]);throw Error("No unlearned eligible options for "+title);}
 if(!optional&&selectableOptions(options).length<count)throw Error("Insufficient unlearned eligible options for "+title);
 const step=reviewStep("choice",title),prior=resolveRecordedOptions(step?.old,options,count,optional);
 if(step?.replay&&prior!==null&&selectionAllowed(prior.map(i=>options[i])))return Promise.resolve(prior.map(i=>options[i].value));
 if(step?.replay){step.session.target=step.index;step.session.journal.length=step.index;}
 return new Promise((resolve,reject)=>{
 const el=workflowWindow();
 const defaults=options.flatMap((o,i)=>!o.disabled&&initialValues.includes(o.value)?[i]:[]).slice(0,count);
 const validPrior=prior&&selectionAllowed(prior.map(i=>options[i]))?prior:null;
 let selected=new Set(validPrior??defaults),preview=validPrior?.[0]??defaults[0]??options.findIndex(o=>!!o.description);
 const hasDescriptions=options.some(o=>!!o.description);
 const allowed=indices=>selectionAllowed(indices.map(i=>options[i]));
 const canAdd=i=>selected.has(i)||allowed(count===1?[i]:[...selected,i]);
 function detail(){
 const o=options[preview];
 if(!hasDescriptions)return "";
 return '<aside class="ts-choice-description" aria-live="polite"><h3>'+esc(o?.label??"Details")+'</h3><div class="ts-rule-copy">'+(o?.descriptionHTML||esc(o?.description||"No description available in the installed compendium."))+'</div></aside>';
 }
 function render(){
 const scroll=el.querySelector(".ts-choice-grid")?.scrollTop??0;
 workflowPage(el,'<div class="ts-window"><header class="ts-choice-header"><div><small>THE SYSTEM · ATTUNEMENT</small><h1>'+esc(title)+'</h1></div><div class="ts-choice-counter"><small>Selections</small><strong>'+selected.size+' / '+count+'</strong>'+(selectionHint?'<small>'+esc(selectionHint)+'</small>':"")+'</div></header><main class="'+(hasDescriptions?"ts-choice-workspace":"")+'"><div class="ts-grid ts-choice-grid">'+options.map((o,i)=>'<button data-choice="'+i+'" class="'+(selected.has(i)?"selected ":"")+(o.known?"ts-known ":"")+'" '+(o.disabled||!canAdd(i)?'disabled aria-disabled="true"':"")+'>'+(o.img?'<img src="'+esc(o.img)+'" alt="">':"")+'<span class="ts-choice-name">'+esc(o.label)+'</span>'+(o.group?'<small>'+esc(o.group)+'</small>':"")+(o.known?'<strong class="ts-known-label">KNOWN</strong>':"")+'</button>').join("")+'</div>'+detail()+'</main><footer><button data-act="cancel">Cancel</button>'+(step?'<button data-act="back">Back</button>':"")+'<button data-act="fate">Let the Fates Decide</button><button data-act="next" '+((optional||selected.size===count)&&allowed([...selected])?"":"disabled")+'>Continue</button></footer></div>');
 const choices=[...selected].map(i=>options[i]),isAllowed=allowed([...selected]);
 setRequirementButton(el.querySelector('[data-act="next"]'),!(optional||selected.size===count)||!isAllowed,missingSelectionRequirements(choices,count,{optional,allowed:isAllowed,hint:selectionHint,quotas:selectionQuotas}));
 const grid=el.querySelector(".ts-choice-grid");if(grid)grid.scrollTop=scroll;
 }
 const controller=new AbortController();
 el.addEventListener("click",e=>{
 const b=e.target.closest("button");if(!b||b.disabled)return;
 if(b.dataset.choice!==undefined){const i=Number(b.dataset.choice);if(!options[i]||options[i].disabled||!canAdd(i))return;preview=i;if(selected.has(i))selected.delete(i);else if(count===1){selected.clear();selected.add(i);}else if(selected.size<count)selected.add(i);render();return;}
 if(b.dataset.act==="back"&&step){controller.abort();workflowPending(el);reject(creatorBack(step.index));return;}
 if(b.dataset.act==="cancel"){controller.abort();workflowPending(el);reject(Error("Character initialization canceled."));return;}
 if(b.dataset.act==="fate"){selected.clear();const pool=options.flatMap((o,i)=>o.disabled?[]:[i]);while(selected.size<count&&pool.length){const eligible=pool.filter(canAdd);if(!eligible.length)break;const i=random(eligible);selected.add(i);pool.splice(pool.indexOf(i),1);}preview=[...selected][0]??preview;render();}
 if(b.dataset.act==="next"){if((!optional&&selected.size!==count)||!allowed([...selected]))return;recordReview(step,{kind:"choice",title,answer:[...selected].map(i=>({value:options[i].value,label:options[i].label}))});controller.abort();workflowPending(el);resolve([...selected].map(i=>options[i].value));}
 },{signal:controller.signal});render();
 });
}
function allocateAttributes(a,points){
 const c=a.configuration;
 const entries=Object.entries(CONFIG.DND5E.abilities).filter(([k])=>a.canImprove(k));
 const values=Object.fromEntries(entries.map(([k])=>[k,Number(a.actor.system.abilities[k].value)]));
 const limits=Object.fromEntries(entries.map(([k])=>{
 const v=a.actor.system.abilities[k];
 const assigned=(a.value.assignments?.[k]??0)-(c.fixed[k]??0);
 const max=Math.max(Number(v.max??20),c.max??-Infinity);
 return [k,c.locked.has(k)?0:Math.max(0,Math.min((c.cap??Infinity)-assigned,max-values[k]))];
 }));
 if(Object.values(limits).reduce((x,y)=>x+y,0)<points)throw Error("Insufficient eligible attribute increases.");
 const step=reviewStep("attributes","Attribute Improvement");
 const prior=step?.old?.answer;
 const validPrior=prior&&Object.entries(prior).every(([k,v])=>Object.hasOwn(limits,k)&&Number.isInteger(v)&&v>=0&&v<=limits[k])&&Object.values(prior).reduce((sum,v)=>sum+v,0)===points;
 if(step?.replay&&validPrior)return Promise.resolve({...prior});
 if(step?.replay){step.session.target=step.index;step.session.journal.length=step.index;}
 return new Promise((resolve,reject)=>{
 const el=workflowWindow(),controller=new AbortController();
 const allocations=Object.fromEntries(entries.map(([k])=>[k,validPrior?(prior[k]??0):0]));
 const spent=()=>Object.values(allocations).reduce((x,y)=>x+y,0);
 const render=()=>{
 const remaining=points-spent();
 workflowPage(el,'<div class="ts-window"><header class="ts-attribute-header"><div><small>THE SYSTEM</small><h1>Attribute Improvement</h1></div><div class="ts-attribute-budget '+(remaining?'unspent':'complete')+'"><small>POINTS AVAILABLE</small><strong>'+remaining+' <span>/ '+points+'</span></strong></div></header><main><div class="ts-attribute-allocation">'+entries.map(([k,v])=>'<div class="ts-stat"><span>'+esc(label(v.label))+'</span><span class="ts-score-before">'+values[k]+'</span><span class="ts-score-arrow">→</span><button data-attribute="'+k+'" data-delta="-1" '+(!allocations[k]?"disabled":"")+'>−</button><b>'+ (values[k]+allocations[k])+'</b><button data-attribute="'+k+'" data-delta="1" '+(!remaining||allocations[k]>=limits[k]?"disabled":"")+'>+</button><span class="ts-score-delta">'+(allocations[k]?"+"+allocations[k]:"—")+'</span></div>').join("")+'</div></main><footer><button data-alloc="cancel">Cancel</button>'+(step?'<button data-alloc="back">Back</button>':"")+'<button data-alloc="reset">Reset</button><button data-alloc="fate">Let the Fates Decide</button><button data-alloc="next" '+(remaining?"disabled":"")+'>Continue</button></footer></div>');
 setRequirementButton(el.querySelector('[data-alloc="next"]'),!!remaining,missingAttributeRequirements(remaining));
 };
 el.addEventListener("click",e=>{
 const b=e.target.closest("button");if(!b||b.disabled)return;
 if(b.dataset.attribute){const k=b.dataset.attribute,d=Number(b.dataset.delta);if(d===-1&&allocations[k]>0||d===1&&spent()<points&&allocations[k]<limits[k])allocations[k]+=d;render();return;}
 const action=b.dataset.alloc;
 if(action==="back"&&step){controller.abort();workflowPending(el);reject(creatorBack(step.index));return;}
 if(action==="cancel"){controller.abort();workflowPending(el);reject(Error("Character initialization canceled."));return;}
 if(action==="reset"||action==="fate"){
 for(const k of Object.keys(allocations))allocations[k]=0;
 if(action==="fate")while(spent()<points){const eligible=Object.keys(allocations).filter(k=>allocations[k]<limits[k]);if(!eligible.length)break;allocations[random(eligible)]++;}
 render();return;
 }
 if(action==="next"&&spent()===points){const answer=Object.fromEntries(Object.entries(allocations).filter(([,v])=>v>0));recordReview(step,{kind:"attributes",title:"Attribute Improvement",answer});controller.abort();workflowPending(el);resolve(answer);}
 },{signal:controller.signal});render();
 });
}
const option=(value,name,img)=>({value,label:name,img});
const knownOnlyTitle=s=>/signature spells|spell mastery|magical secrets|mystic arcanum/i.test(s);
const spellNameKey=d=>norm(specialization(d.name));
export function knownCantrip(actor,doc){
 return doc?.type==="spell"&&Number(doc.system.level)===0&&actor.items.some(i=>i.type==="spell"&&Number(i.system.level)===0&&spellNameKey(i)===spellNameKey(doc));
}
function spellOption(actor,d,uuid=d.uuid,{allowKnown=false}={}){
 const known=!allowKnown&&knownCantrip(actor,d);
 return {...documentOption(d,uuid),known,disabled:known};
}
// Language group headings and the monster-only "all languages" trait are never PC picks.
export function legalTraitOption(o,actor){
 const key=String(o.value??"");if(!key.startsWith("languages:"))return true;
 const leaf=key.split(":").at(-1).toLowerCase();
 const display=String(label(o.label)).trim();
 // Imported language catalogs may register Warcraft choices under a source-tagged name or group.
 if([key,display,o.label,o.group,typeof o.group==="string"?label(o.group):""].some(v=>/\b(?:wow|warcraft|azeroth)\b|world[\s._-]*of[\s._-]*warcraft/i.test(String(v??""))))return false;
 if(["all","alllanguages","any","*","standard","exotic","rare","secret"].includes(leaf)||/^all\s+languages$/i.test(display))return false;
 const known=Array.from(actor.system.traits?.languages?.value??[]).map(v=>String(v).split(":").at(-1).toLowerCase());
 return !known.includes(leaf);
}

// Use installed 2014 mechanical feature documents, not text-only placeholders.
// Seeking/Transmuted Spell are separate Tower Saga Skill Books.
const METAMAGIC_NAMES=["Careful Spell","Distant Spell","Empowered Spell","Extended Spell","Heightened Spell","Quickened Spell","Subtle Spell","Twinned Spell"];
const STYLE_NAMES=["Archery","Defense","Dueling","Great Weapon Fighting","Protection","Two-Weapon Fighting"];
const MANEUVER_NAMES=["Commander's Strike","Disarming Attack","Distracting Strike","Evasive Footwork","Feinting Attack","Goading Attack","Lunging Attack","Maneuvering Attack","Menacing Attack","Parry","Precision Attack","Pushing Attack","Rally","Riposte","Sweeping Attack","Trip Attack"];
const PACT_NAMES=["Pact of the Blade","Pact of the Chain","Pact of the Tome"];
const CHOICE_GROUPS={
 metamagic:{label:"Metamagic",names:METAMAGIC_NAMES,prefix:/^metamagic\s*[:–—-]\s*/i},
 style:{label:"Fighting Style",names:STYLE_NAMES,prefix:/^fighting style\s*[:–—-]\s*/i},
 maneuver:{label:"Combat Maneuvers",names:MANEUVER_NAMES,prefix:/^(?:combat |battle master )?maneuvers?\s*[:–—-]\s*/i},
 pact:{label:"Pact Boon",names:PACT_NAMES,prefix:/^pact boon\s*[:–—-]\s*/i}
};
function featureChoiceKey(doc,group){
 const spec=CHOICE_GROUPS[group];if(!spec||doc?.type!=="feat")return null;
 const raw=specialization(doc.name);
 const clean=raw.replace(spec.prefix,"").replace(/\s*\((?:metamagic|fighting style|maneuver|pact boon)\)$/i,"").trim();
 if(group==="style"){
  const marked=doc.getFlag?.("the-system","choiceGroup")==="style"&&doc.getFlag?.("the-system","choiceKey");
  if(typeof marked==="string"&&marked)return marked;
  const names=[...spec.names,"Blind Fighting","Interception","Superior Technique","Thrown Weapon Fighting","Unarmed Fighting","Blessed Warrior","Druidic Warrior","Close Quarters Shooter","Mariner","Tunnel Fighter"];
  const candidates=[raw,clean,doc.system?.identifier].filter(Boolean).map(v=>norm(String(v).replace(/\s*\((?:fighter|paladin|ranger|fighting style|tcoe|phb|ua)\)\s*$/i,"")));
  return names.find(name=>candidates.some(key=>[norm(name),"fightingstyle"+norm(name),norm(name)+"fightingstyle"].includes(key)))??null;
 }
 const key=norm(clean);
 return spec.names.find(name=>norm(name)===key)??null;
}
export function classChoiceRequirements(k,rank,subclass=""){
 const out=[];
 const add=(group,milestones,source,allowed)=>{
 const count=milestones.filter(n=>n<=rank).length;if(count)out.push({group,count,source,milestones,allowed:allowed??CHOICE_GROUPS[group].names});
 };
 if(k==="sorcerer")add("metamagic",[3,3,10,17],"class:"+k);
 if(k==="fighter"){
 add("style",norm(specialization(subclass))==="champion"?[1,10]:[1],"class:"+k);
 if(norm(specialization(subclass))==="battlemaster")add("maneuver",[3,3,3,7,7,10,10,15,15],"ascension:"+k);
 }
 if(k==="paladin")add("style",[2],"class:"+k,["Defense","Dueling","Great Weapon Fighting","Protection"]);
 if(k==="ranger")add("style",[2],"class:"+k,["Archery","Defense","Dueling","Two-Weapon Fighting"]);
 if(k==="warlock")add("pact",[3],"class:"+k);
 return out;
}
function grantReferenceIds(root){
 const ids=new Set();
 for(const adv of Object.values(root?.toObject().system?.advancement??{}))for(const [key,group] of Object.entries(adv.value?.added??{})){if(typeof group==="string")ids.add(key);else if(group&&typeof group==="object")for(const id of Object.keys(group))ids.add(id);}
 return ids;
}
function classGrantIds(actor,k){
 const ids=new Set(),items=new Map(actor.items.map(i=>[i.id,i]));
 const visit=i=>{for(const id of grantReferenceIds(i)){if(ids.has(id))continue;ids.add(id);if(items.has(id))visit(items.get(id));}};
 for(const i of actor.items)if(i.type==="class"&&norm(i.system.identifier??i.name)===k||i.type==="subclass"&&norm(i.system.classIdentifier)===k)visit(i);
 return ids;
}
function knownClassChoices(actor,k,rule){
 const refs=classGrantIds(actor,k);
 const owned=new Map();
 for(const i of actor.items){
 const choice=featureChoiceKey(i,rule.group);if(!choice)continue;
 const source=i.getFlag("the-system","progressionSource");
 if(source==="class:"+k||source==="ascension:"+k||refs.has(i.id))owned.set(choice,i);
 }
 return owned;
}
export function missingClassChoices(actor,k,rank,subclass=""){
 return classChoiceRequirements(k,rank,subclass).some(rule=>knownClassChoices(actor,k,rule).size<rule.count);
}
const featureChoiceCache=new Map();
async function featureChoicePool(group){
 if(featureChoiceCache.has(group))return featureChoiceCache.get(group);
 const pending=(async()=>{
 const packs=[...game.packs].filter(p=>p.documentName==="Item"&&!p.collection.startsWith("world.ts-")&&!p.collection.startsWith("the-system."));
 const results=await Promise.allSettled(packs.map(async p=>({p,index:await p.getIndex({fields:["type","system.source"]})})));
 const candidates=new Map();
 for(const result of results){
 if(result.status!=="fulfilled")continue;const {p,index}=result.value;
 for(const row of index){
 const key=featureChoiceKey(row,group);if(!key)continue;
 const rules=String(row.system?.source?.rules??"");
 if(rules==="2024"||/\b2024\b/.test(row.name))continue;
 if(!rules&&!p.collection.startsWith("dnd5e.")&&!game.settings.get("the-system","untagged"))continue;
 const score=(rules==="2014"?10:0)+(p.collection.startsWith("dnd5e.")?0:2);
 if(!candidates.has(key)||candidates.get(key).score<score)candidates.set(key,{p,id:row._id,score});
 }
 }
 const docs=await Promise.all([...candidates.values()].map(async ({p,id})=>{try{return await p.getDocument(id);}catch{return null;}}));
 return docs.filter(d=>d&&permitted(d)&&normalProgressionOption(d));
 })().catch(err=>{featureChoiceCache.delete(group);throw err;});
 featureChoiceCache.set(group,pending);return pending;
}
export async function completeClassChoices(actor,k,rank,subclass="",{managerClass,staged=true}={}){
 if(!staged){
 const work=actor.clone({}, {keepId:true});
 await completeClassChoices(work,k,rank,subclass,{managerClass,staged:true});
 const d=work.toObject(),items=d.items;delete d.items;
 const create=[],item=[];for(const i of items)(actor.items.has(i._id)?item:create).push(i);
 const keep=new Set(items.map(i=>i._id));
 await actor.performBulkUpdate({actor:d,create,item,delete:actor.items.filter(i=>!keep.has(i.id)).map(i=>i.id)},{isAdvancement:true,updateOptions:{diff:false,recursive:false}});return;
 }
 for(const rule of classChoiceRequirements(k,rank,subclass)){
 let learned=knownClassChoices(actor,k,rule);
 if(learned.size>rule.count)throw Error(CHOICE_GROUPS[rule.group].label+": too many class-granted choices for rank "+rank+". Check imported advancements.");
 const missing=rule.count-learned.size;if(!missing)continue;
 workflowStatus(workflowWindow(),"Loading "+CHOICE_GROUPS[rule.group].label,"Checking required class choices.");
 const docs=(await featureChoicePool(rule.group)).filter(d=>rule.allowed.includes(featureChoiceKey(d,rule.group)));
 const existing=new Set(actor.items.map(i=>featureChoiceKey(i,rule.group)).filter(Boolean));
 const options=docs.map(d=>{
 const key=featureChoiceKey(d,rule.group),known=existing.has(key);
 let eligible=true;
 try{if(d.system.assertPrerequisites)eligible=d.system.assertPrerequisites(actor,{level:rank})===true;}catch{eligible=false;}
 return {...documentOption(d),label:key,known,disabled:known||!eligible};
 }).sort((x,y)=>x.label.localeCompare(y.label));
 if(selectableOptions(options).length<missing)throw Error(CHOICE_GROUPS[rule.group].label+": "+missing+" additional choice(s) required, but not enough eligible 2014 feature documents are installed. Import the corresponding class features and retry. No AP has been spent.");
 const selected=await choose("Choose "+CHOICE_GROUPS[rule.group].label,options,missing);
 const data=selected.map((uuid,index)=>{
 const d=docs.find(d=>d.uuid===uuid);if(!d)throw Error("Selected feature unavailable.");
 const payload=d.toObject();delete payload._id;delete payload.folder;delete payload.ownership;
 payload._id=foundry.utils.randomID();payload.flags??={};
 // Record the original entitlement rank, including when repairing an older actor.
 const earned=rule.milestones[learned.size+index];
 payload.flags["the-system"]={...(payload.flags["the-system"]??{}),progressionSource:rule.source,progressionRank:earned,choiceGroup:rule.group};
 return {payload,doc:d,earned};
 });
 for(const {payload,doc,earned} of data){
 if(!doc.hasAdvancement){actor.updateSource({items:[payload]});actor.reset();continue;}
 const M=managerClass??game.dnd5e?.applications?.advancement?.AdvancementManager??globalThis.dnd5e?.applications?.advancement?.AdvancementManager;
 if(!M?.forNewItem)throw Error("Native advancement manager unavailable for "+doc.name);
 const before=new Set(actor.items.map(i=>i.id)),manager=M.forNewItem(actor,payload);
 await runSystemAdvancement(M,manager,{}, {stageOnly:true,classContext:{key:k,rank,subclass:rule.source.startsWith("ascension:")},prepare:clone=>{
 for(const item of clone.items)if(!before.has(item.id))item.updateSource({"flags.the-system.progressionSource":rule.source,"flags.the-system.progressionRank":earned});
 }});
 actor.updateSource(manager.clone.toObject());actor.reset();
 }
 learned=knownClassChoices(actor,k,rule);
 if(learned.size!==rule.count)throw Error("Incomplete "+CHOICE_GROUPS[rule.group].label+" selection. No AP has been spent.");
 }
}
// Imported ItemChoice advancements sometimes have no explicit pool; use the
// configured feat restriction as the source of choices, still applying native
// type and prerequisite checks. Never offer an unrestricted arbitrary feat.
async function restrictedFeaturePool(restriction){
 if(!restriction?.type||!restriction.subtype)return [];
 const packs=[...game.packs].filter(p=>p.documentName==="Item"&&!p.collection.startsWith("world.ts-")&&!p.collection.startsWith("the-system."));
 const results=await Promise.allSettled(packs.map(async p=>({p,index:await p.getIndex({fields:["type","system.source","system.type"]})})));
 const docs=[];
 for(const result of results){
 if(result.status!=="fulfilled")continue;
 const {p,index}=result.value;
 const matches=index.filter(i=>i.type==="feat"&&i.system?.type?.value===restriction.type&&i.system?.type?.subtype===restriction.subtype&&String(i.system?.source?.rules??"")!=="2024");
 for(const row of matches){try{const d=await p.getDocument(row._id);if(d&&permitted(d)&&normalProgressionOption(d))docs.push(d);}catch{}}
 }
 return docs;
}

async function applyFlow(flow,options={}){
 const a=flow.advancement,l=flow.level,c=a.configuration;
 const type=a.toObject().type;
 const title=label(a.name)||type;
 if(type==="Trait"){
 // Apply native fixed grants first, then ask for the remaining legal choices.
 await a.apply(l,{}, {initial:true});a.actor.reset();
 if(flow.item.type==="background"&&options.backgroundChoices){
  for(const preferred of preferredBackgroundChoices(options.backgroundChoices,Array.from(c.choices??[]).flatMap(x=>Array.from(x.pool??[])))){
   const available=await a.availableChoices();
   const opts=available?.choices.asOptions().filter(o=>!o.disabled&&o.value&&legalTraitOption(o,a.actor))??[];
   const selected=opts.find(o=>o.value===preferred)??opts.find(o=>traitIdentity(o.value)===traitIdentity(preferred));
   if(selected){await a.apply(l,{key:selected.value});a.actor.reset();}
  }
 }
 for(let i=0;i<100;i++){
 const available=await a.availableChoices();
 if(!available)break;
 let opts=available.choices.asOptions().filter(o=>!o.disabled&&o.value&&legalTraitOption(o,a.actor));
 if(!opts.length)break;
 const {available:slots}=await a.unfulfilledChoices();
 const keys=new Set(opts.map(o=>o.value));
 // Compare the same legal option sets, not raw pools containing headings,
 // known languages or excluded imported entries. Each slot is one choice.
 const same=slots.every(slot=>{
  const set=new Set(slot.choices.asOptions().filter(o=>!o.disabled&&o.value&&legalTraitOption(o,a.actor)).map(o=>o.value));
  return set.size===keys.size&&[...set].every(k=>keys.has(k));
 });
 const replacement=c.allowReplacements&&slots.every(slot=>slot.choices.asSet().size===0);
 const count=Math.min(opts.length,(same||replacement)?slots.length:1);
 if(!count)break;
 // Choices already made on the background screen take priority. Do not
 // offer them for ordinary ancestry/class proficiency picks if alternatives exist.
 if(flow.item.type!=="background"&&c.mode!=="expertise"&&(options.reservedBackgroundChoices||options.reservedProficiencies)){
  const reserved=new Set([...Object.values(options.reservedBackgroundChoices??{}),...(options.reservedProficiencies??[])].filter(Boolean).map(traitIdentity));
  const remaining=opts.filter(o=>!reserved.has(traitIdentity(o.value)));
  if(flow.item.type==="class"&&remaining.length<count)throw Error("Not enough distinct class proficiencies remain. Return to background selection and choose different proficiencies.");
  if(flow.item.type==="class"||remaining.length>=count)opts=remaining;
 }
 const kind=opts[0].value.split(":")[0];
 const heading=({skills:"Skill Proficiencies",languages:"Languages",tool:"Tool Proficiencies",tools:"Tool Proficiencies",weapon:"Weapon Proficiencies",armor:"Armor Proficiencies",saves:"Saving Throws"})[kind]??"Proficiencies";
 const mixed=new Set(opts.map(o=>o.value.split(":")[0])).size>1;
 const name=c.mode==="expertise"?"Expertise":mixed?"Tools and Languages":heading;
 const choices=opts.map(o=>({...o,group:mixed?(o.value.startsWith("languages:")?"Language":"Tool proficiency"):kind==="languages"?undefined:o.group})).sort((a,b)=>String(a.group??"").localeCompare(String(b.group??""))||String(label(a.label)).localeCompare(String(label(b.label))));
 const hint=mixed?"Choose "+count+" total from either category, not "+count+" from each.":kind==="languages"?"Choose "+count+" language"+(count===1?"":"s")+" your character can speak.":kind==="tool"||kind==="tools"?"Choose "+count+" tool proficienc"+(count===1?"y":"ies")+" (training, not equipment).":"";
 const selected=await choose(flow.item.name+" — "+name,choices,count,{selectionHint:hint});
 for(const key of selected){
 const current=await a.availableChoices();
 if(!current?.choices.asSet().has(key))throw Error("Invalid proficiency selection: "+key);
 await a.apply(l,{key});a.actor.reset();
 }
 if(i===99)throw Error("Too many trait selections.");
 }
 const remaining=await a.unfulfilledChoices();
 if(remaining.available.some(x=>x.choices.asSet().size>0))throw Error("Unresolved trait choices: "+title);
 return;
 }
 if(type==="AbilityScoreImprovement"){
 await a.apply(l,{}, {initial:true});a.actor.reset();
 const points=Number(c.points??0);
 if(points>0){
 if(a.allowFeat&&flow.item.type==="class"){
 const [mode]=await choose("Ability Score Improvement",[option("asi","Increase ability scores"),option("feat","Choose a PHB feat")]);
 if(mode==="feat"){
 const choices=(await coreFeatOptions()).filter(d=>PHB_FEATS.some(n=>norm(n)===norm(specialization(d.name)))&&!a.actor.items.some(i=>norm(i.name)===norm(d.name))&&(!d.system.assertPrerequisites||d.system.assertPrerequisites(a.actor,{level:l})===true)).map(d=>documentOption(d));
 const [uuid]=await choose("Select Feat",choices);await a.apply(l,{type:"feat",uuid});a.actor.reset();return;
 }
 }
 const assignments=await allocateAttributes(a,points);
 await a.apply(l,{type:"asi",assignments});a.actor.reset();
 }
 return;
 }
 if(type==="Size"){
 const sizes=Array.from(c.sizes);const preselected=selectedAdvancementSize(flow.item.type,a.id,sizes,options.ancestrySizes);
 const [size]=preselected?[preselected]:sizes.length>1?await choose("Size",sizes.map(k=>option(k,label(CONFIG.DND5E.actorSizes[k]?.label??k)))):[sizes[0]??"med"];
 await a.apply(l,{size});return;
 }
 if(type==="HitPoints"){
 const data=await a.automaticApplicationValue(l);
 if(data!==false&&!(options.apHealth&&data?.[l]==="avg")){await a.apply(l,data);return;}
 const v=options.healthMode?.value??(await choose("Health Increase",[option("avg","Fixed increase"),option("roll","Roll hit die")]))[0];
 if(options.healthMode)options.healthMode.value=v;
 const record=options.apHealth?null:creatorReview?.journal[creatorReview.cursor-1];
 const hp=v==="avg"?"avg":record?.roll?.die===a.hitDieValue?record.roll.value:(await new Roll("1d"+a.hitDieValue).evaluate()).total;
 if(v==="roll"&&record)record.roll={die:a.hitDieValue,value:hp};
 await a.apply(l,{[l]:hp});
 if(v==="roll")options.apHealth?.push("Rank "+l+" · d"+a.hitDieValue+" rolled "+hp);return;
 }
 if(type==="ItemGrant"){
 const abilities=Array.from(c.spell?.ability??[]);
 const [ability]=abilities.length>1?await choose("Spellcasting Attribute",abilities.map(k=>option(k,label(CONFIG.DND5E.abilities[k]?.label??k)))):[abilities[0]];
 const fixed=[],optional=[];
 for(const e of c.items){const d=await fromUuid(e.uuid);if(!d)throw Error("Missing granted item: "+e.uuid);if(!normalProgressionOption(d))continue;if(c.optional||e.optional)optional.push(documentOption(d,e.uuid));else fixed.push(e.uuid);}
 const selected=[...fixed,...(optional.length?await choose(title,optional,optional.length,{optional:true}):[])];
 await a.apply(l,{selected,ability});
 if(creatorReview){const saved=a.value.added??{};const pairs=Object.entries(saved).flatMap(([id,value])=>typeof value==="string"?[[id,value]]:value&&typeof value==="object"?Object.entries(value):[]);const granted=new Set(pairs.filter(([id])=>a.actor.items.get(id)).map(([,uuid])=>uuid));if(selected.some(uuid=>!granted.has(uuid)))throw Error("Incomplete feature grant: "+title);}
 return;
 }
 if(type==="ItemChoice"){
 const required=Number(c.choices[l]?.count??0);if(!required)return;
 const completed=Object.keys(a.value.added?.[l]??{}).filter(id=>a.actor.items.get(id)).length;
 let count=required-completed;if(count<=0)return;
 const choiceTitle=String(title),classKey=norm(flow.item.system?.identifier??flow.item.name),context=options.flowContext??null,rank=advancementRank(context,l),invocations=invocationChoice(flow,choiceTitle);
 // Imported data must not expose Warlock invocation choices before the 2014 rank-2 milestone.
 if(invocations&&c.type==="feat"&&(context?.key==="warlock"||classKey==="warlock")&&rank<2)return;
 const racialFeat=["race","species"].includes(flow.item.type)&&c.type==="feat"&&(/feat/i.test(choiceTitle)||c.restriction?.type==="feat"||!c.restriction?.type);
 const freshFeat=flow.item.type==="background"&&isFreshStart(flow.item.system.identifier)&&c.type==="feat";
 const spell=c.type==="spell",restriction=String(c.restriction?.level??"");
 const actor=a.actor,existing=new Set(Object.values(a.value.added??{}).flatMap(v=>Object.values(v??{})));
 const opts=new Map();
 const knownSelection=/signature spells|spell mastery/i.test(choiceTitle);
 const eligible=d=>{
 if(!normalProgressionOption(d))return false;
 if(freshFeat&&!eligibleFreshStartFeat(d,actor.items))return false;
 if(c.type==="feat"&&(invocations||isInvocation(d))){const warlockRank=context?.key==="warlock"?rank:Number(actor.items.find(i=>i.type==="class"&&norm(i.system.identifier??i.name)==="warlock")?.system.levels??0);if(!permitted(d)||!invocationEligible(d,actor,warlockRank))return false;}
 if(spell&&context){const parent=flow.item.name,sub=actor.items.find(i=>i.type==="subclass"&&i.system.classIdentifier===context.key)?.name??"";if(!spellChoiceWithinRank({level:Number(d.system.level),rank,max:spellEntitlement(context.key,rank,sub).max,restriction,title:choiceTitle,parent,classKey:context.key}))return false;}
 if(spell&&!permitted(d))return false;
 if(spell&&/^\d+$/.test(restriction)&&Number(d.system.level)!==Number(restriction))return false;
 if(racialFeat&&!PHB_FEATS.some(n=>norm(n)===norm(specialization(d.name))))return false;
 try{
 if(a._validateItemType(d,{strict:false})!==true)return false;
 if(d.system.assertPrerequisites&&d.system.assertPrerequisites(actor,{level:context?rank:l||actor.system.details.level})!==true)return false;
 }catch(e){console.debug("the-system","Skipped ineligible advancement option",d.name,e.message);return false;}
 if(spell&&["available","availableNoCantrips"].includes(restriction)){
 const max=typeof flow._maxSpellSlotLevel==="function"?flow._maxSpellSlotLevel():Math.max(0,...Object.values(actor.system.spells??{}).filter(x=>x.max>0).map(x=>Number(x.level??0)));
 if(Number(d.system.level)>max||restriction==="availableNoCantrips"&&Number(d.system.level)<1)return false;
 }
 return true;
 };
 function add(d,uuid=d?.uuid){
 if(!uuid||!eligible(d))return;
 const entry=spell?spellOption(actor,d,uuid,{allowKnown:knownSelection}):documentOption(d,uuid);
 if(spell&&isCoreFeat(flow.item)&&actor.items.some(i=>i.type==="spell"&&Number(i.system.level)===Number(d.system.level)&&spellNameKey(i)===spellNameKey(d))){entry.known=true;entry.disabled=true;}
 if(existing.has(uuid)&&!entry.known)return;
 const key=norm(specialization(d.name));if(!opts.has(key))opts.set(key,entry);
 }
 const explicit=await Promise.all(Array.from(c.pool??[]).map(async e=>{const uuid=e.uuid??e;try{return {uuid,d:await fromUuid(uuid)};}catch{return null;}}));
 for(const e of explicit)if(e)add(e.d,e.uuid);
 // Imported class records can include a redundant fighting-style choice,
 // or use a feature name that the legacy fallback does not recognize.
 const styleSubclass=context?actor.items.find(i=>i.type==="subclass"&&norm(i.system.classIdentifier)===context.key)?.name??"":"";
 const styleRule=context&&c.type==="feat"&&!racialFeat?classChoiceRequirements(context.key,rank,styleSubclass).find(r=>r.group==="style"):null;
 const styleFlow=!!styleRule&&(/fighting\s*style/i.test(choiceTitle)||explicit.length>0&&explicit.every(e=>e?.d&&featureChoiceKey(e.d,"style")));
 if(styleFlow){
  const already=knownClassChoices(actor,context.key,styleRule);
  if(already.size>=styleRule.count)return;
  count=Math.min(count,styleRule.count-already.size);
  for(const e of explicit)if(e?.d&&already.has(featureChoiceKey(e.d,"style")))opts.delete(norm(specialization(e.d.name)));
 }
 if(racialFeat){for(const d of await coreFeatOptions())add(d);}
 if(c.type==="feat"&&!racialFeat&&!freshFeat&&selectableOptions([...opts.values()]).length<count){for(const d of await restrictedFeaturePool(c.restriction))add(d); }
 if(spell&&selectableOptions([...opts.values()]).length<count&&!(isCoreFeat(flow.item)&&String(a.id).startsWith("tsFeatSpell"))){
 const registry=globalThis.dnd5e?.registry??game.dnd5e?.registry;
 const listIds=Array.from(c.restriction?.list??[]);
 const lists=listIds.map(x=>{
 const parts=String(x).split(":");
 return parts.length>1?registry?.spellLists?.forType(parts[0],parts.slice(1).join(":")):registry?.spellLists?.forType("class",x);
 }).filter(Boolean);
 if(!lists.length&&flow.item.type==="class"&&classKey&&/cantrip|spell/i.test(choiceTitle)&&!knownOnlyTitle(choiceTitle)){
 const list=registry?.spellLists?.forType("class",classKey);if(list)lists.push(list);
 }
 const knownOnly=/signature spells|spell mastery/i.test(choiceTitle);
 let pool;
 if(knownOnly)pool=actor.items.filter(i=>i.type==="spell");
 else if(lists.length){
 const uuids=new Set(lists.flatMap(list=>Array.from(list.uuids)));
 const refs=[...uuids].filter(uuid=>{
 const d=fromUuidSync(uuid);if(!d?.system)return true;
 if(/^\d+$/.test(restriction)&&d.system.level!==undefined&&Number(d.system.level)!==Number(restriction))return false;
 if(String(d.system.source?.rules??"")==="2024")return false;
 return true;
 });
 pool=(await Promise.all(refs.map(async uuid=>{try{return await fromUuid(uuid);}catch{return null;}}))).filter(Boolean);
 }else if(c.restriction?.list?.size)throw Error("Spell list is not registered for "+choiceTitle+". Check the installed 2014 spell list compendiums.");
 else{
 const p=game.packs.get("dnd5e.spells");if(!p)throw Error("Missing 2014 spell compendium.");
 const idx=await p.getIndex({fields:["type","system.level","system.source"]});
 const candidates=idx.filter(d=>d.type==="spell"&&(!/^\d+$/.test(restriction)||Number(d.system.level)===Number(restriction)));
 pool=(await Promise.all(candidates.map(d=>p.getDocument(d._id)))).filter(Boolean);
 }
 for(const d of pool)add(d,d.flags?.dnd5e?.sourceId??d.uuid);
 }
 const selectable=selectableOptions([...opts.values()]).length;
 if(selectable<count)throw Error(choiceTitle+": "+selectable+" unlearned eligible "+(spell?"spells":"options")+" found; "+count+" required. Check the 2014 source content and advancement restrictions.");
 const selected=await choose(title,[...opts.values()].sort((a,b)=>a.label.localeCompare(b.label)),count);
 const abilities=Array.from(c.spell?.ability??[]);
 const [ability]=abilities.length>1?await choose("Spellcasting Attribute",abilities.map(k=>option(k,label(CONFIG.DND5E.abilities[k]?.label??k)))):[abilities[0]];
 await a.apply(l,{selected,ability});
 const added=Object.keys(a.value.added?.[l]??{}).filter(id=>a.actor.items.get(id));
 if(styleFlow){
  for(const id of added){
   const item=actor.items.get(id);
   if(!item||item.type!=="feat")continue;
   const name=featureChoiceKey(item,"style")??item.name;
   item.updateSource({"flags.the-system.choiceGroup":"style","flags.the-system.choiceKey":name,"flags.the-system.progressionSource":"class:"+context.key,"flags.the-system.progressionRank":rank});
  }
  actor.reset();
 }
 if(added.length<(styleFlow?completed+count:required))throw Error("Incomplete item selection: "+title);
 return;
 }
 if(type==="Subclass"||type==="ScaleValue")return;
 throw Error("Unsupported advancement: "+type+" ("+title+")");
}
export async function applySystemAdvancement(M,actor,data,options={}){
 return runSystemAdvancement(M,M.forNewItem(actor,data),data,options);
}
// A class-linked advancement is bounded by the class that granted it.
 // In particular, a high-level multiclass character must not receive future
 // subclass features just because their total character level is high.
function classAdvanceContext(item,clone){
 const root=item?.system?.advancementRootItem;
 const source=["class","subclass"].includes(item?.type)?item:
 (root?.type==="subclass"||item?.system?.advancementClassLinked&&root?.type==="class")?root:null;
 const flag=item?.getFlag?.("the-system","progressionSource");
 const tagged=String(flag??"").match(/^(class|ascension):([a-z]+)$/);
 if(!source&&!tagged)return null;
 const key=source?norm(source.type==="subclass"?source.system.classIdentifier:source.system.identifier??source.name):tagged[2];
 if(!key)return null;
 const cls=clone.items.find(i=>i.type==="class"&&norm(i.system.identifier??i.name)===key);
 return {key,rank:Number(cls?.system.levels??0),subclass:source?source.type==="subclass":tagged[1]==="ascension"};
}

const isCoreFeat=item=>item?.type==="feat"&&PHB_FEATS.some(n=>norm(n)===norm(specialization(item.name)));
const spellFeat=item=>isCoreFeat(item)?SPELL_FEATS[featSpellKey(item.name)]:null;
const isFeatSpellAdvancement=v=>["ItemChoice","ItemGrant"].includes(v?.type)&&(v.configuration?.type==="spell"||v.configuration?.spell!=null);
async function prepareSpellFeat(item,actor){
 const rows=spellFeat(item);if(!rows||!missingSpellFeatChoices(item,actor.items))return false;
 workflowStatus(workflowWindow(),"Preparing "+item.name,"Loading eligible 2014 spell lists.");
 const lists=await Promise.all(Object.entries(FEAT_SPELL_CLASSES).map(async ([key,ability])=>{
  try{
   const pools=await Promise.all(rows.map(async row=>(await startingPool(key,row.level)).filter(d=>eligibleFeatSpell(d,row))));
   const legal=pools.every((pool,i)=>pool.filter(d=>!actor.items.some(s=>s.type==="spell"&&spellNameKey(s)===spellNameKey(d)&&Number(s.system.level)===rows[i].level)).length>=rows[i].count);
   return legal?{key,ability,pools}:null;
  }catch(error){console.warn("the-system","Feat spell list unavailable",key,error);return null;}
 }));
 const available=lists.filter(Boolean);
 if(!available.length)throw Error(item.name+": no eligible 2014 spell lists are installed. Import the required spells and retry; no feat or AP will be committed.");
 const [key]=await choose(item.name+" — Choose Spell List",available.map(x=>({...option(x.key,x.key[0].toUpperCase()+x.key.slice(1)),description:"Spellcasting ability: "+abilityNames[x.ability]+". "+rows.map(r=>r.title).join("; ")+"."})));
 const chosen=available.find(x=>x.key===key);
 if(!chosen)throw Error("No feat spell list selected.");
 // Replace only unfulfilled spell-grant advancements on this feat. Preserve all other mechanics.
 const current=item.toObject().system.advancement??{},patch={};
 for(const [id,v] of Object.entries(current))if(isFeatSpellAdvancement(v))patch["system.advancement.-="+id]=null;
 for(const [i,row] of rows.entries()){
  const adv=spellAdvancement(row,chosen.pools[i],chosen.ability,i);
  patch["system.advancement."+adv._id]=adv;
 }
 patch["flags.the-system.featSpellList"]=key;
 item.updateSource(patch);actor.reset();
 return true;
}
export function hasMissingFeatChoices(actor){return actor.items.some(i=>missingSpellFeatChoices(i,actor.items));}

export async function runSystemAdvancement(M,manager,data={},options={}){
 const actor=manager.actor;
 const clone=manager.clone;
 const seen=new Set(),handledFeats=new Set();
 const processFeat=async(item,level)=>{
  if(handledFeats.has(item.id))return;handledFeats.add(item.id);
  const synthesized=await prepareSpellFeat(item,clone);const current=clone.items.get(item.id)??item;
  const limit=featGrantLevel(level,clone.system.details.level);
  for(let l=0;l<=limit;l++)for(const nested of M.flowsForLevel(current,l)){
   if(options.repairSpellFeats&&(!synthesized||!String(nested.advancement.id).startsWith("tsFeatSpell")))continue;
   await process(nested,limit,null);
  }
  if(spellFeat(current)&&linkedSpellIds(current,clone.items).size<spellFeat(current).reduce((sum,r)=>sum+r.count,0))throw Error(current.name+": required spell choices are incomplete.");
 };
 const process=async(flow,level,inherited=null)=>{
 const independent=isCoreFeat(flow.item),own=independent?null:classAdvanceContext(flow.item,clone);
 const context=independent?null:own??inherited;
 if(options.skip?.(flow,context))return;
 if(options.deferExpertise&&flow.advancement.toObject().type==="Trait"&&flow.advancement.configuration?.mode==="expertise"){options.deferExpertise({itemId:flow.item.id,advancementId:flow.advancement.id,level:flow.level});return;}
 if(independent&&handledFeats.has(flow.item.id)&&!Object.hasOwn((clone.items.get(flow.item.id)??flow.item).toObject().system.advancement??{},flow.advancement.id))return;
 if(context){
 // Subclass level zero traits are only valid once the subclass itself is
 // active. Never let a character-level flow bypass the class threshold.
 if(context.subclass&&!ascensionReady(context.key,context.rank))return;
 if(Number(flow.level)>context.rank)return;
 }
 const key=flow.item.id+":"+flow.advancement.id+":"+flow.level;
 if(seen.has(key))return;seen.add(key);
 const prior=new Set(clone.items.map(i=>i.id));
 const overlay=document.getElementById("ts-creator");if(overlay)workflowStatus(overlay,"Applying "+flow.item.name,label(flow.advancement.name)||flow.advancement.toObject().type);
 await applyFlow(flow,{...options,flowContext:context});clone.reset();
 if(independent)for(const item of clone.items)if(!prior.has(item.id)&&item.type==="spell")item.updateSource({"flags.the-system.featSpellSource":flow.item.id});
 for(const item of [...clone.items]){
 if(prior.has(item.id))continue;
 if(isCoreFeat(item)){await processFeat(item,level);continue;}
 if(!item.hasAdvancement)continue;
 const linked=classAdvanceContext(item,clone)??context;
 const limit=linked?Math.min(level,linked.rank):level;
 if(linked?.subclass&&!ascensionReady(linked.key,linked.rank))continue;
 for(let l=0;l<=limit;l++)for(const nested of M.flowsForLevel(item,l))await process(nested,limit,linked);
 }
 };
 // A directly added feat is already on the manager clone before its first flow.
 const originalIds=new Set(actor.items.map(i=>i.id));
 for(const item of [...clone.items])if(isCoreFeat(item)&&(!originalIds.has(item.id)||options.repairSpellFeats&&missingSpellFeatChoices(item,clone.items)))await processFeat(item,clone.system.details.level);
 for(const step of manager.steps){
 if(step.type!=="forward")throw Error("Unexpected advancement step: "+step.type);
 if(step.class){step.class.item.updateSource({"system.levels":step.class.level});clone.reset();}
 if(step.flow&&!(isCoreFeat(step.flow.item)&&handledFeats.has(step.flow.item.id)))await process(step.flow,Number(step.level??step.flow.level??clone.system.details.level??0),options.classContext??null);
 }
 // Some imported feature records have a source tag but no native advancement
 // root link. The native manager can omit their later class-rank choices.
 const changed=new Map();
 for(const step of manager.steps)if(step.class?.item){const i=step.class.item;changed.set(norm(i.system.identifier??i.name),Number(step.class.level));}
 for(const [k,n] of changed){
 if(n<1)continue;
 for(const item of [...clone.items]){
 if(!item.hasAdvancement||isCoreFeat(item)||["class","subclass","race","species","background"].includes(item.type))continue;
 const source=item.getFlag("the-system","progressionSource");
 const ctx=classAdvanceContext(item,clone)??(source==="class:"+k||source==="ascension:"+k?{key:k,rank:n,subclass:source==="ascension:"+k}:null);
 if(ctx?.key!==k)continue;
 for(const flow of M.flowsForLevel(item,n)){
 // Only unresolved choice flows; never reapply automatic grants or traits.
 if(flow.advancement.toObject().type==="ItemChoice")await process(flow,n,ctx);
 }
 }
 }
 if(options.prepare)await options.prepare(clone);
 if(options.confirm&&!await options.confirm(clone))return false;
 if(options.stageOnly)return true;
 const updates=clone.toObject(),items=updates.items;delete updates.items;
 if(data.type==="race"||data.type==="species"){
 const ancestry=items.find(i=>i.type===data.type&&i.name===data.name);
 if(!ancestry)throw Error("Ancestry was not embedded: "+data.name);
 updates.system.details.race=ancestry._id;
 }
 const create=[],item=[];
 for(const d of items)(actor.items.has(d._id)?item:create).push(d);
 const keep=new Set(items.map(i=>i._id)),remove=actor.items.filter(i=>!keep.has(i.id)).map(i=>i.id);
 if(Hooks.call("dnd5e.preAdvancementManagerComplete",manager,updates,create,item,remove)===false)throw Error("Advancement prevented.");
 const overlay=document.getElementById("ts-creator");if(overlay)workflowStatus(overlay,"Saving "+actor.name,"Applying completed advancement selections.");
 await actor.performBulkUpdate({actor:updates,create,item,delete:remove},{isAdvancement:true,updateOptions:{diff:false,recursive:false}});
 if(creatorReview){const missing=items.filter(d=>!actor.items.has(d._id));if(missing.length)throw Error("Advancement did not save: "+missing.map(d=>d.name).join(", "));}
 if(data.type==="race"||data.type==="species"){
 const ancestry=actor.items.find(i=>i.type===data.type&&i.name===data.name);
 if(!ancestry)throw Error("Ancestry was not saved: "+data.name);
 await actor.update({"system.details.race":ancestry.id});
 }
 Hooks.callAll("dnd5e.advancementManagerComplete",manager);
 return true;
}


// 2014 class-rank entitlements. Slot previews are separate from Foundry's
// actual derived slot capacities; the native system remains authoritative.
export const HIT_DICE={artificer:8,barbarian:12,bard:8,cleric:8,druid:8,fighter:10,monk:8,paladin:10,ranger:10,rogue:8,sorcerer:6,warlock:8,wizard:6};
const FULL_SLOTS=[[],[2],[3],[4,2],[4,3],[4,3,2],[4,3,3],[4,3,3,1],[4,3,3,2],[4,3,3,3,1],[4,3,3,3,2],[4,3,3,3,2,1],[4,3,3,3,2,1],[4,3,3,3,2,1,1],[4,3,3,3,2,1,1],[4,3,3,3,2,1,1,1],[4,3,3,3,2,1,1,1],[4,3,3,3,2,1,1,1,1],[4,3,3,3,3,1,1,1,1],[4,3,3,3,3,2,1,1,1],[4,3,3,3,3,2,2,1,1]];
const KNOWN={
 sorcerer:[0,2,3,4,5,6,7,8,9,10,11,12,12,13,13,14,14,15,15,15,15],
 bard:[0,4,5,6,7,8,9,10,11,12,14,15,15,16,18,19,19,20,22,22,22],
 warlock:[0,2,3,4,5,6,7,8,9,10,10,11,11,12,12,13,13,14,14,15,15],
 ranger:[0,0,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11],
 wizard:Array.from({length:21},(_,i)=>i?4+2*i:0)
};
const FULL=new Set(["bard","cleric","druid","sorcerer","wizard"]);
const PREP={cleric:"wis",druid:"wis",wizard:"int",paladin:"cha",artificer:"int"};
const thirdCaster=(k,sub)=>k==="fighter"&&norm(specialization(sub??""))==="eldritchknight"||k==="rogue"&&norm(specialization(sub??""))==="arcanetrickster";
function casterType(k,sub,n){
 if(!n)return null;
 if(FULL.has(k))return "full";
 if(k==="warlock")return "pact";
 if(k==="artificer")return "artificer";
 if(["paladin","ranger"].includes(k)&&n>=2)return "half";
 if(thirdCaster(k,sub)&&n>=3)return "third";
 return null;
}
export function classSlots(k,n,sub=""){
 const type=casterType(k,sub,n);
 if(type==="pact")return {slots:[],pact:n===1?1:n<11?2:n<17?3:4,pactLevel:Math.min(5,Math.ceil(n/2))};
 const level=type==="full"?n:type==="half"||type==="artificer"?Math.ceil(n/2):type==="third"?Math.ceil(n/3):0;
 return {slots:FULL_SLOTS[Math.min(20,level)]??[],pact:0,pactLevel:0};
}
function cantripCount(k,n,sub){
 if(!n)return 0;
 const start=({sorcerer:4,cleric:3,wizard:3,bard:2,druid:2,warlock:2,artificer:2})[k]??0;
 if(start)return start+(n>=(k==="artificer"?10:4)?1:0)+(n>=(k==="artificer"?14:10)?1:0);
 if(thirdCaster(k,sub)&&n>=3)return (k==="rogue"?3:2)+(n>=10?1:0);
 return 0;
}
function knownCount(k,n,sub){
 if(thirdCaster(k,sub))return [0,0,0,3,4,4,4,5,6,6,7,8,8,9,10,10,11,11,11,12,13][n]??0;
 return KNOWN[k]?.[n]??0;
}
export function spellEntitlement(k,n,sub=""){
 const s=classSlots(k,n,sub);
 const max=s.pactLevel||s.slots.length;
 return {cantrips:cantripCount(k,n,sub),known:knownCount(k,n,sub),max,prepared:PREP[k]??null,...s};
}
function deltaLabel(name,old,next){return old===next?null:name+": "+(old===0?"":old+" → ")+next;}
export function rankSpellMilestones(k,n,sub=""){
 const prev=spellEntitlement(k,n-1,sub),next=spellEntitlement(k,n,sub),out=[];
 for(let i=0;i<9;i++){
 const delta=(next.slots[i]??0)-(prev.slots[i]??0);
 if(delta>0)out.push("+"+delta+" level "+(i+1)+" spell slot"+(delta===1?"":"s")+" (single-class progression)");
 }
 if(next.pact>prev.pact)out.push("+"+(next.pact-prev.pact)+" Pact Magic slot"+(next.pact-prev.pact===1?"":"s"));
 if(next.pactLevel>prev.pactLevel)out.push("Pact Magic spell level "+next.pactLevel);
 if(next.cantrips>prev.cantrips)out.push("Choose "+(next.cantrips-prev.cantrips)+" cantrip"+(next.cantrips-prev.cantrips===1?"":"s"));
 if(next.known>prev.known){
 const delta=next.known-prev.known;
 out.push(k==="bard"&&[10,14,18].includes(n)?"Choose 2 Magical Secrets (any class)": "Choose "+delta+(k==="wizard"?" spellbook spell":" spell")+(delta===1?"":"s")+" (up to level "+next.max+")");
 }
 if(next.prepared&&next.max>prev.max&&k!=="wizard")out.push("Access level "+next.max+" "+k+" spells");
 if(next.prepared&&next.max&&(k==="paladin"||k==="artificer"?Math.floor(n/2)>Math.floor((n-1)/2)||!prev.max:n!==0))out.push("Review prepared spells");
 if(k==="warlock"&&[11,13,15,17].includes(n))out.push("Choose level "+(6+(n-11)/2)+" Mystic Arcanum");
 return out;
}
export function rankResourceMilestones(k,n,sub=""){
 const out=[],add=(label,old,next)=>{if(old!==next&&next!==0)out.push(deltaLabel(label,old,next));};
 if(k==="sorcerer"&&n>=2)add("Sorcery Points",n===2?0:n-1,n);
 if(k==="monk"){
 if(n>=2)add("Ki points",n===2?0:n-1,n);
 const die=l=>l===0?0:l<5?"d4":l<11?"d6":l<17?"d8":"d10";add("Martial Arts die",die(n-1),die(n));
 }
 if(k==="rogue")add("Sneak Attack dice",n===1?0:Math.ceil((n-1)/2)+"d6",Math.ceil(n/2)+"d6");
 if(k==="barbarian"){
 const rage=l=>l===0?0:l<3?2:l<6?3:l<12?4:l<17?5:l<20?6:"Unlimited";
 const damage=l=>l===0?0:l<9?2:l<16?3:4;add("Rage uses",rage(n-1),rage(n));add("Rage damage",damage(n-1),damage(n));
 }
 if(k==="fighter"){
 const surge=l=>l<2?0:l<17?1:2;add("Action Surge uses",surge(n-1),surge(n));
 const indom=l=>l<9?0:l<13?1:l<17?2:3;add("Indomitable uses",indom(n-1),indom(n));
 if(norm(specialization(sub??""))==="battlemaster"){
 const dice=l=>l<3?0:l<7?4:l<15?5:6,die=l=>l<3?0:l<10?"d8":l<18?"d10":"d12";
 add("Superiority dice",dice(n-1),dice(n));add("Superiority die size",die(n-1),die(n));
 }
 }
 if(k==="paladin")add("Lay on Hands pool",(n-1)*5,n*5);
 if(k==="bard"){const die=l=>l===0?0:l<5?"d6":l<10?"d8":l<15?"d10":"d12";add("Bardic Inspiration die",die(n-1),die(n));}
 if(k==="cleric"){const uses=l=>l<2?0:l<6?1:l<18?2:3;add("Channel Divinity uses",uses(n-1),uses(n));}
 if(k==="druid"){const cr=l=>l<2?0:l<4?"1/4":l<8?"1/2":1;if(norm(specialization(sub??""))!=="moon")add("Wild Shape maximum CR",cr(n-1),cr(n));}
 if(k==="warlock"){const inv=l=>l<2?0:l<5?2:l<7?3:l<9?4:l<12?5:l<15?6:l<18?7:8;add("Eldritch Invocations known",inv(n-1),inv(n));}
 if(k==="artificer"){
 const known=l=>l<2?0:l<6?4:l<10?6:l<14?8:l<18?10:12;
 const infused=l=>l<2?0:l<6?2:l<10?3:l<14?4:l<18?5:6;
 add("Infusions known",known(n-1),known(n));add("Infused items",infused(n-1),infused(n));
 }
 return out.filter(Boolean);
}

// PHB 2014 starting spell entitlements, independent of compendium advancement coverage.
// Prepared casters keep access to their list; wizard starts with a six-spell book.
export const STARTING_MAGIC=Object.freeze({
 barbarian:{cantrips:0,known:0},bard:{cantrips:2,known:4,ability:"cha"},
 cleric:{cantrips:3,known:0,prepared:"wis"},druid:{cantrips:2,known:0,prepared:"wis"},
 fighter:{cantrips:0,known:0},monk:{cantrips:0,known:0},paladin:{cantrips:0,known:0},
 ranger:{cantrips:0,known:0},rogue:{cantrips:0,known:0},
 sorcerer:{cantrips:4,known:2,ability:"cha"},warlock:{cantrips:2,known:2,ability:"cha"},
 wizard:{cantrips:3,known:6,prepared:"int",book:true},artificer:{cantrips:2,known:0,prepared:"int",half:true}
});
const classSpellSource=k=>"class:"+k;
export function missingStartingMagic(actor,key){
 const rule=STARTING_MAGIC[key];if(!rule)return false;
 return [[0,rule.cantrips],[1,rule.known]].some(([level,n])=>n>new Set(classSpells(actor,key,level).map(i=>norm(specialization(i.name)))).size);
}
function classSpells(actor,k,level){
 return actor.items.filter(i=>i.type==="spell"&&Number(i.system.level)===level&&i.getFlag("the-system","progressionSource")===classSpellSource(k)&&!i.getFlag("the-system","featSpellSource"));
}
async function startingPool(key,level){
 const registry=globalThis.dnd5e?.registry??game.dnd5e?.registry;
 const list=registry?.spellLists?.forType("class",key);
 if(!list)throw Error("No registered spell list for "+key+". Check your 2014 spell compendiums.");
 const refs=Array.from(list.uuids??[]);
 const docs=(await Promise.all(refs.map(async uuid=>{
 try{const indexed=fromUuidSync(uuid);if(indexed?.system?.level!==undefined&&Number(indexed.system.level)!==level)return null;return await fromUuid(uuid);}catch{return null;}
 }))).filter(d=>d?.type==="spell"&&Number(d.system.level)===level&&permitted(d)&&normalProgressionOption(d));
 const byName=new Map();
 for(const d of docs){
 const name=norm(specialization(d.name));const old=byName.get(name);
 if(!old||(old.pack==="dnd5e.spells"&&d.pack!=="dnd5e.spells"))byName.set(name,d);
 }
 return [...byName.values()].sort((a,b)=>a.name.localeCompare(b.name));
}
async function createClassSpells(actor,key,docs,{prepared=2,staged=false,earnedRank=1,listKey=key}={}){
 const data=docs.map(doc=>{
 const d=doc.toObject();delete d._id;delete d.folder;delete d.ownership;
 d.system.method=key==="warlock"?"pact":"spell";
 const ability=({bard:"cha",sorcerer:"cha",warlock:"cha",cleric:"wis",druid:"wis",ranger:"wis",paladin:"cha",wizard:"int",artificer:"int",fighter:"int",rogue:"int"})[key];if(ability)d.system.ability=ability;
 d.system.prepared=Number(d.system.level)===0?2:prepared;
 d.flags??={};d.flags["the-system"]={...(d.flags["the-system"]??{}),progressionSource:classSpellSource(key),progressionRank:earnedRank};
 return d;
 });
 if(!data.length)return;
 if(staged){
 // The advancement manager clone shares the live actor ID. Do not call database
 // document methods on it: selections must remain local until confirmation.
 for(const d of data)d._id=foundry.utils.randomID();
 actor.updateSource({items:[...actor.items.map(i=>i.toObject()),...data]});actor.reset();
 if(data.some(d=>!actor.items.has(d._id)))throw Error("Incomplete staged starting spells for "+key);
 }else{
 const created=await actor.createEmbeddedDocuments("Item",data);if(created.length!==data.length)throw Error("Incomplete starting spell creation for "+key);
 }
}
export async function completeStartingMagic(actor,key,{staged=false,sub=""}={}){
 const rule=STARTING_MAGIC[key];if(!rule)return;
 for(const [level,required] of [[0,rule.cantrips],[1,rule.known]]){
 if(!required)continue;
 const existing=classSpells(actor,key,level);
 const names=new Set(existing.map(i=>norm(specialization(i.name))));
 if(names.size>required)throw Error("Too many starting class spells for "+key+" at spell level "+level);
 const missing=required-names.size;if(!missing)continue;
 workflowStatus(workflowWindow(),"Starting Spells","Loading the "+key+" spell list.");
 const pool=(await withWorldfishSpells(await startingPool(key,level),key,[level],sub||actor.items.find(i=>i.type==="subclass"&&i.system.classIdentifier===key)?.name)).filter(d=>level===0||!names.has(spellNameKey(d)));
 const selected=await choose(level===0?"Choose Cantrips":rule.book?"Choose 1st-Level Spellbook Spells":"Choose 1st-Level Spells",pool.map(d=>spellOption(actor,d)),missing);
 const chosen=selected.map(uuid=>pool.find(d=>d.uuid===uuid));
 await createClassSpells(actor,key,chosen,{prepared:rule.book?0:2,staged});
 if(new Set(classSpells(actor,key,level).map(i=>norm(specialization(i.name)))).size!==required)throw Error("Starting spell count not fulfilled for "+key);
 }
}
export async function prepareStartingMagic(actor,key,{staged=false}={}){
 const rule=STARTING_MAGIC[key];if(!rule?.prepared)return;
 const mod=Number(actor.system.abilities[rule.prepared]?.mod??0);
 const count=Math.max(1,mod+(rule.half?0:1));
 let spells=classSpells(actor,key,1);
 if(!rule.book){
 // Full-list casters know the list and choose which spells to prepare each day.
 workflowStatus(workflowWindow(),"Preparing Spells","Loading the "+key+" spell list.");
 const names=new Set(spells.map(i=>norm(specialization(i.name))));
 // Do not duplicate always-prepared subclass spells or other granted spells.
 const granted=new Set(actor.items.filter(i=>i.type==="spell"&&Number(i.system.level)===1&&i.system.prepared===2).map(i=>norm(specialization(i.name))));
 const pool=(await startingPool(key,1)).filter(d=>!names.has(norm(specialization(d.name)))&&!granted.has(norm(specialization(d.name))));
 await createClassSpells(actor,key,pool,{prepared:0,staged});spells=classSpells(actor,key,1).filter(i=>!granted.has(norm(specialization(i.name))));
 }
 const n=Math.min(count,spells.length);if(!n)throw Error("No starting spells to prepare for "+key);
 const selected=new Set(await choose("Prepare 1st-Level Spells",spells.map(i=>documentOption(i,i.id)),n));
 if(staged){for(const i of spells)i.updateSource({"system.prepared":selected.has(i.id)?1:0});actor.reset();}
 else await actor.updateEmbeddedDocuments("Item",spells.map(i=>({_id:i.id,"system.prepared":selected.has(i.id)?1:0})));
}

export function auditStartingMagic(actor,key){
 const rule=STARTING_MAGIC[key];if(!rule)return [];const issues=[];
 for(const [level,count] of [[0,rule.cantrips],[1,rule.known]])if(count){const spells=classSpells(actor,key,level),unique=new Set(spells.map(i=>norm(specialization(i.name))));if(unique.size!==count||spells.length!==unique.size)issues.push("Expected "+count+" distinct starting class "+(level?"spells":"cantrips")+", found "+unique.size+".");}
 if(rule.prepared){const expected=Math.max(1,Number(actor.system.abilities[rule.prepared]?.mod??0)+(rule.half?0:1)),granted=new Set(actor.items.filter(i=>i.type==="spell"&&Number(i.system.level)===1&&Number(i.system.prepared)===2).map(i=>norm(specialization(i.name)))),available=classSpells(actor,key,1).filter(i=>rule.book||!granted.has(norm(specialization(i.name))));if(!available.length||available.filter(i=>Number(i.system.prepared)===1).length!==Math.min(expected,available.length))issues.push("Starting prepared spell allocation is incomplete.");}
 return issues;
}
// The native class advancement remains responsible for explicit spell choices.
// Fill absent ordinary known-spell and cantrip milestones without using
// multiclass slot levels as permission to learn higher-level class spells.
function ordinarySpellNames(actor,k,cantrip,max=9){
 return new Set(actor.items.filter(i=>i.type==="spell"&&(Number(i.system.level)===0)===cantrip&&Number(i.system.level)<=max&&i.getFlag("the-system","progressionSource")===classSpellSource(k)&&!i.getFlag("the-system","featSpellSource")).map(spellNameKey));
}
async function rankedSpellPool(keys,levels){
 const lists=await Promise.all(keys.flatMap(k=>levels.map(async n=>{try{return await startingPool(k,n);}catch(e){if(keys.length===1)throw e;return []}})));
 const byName=new Map();for(const d of lists.flat())if(!byName.has(spellNameKey(d)))byName.set(spellNameKey(d),d);
 return [...byName.values()].sort((a,b)=>Number(a.system.level)-Number(b.system.level)||a.name.localeCompare(b.name));
}
async function withWorldfishSpells(pool,k,levels,sub){
 if(k!=="warlock"||norm(sub)!=="theworldfish")return pool;
 const names=new Set(levels.flatMap(l=>WORLDFISH_SPELLS[l]??[]).map(norm));if(!names.size)return pool;
 const existing=new Map(pool.map(d=>[spellNameKey(d),d]));
 const extra=await rankedSpellPool(["cleric","druid","sorcerer","wizard","bard"],levels.filter(l=>l>0));
 for(const doc of extra)if(names.has(spellNameKey(doc))&&!existing.has(spellNameKey(doc)))existing.set(spellNameKey(doc),doc);
 return [...existing.values()].sort((a,b)=>Number(a.system.level)-Number(b.system.level)||a.name.localeCompare(b.name));
}
export async function completeRankMagic(actor,k,n,sub=""){
 if(n<2)return;
 const rule=spellEntitlement(k,n,sub),previous=spellEntitlement(k,n-1,sub);
 if(!rule.max)return;
 // Third-caster school restrictions, Magical Secrets, and Mystic Arcanum
 // remain native choices; do not silently invent a permissive replacement.
 const third=thirdCaster(k,sub),listKey=third?"wizard":k;
 const cantrips=ordinarySpellNames(actor,k,true),cantripMissing=rule.cantrips-cantrips.size;
 if(cantripMissing>0){
 const pool=await rankedSpellPool([listKey],[0]);
 const selected=await choose("Choose Cantrips",pool.map(d=>spellOption(actor,d)),cantripMissing);
 await createClassSpells(actor,k,selected.map(uuid=>pool.find(d=>d.uuid===uuid)),{staged:true,earnedRank:n});
 }
 if(!third&&rule.known){
 const existing=ordinarySpellNames(actor,k,false,rule.max);
 let missing=rule.known-existing.size;
 if(missing>0){
 const secrets=k==="bard"&&[10,14,18].includes(n);
 const keys=secrets?["bard","cleric","druid","sorcerer","warlock","wizard","paladin","ranger","artificer"]:[listKey];
 const levels=Array.from({length:rule.max},(_,i)=>i+1);const pool=await withWorldfishSpells(await rankedSpellPool(keys,levels),k,levels,sub);
 const options=pool.map(d=>({...documentOption(d),known:existing.has(spellNameKey(d)),disabled:existing.has(spellNameKey(d)),group:"Level "+d.system.level}));
 const selected=await choose(secrets?"Choose Magical Secrets":k==="wizard"?"Choose Spellbook Spells":"Choose Spells",options,missing);
 await createClassSpells(actor,k,selected.map(uuid=>pool.find(d=>d.uuid===uuid)),{staged:true,earnedRank:n,prepared:k==="wizard"?0:2});
 if(ordinarySpellNames(actor,k,false,rule.max).size<rule.known)throw Error("Incomplete class spell choices.");
 }
 }
 if(rule.prepared&&k!=="wizard"){
 // Expand the full list at new spell levels, including first Paladin spells.
 if(rule.max>previous.max){
 for(let l=Math.max(1,previous.max+1);l<=rule.max;l++){
 const pool=await startingPool(k,l);
 const owned=new Set(actor.items.filter(i=>i.type==="spell"&&Number(i.system.level)===l&&(i.getFlag("the-system","progressionSource")===classSpellSource(k)||i.getFlag("the-system","progressionSource")==="ascension:"+k)).map(spellNameKey));
 await createClassSpells(actor,k,pool.filter(d=>!owned.has(spellNameKey(d))),{staged:true,earnedRank:n,prepared:0});
 }
 }
 }
 // Prepared spells may be changed on the spellbook independently; prompt
 // after advancing to make new spells usable without manual configuration.
 if(rule.prepared){
 const count=preparationLimit(actor,k,n,rule);
 const available=actor.items.filter(i=>i.type==="spell"&&Number(i.system.level)>0&&Number(i.system.level)<=rule.max&&(i.getFlag("the-system","progressionSource")===classSpellSource(k)||(!i.getFlag("the-system","progressionSource")&&i.system.sourceItem===classSpellSource(k)))&&Number(i.system.prepared)!==2);
 const current=available.filter(i=>Number(i.system.prepared)===1);
 if(available.length&&(rule.max>previous.max||current.length!==Math.min(count,available.length))){
 const need=Math.min(count,available.length),selected=new Set(await choose("Prepare "+k[0].toUpperCase()+k.slice(1)+" Spells",available.map(i=>({...documentOption(i,i.id),group:"Level "+i.system.level})),need,{initialValues:current.map(i=>i.id)}));
 for(const i of available)i.updateSource({"system.prepared":selected.has(i.id)?1:0});actor.reset();
 }
 }
}

// Each learned spell is assigned to an actual class-rank entitlement.
// A level-1 choice can never be spent on a level-2 spell.
export function assignSpellRanks(levels,entitlements){
 const caps=[...entitlements].sort((x,y)=>x.max-y.max||x.rank-y.rank);
 const picks=levels.map((level,index)=>({level:Number(level),index})).sort((x,y)=>y.level-x.level);
 if(picks.length>caps.length)return null;
 const assignment=[];
 for(const pick of picks){
 const i=caps.findIndex(c=>c.max>=pick.level);
 if(i<0)return null;
 assignment[pick.index]=caps.splice(i,1)[0].rank;
 }
 return assignment;
}
function rankEntitlements(k,from,to,sub,kind){
 const result=[];
 for(let n=from+1;n<=to;n++){
 const now=spellEntitlement(k,n,sub),prior=spellEntitlement(k,n-1,sub);
 for(let i=0;i<Math.max(0,now[kind]-prior[kind]);i++)result.push({rank:n,max:kind==="cantrips"?0:now.max});
 }
 return result;
}
// Class spellcasting choices can live on the class itself or on an embedded
// Spellcasting/Spellbook feature. Imported content uses different titles.
function ordinaryClassSpellFlow(flow,k,kind,context){
 const v=flow.advancement,config=v.configuration??{};
 if(v.toObject().type!=="ItemChoice"||config.type!=="spell")return false;
 const item=flow.item;if(isCoreFeat(item))return false;const direct=item.type==="class"&&norm(item.system.identifier??item.name)===k;
 if(!direct&&(context?.key!==k||context.subclass||item.type==="subclass"))return false;
 const name=String(label(v.name)||""),parent=direct?"":String(item.name??"");
 const words=name+" "+parent;
 // These choices grant different entitlements and must never be absorbed
 // into the ordinary class spell plan, even on a class-linked feature.
 if(/magical secrets|mystic arcanum|signature|mastery|replacement|replace|swap|ritual|pact boon|pact of the tome|eldritch invocation|expanded spell|additional magical|bonus cantrip|bonus spell|domain spell|circle spell|origin spell|psionic spell|clockwork magic|always.prepared|spell versatility|prepare spells|spells prepared/i.test(words))return false;
 if(config.choices?.[flow.level]?.replacement)return false;
 const restriction=String(config.restriction?.level??"");
 const count=Number(config.choices?.[flow.level]?.count??0);
 if(!count)return false;
 const spellcasting=/spellcasting|spellbook|pact magic|spells known|learn spells|choose spells|cantrips?|(?:^|[^a-z])spells?(?:[^a-z]|$)/i;
 if(!direct&&!spellcasting.test(words))return false;
 if(restriction==="0"||/cantrip/i.test(name))return kind==="cantrips";
 if(/^[1-9]$/.test(restriction)||restriction==="availableNoCantrips")return kind==="known";
 if(/cantrip/i.test(parent)&&!/spellbook|spells known|leveled spell/i.test(name))return kind==="cantrips";
 // A generic spell choice on a class or its ordinary spellcasting feature
 // defaults to the leveled-spell entitlement. Explicit cantrips were handled above.
 return kind==="known"&&(direct||spellcasting.test(words));
}

/** Creation-only: use the established ordinary spell-flow classifier to avoid
 * native/fallback double prompts. Racial, feat and subclass magic remain native. */
export function skipCreatorSpellFlow(flow,key,context){
 const rule=STARTING_MAGIC[key];if(!rule)return false;
 return ordinaryClassSpellFlow(flow,key,"cantrips",context)||ordinaryClassSpellFlow(flow,key,"known",context);
}

/** Expertise depends on every ancestry, background and class proficiency. */
export async function completeCreatorExpertise(M,actor,records){
 if(!records.length)return;
 const work=actor.clone({}, {keepId:true}),seen=new Set();
 for(const record of records){
  const id=record.itemId+":"+record.advancementId+":"+record.level;
  if(seen.has(id))continue;seen.add(id);
  const item=work.items.get(record.itemId);
  if(!item)throw Error("Missing expertise source during character creation.");
  const flow=Array.from(M.flowsForLevel(item,record.level)).find(f=>f.advancement.id===record.advancementId);
  if(!flow)throw Error("Missing expertise advancement: "+item.name);
  await applyFlow(flow);work.reset();
 }
 const data=work.toObject(),items=data.items;delete data.items;
 const create=[],item=[];for(const i of items)(actor.items.has(i._id)?item:create).push(i);
 await actor.performBulkUpdate({actor:data,create,item,delete:[]},{isAdvancement:true,updateOptions:{diff:false,recursive:false}});
}

// PHB patrons are available at creation; their expanded lists add options,
// not extra known spells. Do not automatically grant these spells.
const STARTING_PATRON_SPELLS={
 archfey:["Faerie Fire","Sleep"],
 fiend:["Burning Hands","Command"],
 greatoldone:["Dissonant Whispers","Tasha's Hideous Laughter"]
};
async function creatorKnownPool(key,sub){
 let pool=await withWorldfishSpells(await startingPool(key,1),key,[1],sub);
 if(key!=="warlock")return pool;
 const names=new Set((STARTING_PATRON_SPELLS[norm(specialization(sub))]??[]).map(norm));
 if(!names.size)return pool;
 const extra=await rankedSpellPool(["bard","cleric","druid","sorcerer","wizard"],[1]);
 const merged=new Map(pool.map(d=>[spellNameKey(d),d]));
 for(const d of extra)if(names.has(spellNameKey(d))&&!merged.has(spellNameKey(d)))merged.set(spellNameKey(d),d);
 return [...merged.values()].sort((a,b)=>a.name.localeCompare(b.name));
}
/** One screen for independent level-one cantrip and leveled spell selections.
 * For Wizards the spellbook must exist before the daily preparation choice. */
export async function completeCreatorMagic(actor,key,sub=""){
 const rule=STARTING_MAGIC[key];if(!rule)return;
 const quotas=new Map(),options=[],docs=new Map();
 const add=(doc,group,known=false)=>{
  const value=group+":"+doc.uuid;docs.set(value,doc);
  options.push({...documentOption(doc,value),group,known,disabled:known});
 };
 const existingCantrips=classSpells(actor,key,0);
 const cantripMissing=rule.cantrips-new Set(existingCantrips.map(spellNameKey)).size;
 if(cantripMissing<0)throw Error("Too many starting cantrips for "+key);
 if(cantripMissing){
  workflowStatus(workflowWindow(),"Starting Magic","Loading cantrips and starting spells.");
  const pool=await withWorldfishSpells(await startingPool(key,0),key,[0],sub);
  quotas.set("Cantrips",cantripMissing);
  for(const d of pool)add(d,"Cantrips",knownCantrip(actor,d));
 }
 if(rule.known){
  const names=new Set(classSpells(actor,key,1).map(spellNameKey)),missing=rule.known-names.size;
  if(missing<0)throw Error("Too many starting spells for "+key);
  if(missing){
   const group=rule.book?"Spellbook":"1st-Level Spells";
   quotas.set(group,missing);
   const pool=await creatorKnownPool(key,sub);
   for(const d of pool)add(d,group,names.has(spellNameKey(d)));
  }
 }
 if(rule.prepared&&!rule.book){
  const expected=Math.max(1,Number(actor.system.abilities[rule.prepared]?.mod??0)+(rule.half?0:1));
  const granted=new Set(actor.items.filter(i=>i.type==="spell"&&Number(i.system.level)===1&&Number(i.system.prepared)===2&&i.getFlag("the-system","progressionSource")!==classSpellSource(key)).map(spellNameKey));
  const existing=new Set(classSpells(actor,key,1).map(spellNameKey));
  const pool=(await startingPool(key,1)).filter(d=>!existing.has(spellNameKey(d))&&!granted.has(spellNameKey(d)));
  await createClassSpells(actor,key,pool,{prepared:0});
  const available=classSpells(actor,key,1).filter(i=>!granted.has(spellNameKey(i)));
  const n=Math.min(expected,available.length);if(!n)throw Error("No starting spells to prepare for "+key);
  quotas.set("Prepared Spells",n);
  for(const d of available)add(d,"Prepared Spells");
 }
 if(quotas.size){
  for(const [group,n] of quotas)if(options.filter(o=>o.group===group&&!o.disabled).length<n)throw Error("Not enough eligible "+group+" for "+key);
  const total=[...quotas.values()].reduce((a,b)=>a+b,0);
  const selected=await choose("Choose Starting Magic",options,total,{
   selectionHint:[...quotas].map(([g,n])=>n+" "+g).join(" · "),
   selectionQuotas:quotas,
   selectionAllowed:choices=>[...quotas].every(([g,n])=>choices.filter(o=>o.group===g).length<=n)
  });
  const picked=new Set(selected);
  for(const [group] of quotas){
   const rows=selected.filter(v=>v.startsWith(group+":")).map(v=>docs.get(v));
   if(group==="Prepared Spells"){
    const ids=new Set(rows.map(d=>d.id));
    await actor.updateEmbeddedDocuments("Item",classSpells(actor,key,1).map(i=>({_id:i.id,"system.prepared":ids.has(i.id)?1:0})));
   }else await createClassSpells(actor,key,rows,{prepared:group==="Spellbook"?0:2});
  }
 }
 if(rule.book)await prepareStartingMagic(actor,key);
 const issues=auditStartingMagic(actor,key);if(issues.length)throw Error(issues.join(" "));
}

export async function planRankMagic(actor,k,from,to,sub=""){
 const plan={cantrips:null,known:null};
 if(to-from<2||thirdCaster(k,sub))return plan;
 const kinds=["cantrips",...(["bard","ranger","sorcerer","warlock","wizard"].includes(k)&&!(k==="bard"&&[10,14,18].some(n=>from<n&&n<=to))?["known"]:[])];
 for(const kind of kinds){
 const entries=rankEntitlements(k,from,to,sub,kind);
 if(!entries.length)continue;
 const cantrip=kind==="cantrips",before=spellEntitlement(k,from,sub);
 const existing=ordinarySpellNames(actor,k,cantrip,cantrip?0:before.max);
 if(existing.size!==before[kind])continue;
 workflowStatus(workflowWindow(),"Loading Spells","Preparing cumulative spell selections.");
 const max=Math.max(...entries.map(e=>e.max));
 const levels=cantrip?[0]:Array.from({length:max},(_,i)=>i+1);const pool=await withWorldfishSpells(await rankedSpellPool([k],levels),k,levels,sub);
 const options=pool.map(d=>{const known=cantrip?knownCantrip(actor,d):existing.has(spellNameKey(d));return {...documentOption(d),level:Number(d.system.level),known,disabled:known,group:cantrip?"Cantrip":"Level "+d.system.level};});
 const candidates=selectableOptions(options).sort((x,y)=>x.level-y.level).slice(0,entries.length);
 if(candidates.length!==entries.length||!assignSpellRanks(candidates.map(o=>o.level),entries))throw Error("Not enough eligible spells for the selected ranks.");
 const counts=new Map();for(const e of entries)counts.set(e.max,(counts.get(e.max)??0)+1);
 const hint=cantrip?"Ranks "+(from+1)+"–"+to:[...counts].map(([l,n])=>n+" up to level "+l).join(" · ");
 const selected=await choose(cantrip?"Choose Cantrips":k==="wizard"?"Choose Spellbook Spells":"Choose Spells",options,entries.length,{selectionHint:hint,selectionAllowed:opts=>!!assignSpellRanks(opts.map(o=>o.level),entries)});
 const docs=selected.map(uuid=>pool.find(d=>d.uuid===uuid));
 const assigned=assignSpellRanks(docs.map(d=>d.system.level),entries);
 if(!assigned||docs.length!==entries.length)throw Error("Invalid cumulative spell selections.");
 plan[kind]={baseline:existing,docs:docs.map((doc,i)=>({doc,rank:assigned[i]}))};
 }
 return plan;
}
export function skipPlannedSpellFlow(flow,k,plan,context){
 return !!(plan.cantrips&&ordinaryClassSpellFlow(flow,k,"cantrips",context)||plan.known&&ordinaryClassSpellFlow(flow,k,"known",context));
}
export async function applyPlannedSpells(actor,k,n,plan){
 for(const kind of ["cantrips","known"]){
 if(!plan[kind])continue;
 const selected=plan[kind].docs.filter(d=>d.rank===n).map(d=>d.doc);
 const existing=ordinarySpellNames(actor,k,kind==="cantrips",kind==="cantrips"?0:spellEntitlement(k,n).max);
 const wanted=spellEntitlement(k,n)[kind],docs=selected.filter(d=>!existing.has(spellNameKey(d)));
 if(existing.size+docs.length!==wanted){
 const unexpected=[...existing].filter(name=>!plan[kind].docs.some(e=>e.rank<=n&&spellNameKey(e.doc)===name)&&!plan[kind].baseline?.has(name));
 throw Error("Rank "+n+" "+k+" "+(kind==="known"?"spell":"cantrip")+" progression: expected "+wanted+", found "+existing.size+" existing and "+docs.length+" new choices."+(unexpected.length?" Unexpected imported grants: "+unexpected.join(", ")+".":"")+" No AP spent.");
 }
 await createClassSpells(actor,k,docs,{staged:true,earnedRank:n,prepared:k==="wizard"&&kind==="known"?0:2});
 }
}
