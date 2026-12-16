import {tokenPositionOnly,questActorChange} from "./refresh-scope.mjs";
import {advancementOptions,advancementBinding,pendingAdvancementGate,pendingAdvancementOffers,advancementQuestRecords} from "./profession-advancement.mjs";
import {registerWindow,raiseWindow,windowViewport} from "./window-manager.mjs";
const ID="the-system",FLAG="quests",CAT="questCatalog";
const TYPES={dynamic:"Dynamic Quest",system:"System Quest",profession:"Profession Quest",class:"Class Quest",npc:"NPC Quest"};
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const uid=()=>foundry.utils.randomID();
const gmOnly=()=>{if(!game.user.isGM)throw Error("GM only.");};
export const OBJECTIVE_STATES=[["hidden","Hidden"],["active","Active"],["completed","Completed"]];
export function objectiveState(o){return o?.done===true?"completed":OBJECTIVE_STATES.some(([id])=>id===o?.state)?o.state:"active";}
function withObjectiveState(o,value){const state=value===true?"completed":value===false?"active":value;if(!OBJECTIVE_STATES.some(([id])=>id===state))throw Error("Invalid objective state.");return {...o,state,done:state==="completed"};}
const objectivesComplete=objectives=>objectives?.length>0&&objectives.every(o=>objectiveState(o)==="completed");
const currentRecipient=q=>q&&["offered","active","completed"].includes(q.status);
// Normalize the read view only; do not rewrite existing quest records on open.
export function questRecords(raw){
 const records=raw&&typeof raw==="object"&&!Array.isArray(raw)?raw:{};
 return Object.fromEntries(Object.entries(records).filter(([id,q])=>id&&!id.startsWith("-=")&&q&&typeof q==="object"&&!Array.isArray(q)).map(([id,q])=>[id,{
  ...q,id,title:typeof q.title==="string"&&q.title.trim()?q.title:"Untitled Quest ("+id+")",
  objectives:Array.isArray(q.objectives)?q.objectives.filter(o=>o&&typeof o==="object"&&!Array.isArray(o)).map(o=>withObjectiveState(o,objectiveState(o))):[],
  range:Number.isFinite(Number(q.range))&&q.range!=null?Math.max(0,Number(q.range)):15
 }]));
}
export function questRecordOrder(a,b){return String(a?.title??a?.id??"").localeCompare(String(b?.title??b?.id??""))||String(a?.id??"").localeCompare(String(b?.id??""));}
export function questActorName(a){return String(a?.name??"").trim()||"Unnamed Character ("+String(a?.id??a?.uuid??"unknown")+")";}
export function questActorOrder(a,b){return questActorName(a).localeCompare(questActorName(b))||String(a?.uuid??"").localeCompare(String(b?.uuid??""));}
const rawCatalog=()=>game.settings.get(ID,CAT)??{};
const catalog=()=>questRecords(rawCatalog());
const entries=a=>questRecords(a?.getFlag(ID,FLAG));
const tracked=a=>a?.getFlag(ID,"trackedQuest")??"";
const playerOwners=a=>[...game.users].filter(u=>!u.isGM&&a.testUserPermission(u,"OWNER"));
const primaryGM=()=>game.users.activeGM??[...game.users].find(u=>u.isGM&&u.active);
const isGM=()=>game.user.isGM&&primaryGM()?.id===game.user.id;
export function questWorldActors(actors,scenes){
 return [...new Map([...actors,...Array.from(scenes??[]).flatMap(s=>Array.from(s.tokens??[]).filter(t=>!t.actorLink).map(t=>t.actor))].filter(a=>a?.type==="character"&&a.uuid).map(a=>[a.uuid,a])).values()].sort(questActorOrder);
}
const actorList=()=>questWorldActors(game.actors,game.scenes);
const deletingTemplates=new Set();
const owned=()=>actorList().filter(a=>a.isOwner);
export function controlledQuestActors(tokens){return [...new Map((tokens??[]).filter(t=>t.actor?.type==="character"&&t.actor.isOwner&&!t.document.hidden).map(t=>[t.actor.uuid,t.actor])).values()];}
const selectedQuestActors=()=>controlledQuestActors(canvas?.tokens?.controlled??[]);
export function questOfferRecipients(user,actors,selected){return user.isGM?[]:actors;}
const byActor=async uuid=>{if(!uuid)return null;const a=await fromUuid(uuid);return a?.documentName==="Actor"&&a.type==="character"?a:null;};
const catchUI=e=>{console.error(ID,"Quests",e);ui.notifications.error(e.message??String(e));};
const options=(rows,value)=>rows.map(([k,v])=>'<option value="'+esc(k)+'" '+(k===value?"selected":"")+'>'+esc(v)+'</option>').join("");
const mandatory=q=>q?.type==="system"||q?.type==="profession"&&!!q.advancement;
const advancementLabel=q=>advancementBinding(q?.advancement)?.name??"";
const lines=s=>String(s??"").split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
const button=(action,label,extra="")=>'<button type="button" data-q-action="'+esc(action)+'" '+extra+'>'+esc(label)+'</button>';
export const objectiveHTML=q=>'<ul class="ts-q-objectives">'+(q.objectives??[]).map(o=>{const state=objectiveState(o);return '<li class="'+(state==="completed"?"done":state==="hidden"?"hidden-objective":"active-objective")+'"><i class="fas fa-'+(state==="completed"?"check":state==="hidden"?"question":"circle")+'"></i><span>'+esc(state==="hidden"?"???":o.text)+'</span></li>';}).join("")+'</ul>';
const details=q=>'<div class="ts-q-description">'+esc(q.description)+'</div>'+objectiveHTML(q)+(q.rewards?'<div class="ts-q-rewards"><small>REWARDS</small><p>'+esc(q.rewards)+'</p></div>':"");
export function questStatus(q){return q?.status==="active"&&objectivesComplete(q.objectives)?"completed":q?.status;}
const queues=new Map();
function serial(a,fn){const key=a.uuid,prior=queues.get(key)??Promise.resolve();const next=prior.catch(()=>{}).then(fn);queues.set(key,next);next.finally(()=>{if(queues.get(key)===next)queues.delete(key);}).catch(()=>{});return next;}
async function offer(a,template,giver=null){
 if(!game.user.isGM)throw Error("GM only.");
 return serial(a,async()=>{if(deletingTemplates.has(template.id)||!catalog()[template.id]||entries(a)[template.id])return false;
 if(template.advancement){
  const b=advancementBinding(template.advancement),state=a.getFlag(ID,"professions")??{};
  if(!b||!state.learned?.[b.profession])return false;
  const gate=pendingAdvancementGate(b.profession,state.learned[b.profession].xp,advancementQuestRecords(a));
  if(!gate||gate.rank!==b.rank||!pendingAdvancementOffers(state,advancementQuestRecords(a),{[template.id]:template}).length)return false;
 }
 const q={...foundry.utils.deepClone(template),giver:giver?{name:giver.name,img:giver.img}:null,status:"offered",objectives:template.objectives.map(o=>withObjectiveState(o,"hidden")),offeredAt:Date.now()};
 await a.setFlag(ID,FLAG+"."+q.id,q);scheduleOffers();return true;});
}
export function offeredQuestRecipients(actors,id){return actors.filter(a=>entries(a)[id]?.status==="offered");}
export function questResponsePatch(a,id,accept){
 const record=entries(a)[id];if(record?.status!=="offered")return null;
 if(mandatory(record)&&!accept)throw Error("A mandatory quest cannot be declined.");
 const complete=accept&&objectivesComplete(record.objectives);
 return {["flags."+ID+"."+FLAG+"."+id+".status"]:accept?(complete?"completed":"active"):"declined",...(accept&&!complete&&questStatus(entries(a)[tracked(a)])!=="active"?{["flags."+ID+".trackedQuest"]:id}:complete&&tracked(a)===id?{["flags."+ID+".trackedQuest"]:""}:{})};
}
async function respond(a,id,accept){
 if(!a.isOwner)throw Error("You do not own this character.");
 return serial(a,async()=>{const patch=questResponsePatch(a,id,accept);if(!patch)return false;await a.update(patch);return true;});
}
async function setTracked(a,id){if(!a.isOwner)throw Error("Not your character.");if(id&&(!Object.hasOwn(catalog(),id)||questStatus(entries(a)[id])!=="active"))throw Error("Only active quests can be tracked.");await a.setFlag(ID,"trackedQuest",id);}

// A persistent offered flag doubles as the reconnect-safe notification queue.
let currentOffer=null,offerQueued=false;
const logs=new Map(),hudActorKey=()=>ID+":quest-hud-actor:"+game.world.id+":"+game.user.id;
let hud=null,hudActor=null,manager=null;
function presentOffers(explicitActor=null,explicitId=null){
 if(currentOffer?.root.isConnected)return;
 for(const a of explicitActor?[explicitActor]:questOfferRecipients(game.user,owned(),[])){
  const templates=catalog(),q=explicitId?entries(a)[explicitId]:Object.values(entries(a)).find(q=>q.status==="offered"&&Object.hasOwn(templates,q.id));if(q?.status!=="offered"||!Object.hasOwn(templates,q.id))continue;
  const root=document.createElement("dialog");root.className="ts-q-offer ccs-skin-dialog";root.setAttribute("aria-label",q.title);
  root.innerHTML='<header><small>THE SYSTEM // '+esc(TYPES[q.type]).toUpperCase()+'</small><h2>'+esc(q.title)+'</h2><div>'+esc(a.name)+'</div></header>'+(q.giver?'<div class="ts-q-giver"><img src="'+esc(q.giver.img||"icons/svg/mystery-man.svg")+'" alt=""><div><small>QUEST GIVER</small><b>'+esc(q.giver.name)+'</b></div></div>':"")+'<main>'+details(q)+'</main><footer>'+button("accept",mandatory(q)?"Confirm":"Accept Quest")+(mandatory(q)?"":button("decline","Decline"))+'</footer>';
  currentOffer={root,actor:a,id:q.id};document.body.append(root);root.addEventListener("cancel",e=>e.preventDefault());
  root.addEventListener("click",async e=>{const b=e.target.closest("[data-q-action]");if(!b||b.disabled)return;for(const x of root.querySelectorAll("button"))x.disabled=true;try{await respond(a,q.id,b.dataset.qAction==="accept");if(currentOffer?.root===root)closeOffer();scheduleOffers();}catch(err){catchUI(err);for(const x of root.querySelectorAll("button"))x.disabled=false;}});
  root.showModal();return;
 }
}
function closeOffer(){const o=currentOffer;currentOffer=null;if(o){o.root.close();o.root.remove();}}
function scheduleOffers(){if(offerQueued)return;offerQueued=true;queueMicrotask(()=>{offerQueued=false;if(currentOffer){const q=entries(currentOffer.actor)[currentOffer.id];if(q?.status!=="offered"||!Object.hasOwn(catalog(),currentOffer.id))closeOffer();else{const main=currentOffer.root.querySelector("main");if(main){const html=details(q);if(main.innerHTML!==html)main.innerHTML=html;}}}presentOffers();});}
function drag(root,handle,save){
 handle.addEventListener("pointerdown",e=>{if(e.button!==0||e.target.closest("button,input,select,textarea"))return;e.preventDefault();const r=root.getBoundingClientRect(),dx=e.clientX-r.left,dy=e.clientY-r.top;handle.setPointerCapture(e.pointerId);
 const move=e=>{root.style.left=Math.max(0,Math.min(windowViewport(root).innerWidth-root.offsetWidth,e.clientX-dx))+"px";root.style.top=Math.max(0,Math.min(windowViewport(root).innerHeight-root.offsetHeight,e.clientY-dy))+"px";};
 handle.addEventListener("pointermove",move);handle.addEventListener("lostpointercapture",()=>{handle.removeEventListener("pointermove",move);save?.();},{once:true});});
}
function windowShell(title,kind,onClose,actor=null){
 const el=document.createElement("section");el.className="ccs-cs ts-q-window "+kind;el.style.left=Math.max(0,(innerWidth-520)/2)+"px";el.style.top=Math.max(0,(innerHeight-550)/2)+"px";
 el.innerHTML='<header><span>'+esc(title)+'</span><div>'+button("close","×",'aria-label="Close"')+'</div></header><div class="ccs-cs-main ts-q-body"></div>';
 document.body.append(el);drag(el,el.querySelector("header"));registerWindow(el,kind,{actor});el.querySelector("[data-q-action=close]").onclick=()=>{el.remove();onClose?.();};return el;
}
export function questRemovalPatch(a,id,{preserveAdvancement=false}={}){
 const row=entries(a)[id],binding=advancementBinding(row?.advancement),patch={["flags."+ID+"."+FLAG+".-="+id]:null,...(tracked(a)===id?{["flags."+ID+".trackedQuest"]:""}:{})};
 if(preserveAdvancement&&binding&&questStatus(row)==="completed")patch["flags."+ID+".questAdvancementHistory."+binding.profession+"-"+binding.rank]={type:"profession",advancement:{profession:binding.profession,rank:binding.rank},status:"completed"};
 return patch;
}
export function questDeletionRecipients(actors,id){return actors.filter(a=>Object.hasOwn(entries(a),id)||tracked(a)===id);}
async function deleteQuestTemplate(q){
 gmOnly();if(!q?.id)return;
 const count=questDeletionRecipients(actorList(),q.id).length;
 if(!await foundry.applications.api.DialogV2.confirm({window:{title:"Delete Quest Everywhere"},content:"<p>Permanently remove "+esc(q.title)+" from the catalog and "+count+" character record(s), including completed history and trackers?</p><p>Completed profession advancement credit is retained. Characters still waiting for this advancement need a replacement quest.</p>"}))return;
 deletingTemplates.add(q.id);
 try{
  // Remove the template first so automatic offers cannot recreate it.
  const next={...rawCatalog()};delete next[q.id];await game.settings.set(ID,CAT,next);
  const failures=[];
  // Wait behind any in-flight offer on every character, including ones whose copy has not been saved yet.
  for(const a of actorList())try{
   await serial(a,async()=>{if(Object.hasOwn(entries(a),q.id)||tracked(a)===q.id){await a.update(questRemovalPatch(a,q.id,{preserveAdvancement:true}));refresh(a);}});
  }catch(e){failures.push(questActorName(a));console.error(ID,"Quest removal",a.uuid,e);}
  if(failures.length){ // Keep a retryable template if any character write failed.
   await game.settings.set(ID,CAT,{...rawCatalog(),[q.id]:q});throw Error("Some quest copies could not be removed: "+failures.join(", ")+". Retry Delete Quest.");
  }
  ui.notifications.info(q.title+" removed from the catalog, quest logs and trackers.");
 }finally{deletingTemplates.delete(q.id);}
}
async function removeCharacterQuest(a,id){
 gmOnly();if(!a||!id||!Object.hasOwn(entries(a),id))return false;
 const q=entries(a)[id];
 if(!await foundry.applications.api.DialogV2.confirm({window:{title:"Delete Character Quest"},content:"<p>Delete "+esc(q?.title??id)+" from "+esc(a.name)+"? All objective progress for this character will be removed. The quest template and other characters' quests will remain. The quest may be offered again.</p>"}))return false;
 return serial(a,async()=>{if(!Object.hasOwn(entries(a),id))return false;await a.update(questRemovalPatch(a,id));refresh(a);return true;});
}
export function questLogRows(records,tab="active"){
 return Object.values(questRecords(records)).filter(q=>questStatus(q)===tab&&(q.status==="active"||q.status==="completed")).sort(questRecordOrder);
}
function paintLog(a){
 const w=logs.get(a.uuid);if(!w?.root.isConnected)return;
 const records=entries(a),active=questLogRows(records,"active"),completed=questLogRows(records,"completed"),ordered=w.tab==="completed"?completed:active;
 if(!ordered.some(q=>q.id===w.selected))w.selected=ordered[0]?.id;const q=ordered.find(q=>q.id===w.selected);
 w.root.querySelector(".ts-q-body").innerHTML='<small class="ts-q-kicker">'+esc(a.name)+'</small><nav class="ts-q-log-tabs">'+button("active","Active ("+active.length+")",w.tab==="active"?'class="selected" aria-pressed="true"':'aria-pressed="false"')+button("completed","Completed ("+completed.length+")",w.tab==="completed"?'class="selected" aria-pressed="true"':'aria-pressed="false"')+'</nav><div class="ts-q-log-layout"><nav>'+ordered.map(q=>'<button data-q-action="select" data-id="'+esc(q.id)+'" class="'+(q.id===w.selected?"selected":"")+'"><small>'+esc(TYPES[q.type])+(questStatus(q)==="completed"?" · COMPLETE":"")+'</small><b>'+esc(q.title)+'</b>'+(tracked(a)===q.id&&questStatus(q)==="active"?'<small>TRACKING</small>':"")+'</button>').join("")+'</nav><article>'+(q?'<small>'+esc(TYPES[q.type])+'</small><h2>'+esc(q.title)+'</h2>'+details(q)+(questStatus(q)==="active"?button("track",tracked(a)===q.id?"Stop Tracking":"Track Quest"):'<p class="ts-q-completed">QUEST COMPLETE</p>'+(tracked(a)===q.id?button("track","Stop Tracking"):"")):w.tab==="completed"?'<p>No completed quests.</p>':'<p>No active quests.</p>')+'</article></div>';
}
export function openQuestLog(a){
 if(!a?.isOwner||a.type!=="character")return;
 const existing=logs.get(a.uuid);if(existing?.root.isConnected){raiseWindow(existing.root);return;}
 const root=windowShell("◆ QUEST LOG","ts-q-log",()=>logs.delete(a.uuid),a),w={root,tab:"active",selected:tracked(a)};logs.set(a.uuid,w);
 root.addEventListener("click",async e=>{const b=e.target.closest("[data-q-action]");if(!b||b.disabled)return;try{if(["active","completed"].includes(b.dataset.qAction)){w.tab=b.dataset.qAction;w.selected=null;paintLog(a);}else if(b.dataset.qAction==="select"){w.selected=b.dataset.id;paintLog(a);}else if(b.dataset.qAction==="track"){const id=tracked(a)===w.selected?"":w.selected;await setTracked(a,id);hudActor=a;try{localStorage.setItem(hudActorKey(),a.uuid);}catch{}paintHUD();}}catch(err){catchUI(err);}});
 paintLog(a);
}
// A tracker requires both a live template and an active character record.
export function trackedQuestRecord(a,templates){
 const id=tracked(a);if(!id||!Object.hasOwn(templates,id))return null;
 const q=entries(a)[id];return questStatus(q)==="active"?q:null;
}
export function staleQuestTrackerPatch(a,templates){
 const id=tracked(a);if(!id||trackedQuestRecord(a,templates))return null;
 // Only remove an orphan copy that was actually tracked. Preserve completed
 // advancement credit and unrelated historical records.
 if(!Object.hasOwn(templates,id)&&Object.hasOwn(entries(a),id))return questRemovalPatch(a,id,{preserveAdvancement:true});
 return {["flags."+ID+".trackedQuest"]:""};
}
const repairingTrackers=new Set();
function repairTracker(a,templates=catalog()){
 if(!game.ready||!isGM()||!a?.uuid||a.type!=="character"||repairingTrackers.has(a.uuid)||deletingTemplates.has(tracked(a))||!staleQuestTrackerPatch(a,templates))return;
 repairingTrackers.add(a.uuid);
 serial(a,async()=>{
  if(!isGM()||deletingTemplates.has(tracked(a)))return;
  const patch=staleQuestTrackerPatch(a,catalog());if(patch)await a.update(patch);
 }).catch(e=>console.warn(ID,"Stale quest tracker cleanup",a.uuid,e)).finally(()=>repairingTrackers.delete(a.uuid));
}
function scanStaleTrackers(){
 if(!game.ready||!isGM())return;
 const templates=catalog();for(const a of actorList())repairTracker(a,templates);
}
const hasTrackedQuest=a=>!!a?.isOwner&&!!trackedQuestRecord(a,catalog());
function preferredActor(){
 const selected=(canvas?.tokens?.controlled??[]).map(t=>t.actor).find(a=>a?.type==="character"&&a.isOwner);
 const assigned=game.user.character?.isOwner?game.user.character:null;
 if(!game.user.isGM)return selected??assigned??owned().find(hasTrackedQuest);
 return [selected,assigned,hudActor].find(hasTrackedQuest)??owned().find(hasTrackedQuest)??selected??assigned;
}
function clampQuestHUD(){
 if(!hud?.isConnected)return;
 const b=hud.getBoundingClientRect();
 hud.style.left=Math.max(0,Math.min(innerWidth-b.width,b.left))+"px";
 hud.style.top=Math.max(0,Math.min(innerHeight-b.height,b.top))+"px";
}
function paintHUD(){
 if(!hudActor?.isOwner)hudActor=preferredActor();const a=hudActor,q=trackedQuestRecord(a,catalog());
 if(!q||questStatus(q)!=="active"){hud?.remove();hud=null;return;}
 if(!hud?.isConnected){
 hud=document.createElement("aside");hud.className="ts-q-hud";hud.setAttribute("aria-label","Tracked quest");hud.style.left=Math.max(0,innerWidth-550)+"px";hud.style.top="105px";
 const header=document.createElement("header");header.textContent="QUEST OBJECTIVES";const stop=document.createElement("button");stop.type="button";stop.className="ts-q-untrack";stop.textContent="×";stop.title="Stop tracking quest";stop.setAttribute("aria-label","Stop tracking quest");stop.addEventListener("click",async()=>{try{if(hudActor?.isOwner)await setTracked(hudActor,"");paintHUD();}catch(e){catchUI(e);}});header.append(stop);hud.append(header,document.createElement("div"));document.body.append(hud);
 const key=ID+":quest-hud-position:"+game.world.id+":"+game.user.id;try{const p=JSON.parse(localStorage.getItem(key)||"null");if(Number.isFinite(p?.left)&&Number.isFinite(p?.top)){hud.style.left=Math.max(0,Math.min(innerWidth-hud.offsetWidth,p.left))+"px";hud.style.top=Math.max(0,Math.min(innerHeight-60,p.top))+"px";}}catch{}
 drag(hud,header,()=>{try{const r=hud.getBoundingClientRect();localStorage.setItem(key,JSON.stringify({left:r.left,top:r.top}));}catch{}});
 header.title="Drag to move objectives";header.addEventListener("dblclick",e=>{if(!e.target.closest("button"))openQuestLog(hudActor);});
 }
 hud.lastElementChild.innerHTML='<h3>'+esc(q.title)+'</h3>'+(q.summary?'<p>'+esc(q.summary)+'</p>':"")+objectiveHTML(q);
 clampQuestHUD();
}
function refresh(a){if(a?.type!=="character")return;repairTracker(a);paintLog(a);if(hudActor?.uuid===a.uuid)hudActor=a;else if(!hudActor||!tracked(hudActor))hudActor=preferredActor();paintHUD();scheduleOffers();if(manager?.root.isConnected&&(manager.progressActor===a.uuid||Object.hasOwn(entries(a),manager.id)))paintManager();}

// GM quest catalog and authoring. A quest ID is stable; issued snapshots are not overwritten.
export function objectiveRows(previous,texts,newId){
 const used=new Set();
 return texts.map(text=>{const old=previous.find(o=>o.text===text&&!used.has(o.id));const id=old?.id??newId();used.add(id);return withObjectiveState({id,text},"hidden");});
}
async function editQuest(q=null,{actor=null}={}){
 gmOnly();const initial=q??{id:uid(),type:"dynamic",title:"",description:"",summary:"",rewards:"",objectives:[],range:15,category:"",advancement:null};
 const result=await foundry.applications.api.DialogV2.wait({window:{title:actor?"Edit Quest · "+questActorName(actor):q?"Edit Quest Template":"Create Quest"},classes:["ts-q-editor-dialog"],position:{width:560,height:"auto"},content:'<div class="ts-q-editor"><label>Quest type<select name="type">'+options(Object.entries(TYPES),initial.type)+'</select></label><label>Title<input required name="title" value="'+esc(initial.title)+'"></label><label>Class / profession label (optional)<input name="category" value="'+esc(initial.category)+'"></label><label>Profession advancement milestone (Profession Quest only)<select name="advancement">'+options([["","None — ordinary quest"],...advancementOptions().map(g=>[g.key,g.name])],advancementBinding(initial.advancement)?.key??"")+'</select></label><p class="ts-q-kicker">Advancement quests are automatically offered at the rank boundary. Completion unlocks further PXP.</p><label>Quest description<textarea name="description" rows="4">'+esc(initial.description)+'</textarea></label><label>Short tracker details<textarea name="summary" rows="2">'+esc(initial.summary)+'</textarea></label><label>Objectives (one per line)<textarea name="objectives" rows="5">'+esc(initial.objectives.map(o=>o.text).join("\n"))+'</textarea></label><label>Reward details (GM awards manually)<textarea name="rewards" rows="2">'+esc(initial.rewards)+'</textarea></label></div>',buttons:[{action:"save",label:"Save Quest",callback:(_e,b)=>{const f=b.form.elements,title=f.title.value.trim(),objectives=lines(f.objectives.value);if(!title||!objectives.length)throw Error("Enter a title and at least one objective.");const binding=advancementBinding(f.advancement.value);
 if(actor&&(f.type.value!==initial.type||binding?.key!==advancementBinding(initial.advancement)?.key))throw Error("Change the type or advancement binding from the template instead.");
 if(binding&&f.type.value!=="profession")throw Error("Advancement milestones require the Profession Quest type.");
 if(binding&&Object.values(catalog()).some(other=>other.id!==initial.id&&advancementBinding(other.advancement)?.key===binding.key))throw Error("That profession milestone already has an advancement quest.");
 const before=advancementBinding(initial.advancement)?.key??"",after=binding?.key??"";
 if(before!==after&&actorList().some(a=>entries(a)[initial.id]))throw Error("This quest has already been issued. Create a new quest to change its advancement milestone.");
 return {id:initial.id,type:f.type.value,title,advancement:binding?{profession:binding.profession,rank:binding.rank}:null,category:f.category.value.trim(),description:f.description.value.trim(),summary:f.summary.value.trim(),rewards:f.rewards.value.trim(),objectives:objectiveRows(initial.objectives,objectives,uid)};}},{action:"cancel",label:"Cancel",callback:()=>null}],close:()=>null});
 if(!result)return null;
 if(actor){await updateIssuedQuest(result,[actor],{includeCompleted:true});return result;}
 await game.settings.set(ID,CAT,{...rawCatalog(),[result.id]:result});if(q)await updateIssuedQuest(result);return result;
}
function partyActors(){
 let folder;try{folder=game.settings.get(ID,"partyFolder");}catch{}
 const inParty=a=>{let f=a.folder;const seen=new Set();while(f&&!seen.has(f.id)){if(f.id===folder)return true;seen.add(f.id);f=f.folder??f.parent;if(typeof f==="string")f=game.folders.get(f);}return false;};
 const all=actorList();if(folder){const list=all.filter(a=>inParty(a)&&playerOwners(a).length);if(list.length)return list;}
 const assigned=new Set([...game.users].filter(u=>!u.isGM&&u.character).map(u=>u.character.uuid));const onScene=new Set([...canvas?.scene?.tokens??[]].map(t=>t.actor?.uuid));
 const list=all.filter(a=>playerOwners(a).length&&(assigned.has(a.uuid)||onScene.has(a.uuid)));return list.length?list:all.filter(a=>playerOwners(a).length);
}
export function wireQuestRecipientSelection(form){
 const all=form?.querySelector("[data-q-select-all]");if(!all)return;
 const recipients=()=>Array.from(form.querySelectorAll('[name="recipients"]:not(:disabled)'));
 const sync=()=>{const rows=recipients(),count=rows.filter(row=>row.checked).length;all.checked=rows.length>0&&count===rows.length;all.indeterminate=count>0&&count<rows.length;all.disabled=!rows.length;};
 all.addEventListener("change",()=>{for(const row of recipients())row.checked=all.checked;sync();});
 for(const row of recipients())row.addEventListener("change",sync);
 sync();
}
async function acceptAllRecipients(row){
 gmOnly();if(!row?.id)return;
 const recipients=offeredQuestRecipients(actorList(),row.id);if(!recipients.length){ui.notifications.info("No pending offers for this quest.");return;}
 if(!await foundry.applications.api.DialogV2.confirm({window:{title:"Accept for All Recipients"},content:"<p>Accept "+esc(row.title)+" on behalf of all "+recipients.length+" character(s) with pending offers?</p>"}))return;
 let count=0;const failures=[];
 for(const a of recipients)try{if(await respond(a,row.id,true))count++;}catch(err){failures.push(questActorName(a));console.error(ID,"Quest acceptance",a.uuid,err);}
 ui.notifications.info(row.title+" accepted for "+count+" character(s).");
 if(failures.length)ui.notifications.warn("Could not accept for: "+failures.join(", ")+". Retry Accept for All Recipients.");
}
async function pushQuest(q){
 gmOnly();
 if(!q?.id)return;
 const all=actorList().filter(a=>playerOwners(a).length),party=new Set(partyActors().map(a=>a.uuid));if(!all.length)throw Error("No player-owned characters.");
 const eligible=a=>!Object.hasOwn(entries(a),q.id)&&(!q.advancement||pendingAdvancementOffers(a.getFlag(ID,"professions")??{},advancementQuestRecords(a),{[q.id]:q}).length>0);
 const ids=await foundry.applications.api.DialogV2.wait({window:{title:"Issue "+q.title},position:{width:440},content:'<p>'+ (q.type==="system"?"System quests are mandatory. Current party members are preselected.":"Select the individual recipient characters.")+'</p><label class="ts-q-select-all"><input type="checkbox" data-q-select-all> Select All</label><div class="ts-q-targets">'+all.map(a=>'<label><input type="checkbox" name="recipients" value="'+esc(a.uuid)+'" '+(!eligible(a)?"disabled":q.type==="system"&&party.has(a.uuid)?"checked":"")+'>'+esc(questActorName(a))+(!eligible(a)?' <small>('+esc(Object.hasOwn(entries(a),q.id)?questStatus(entries(a)[q.id]):"Not eligible yet")+')</small>':'')+'</label>').join("")+'</div>',render:(_event,dialog)=>wireQuestRecipientSelection(dialog.element?.querySelector("form")??dialog.element),buttons:[{action:"send",label:"Issue Quest",callback:(_e,b)=>[...b.form.querySelectorAll("[name=recipients]:checked:not(:disabled)")].map(i=>i.value)},{action:"cancel",label:"Cancel",callback:()=>null}],close:()=>null});
 if(!ids?.length)return;let count=0;const failures=[];for(const id of new Set(ids)){const a=await byActor(id);if(!a||!playerOwners(a).length||!eligible(a))continue;try{if(await offer(a,q))count++;}catch(err){failures.push(questActorName(a));console.error(ID,"Quest offer",id,err);}}ui.notifications.info(q.title+" offered to "+count+" character(s). Existing quests were not duplicated.");if(failures.length)ui.notifications.warn("Could not issue to: "+failures.join(", "));
}
// The template controls reflect live recipient progress, not a permanent
// completion flag on the reusable quest template.
export function sharedObjectiveProgress(actors,id,oid){
 const counts={hidden:0,active:0,completed:0};let total=0;
 for(const a of actors){const row=entries(a)[id];if(!currentRecipient(row))continue;const o=row.objectives.find(o=>o.id===oid);if(!o)continue;total++;counts[objectiveState(o)]++;}
 const state=OBJECTIVE_STATES.find(([s])=>total>0&&counts[s]===total)?.[0]??"";
 return {total,counts,state,done:counts.completed,checked:state==="completed",mixed:total>0&&!state};
}
export function sharedObjectivePatch(a,id,oid,value){
 const row=entries(a)[id];if(!currentRecipient(row))return null;
 const objective=row.objectives.find(o=>o.id===oid);if(!objective)return null;
 const state=withObjectiveState(objective,value).state;
 if(objectiveState(objective)===state)return null;
 const objectives=row.objectives.map(o=>o.id===oid?withObjectiveState(o,state):o);
 if(row.status==="offered")return {["flags."+ID+"."+FLAG+"."+id+".objectives"]:objectives};
 return questObjectivePatch(a,id,objectives);
}
function objectiveControl(o,attribute,state,disabled=false,caption=""){
 return '<label class="ts-q-state-row"><span>'+esc(o.text)+'</span><select '+attribute+'="'+esc(o.id)+'" '+(disabled?"disabled ":"")+'aria-label="'+esc("Objective state: "+o.text)+'">'+options([...(state?[]:[["",disabled?"No recipients":"Mixed states"]]),...OBJECTIVE_STATES],state)+'</select>'+(caption?'<small>'+esc(caption)+'</small>':"")+'</label>';
}
function templateProgressHTML(q,actors){
 return '<div class="ts-q-description">'+esc(q.description)+'</div><small class="ts-q-kicker">SHARED OBJECTIVES · ALL RECIPIENTS</small><div class="ts-q-progress ts-q-shared-progress">'+q.objectives.map(o=>{
 const p=sharedObjectiveProgress(actors,q.id,o.id);
 return objectiveControl(o,"data-q-template-objective",p.state,!p.total,p.counts.hidden+" hidden · "+p.counts.active+" active · "+p.counts.completed+" completed");
 }).join("")+'</div>'+(q.rewards?'<div class="ts-q-rewards"><small>REWARDS</small><p>'+esc(q.rewards)+'</p></div>':"");
}
async function updateSharedObjective(id,oid,value){
 gmOnly();
 const q=catalog()[id];
 if(!q?.objectives.some(o=>o.id===oid))return;
 let count=0;const failures=[];
 for(const a of actorList()){
  try{await serial(a,async()=>{
   const patch=sharedObjectivePatch(a,id,oid,value);
   if(!patch)return;
   await a.update(patch);count++;
  });}catch(err){failures.push(questActorName(a));console.error(ID,"Shared quest objective",a.uuid,err);}
 }
 ui.notifications.info("Objective set to "+withObjectiveState({},value).state+" for "+count+" character(s).");
 if(failures.length)ui.notifications.warn("Could not update: "+failures.join(", ")+". Retry the objective.");
}
function paintManager(){
 const w=manager;if(!w?.root.isConnected||w.sharedBusy)return;
 const qs=Object.values(catalog()).sort(questRecordOrder);if(!qs.some(q=>q.id===w.id))w.id=qs[0]?.id;const q=catalog()[w.id],actors=actorList();if(!actors.some(a=>a.uuid===w.progressActor))w.progressActor=actors[0]?.uuid;const a=actors.find(a=>a.uuid===w.progressActor);
 const rows=a?Object.entries(entries(a)).map(([id,q])=>({...q,id,title:q?.title??id,objectives:Array.isArray(q?.objectives)?q.objectives:[]})):[];const row=rows.find(v=>v.id===w.progressId)??rows[0];w.progressId=row?.id;
 w.root.querySelector(".ts-q-body").innerHTML='<div class="ts-q-manager-grid"><section><small class="ts-q-kicker">QUEST TEMPLATES</small><select data-q-field="template">'+options(qs.map(q=>[q.id,(TYPES[q.type]??"Unknown Quest Type")+" · "+q.title]),w.id)+'</select><div class="ts-q-tools">'+button("new","Create Quest")+(q?button("edit","Edit Quest")+button("delete","Delete Quest Everywhere",'class="ts-q-delete"'):"")+'</div>'+(q?'<h3>'+esc(q.title)+'</h3><small>'+esc(TYPES[q.type])+(q.category?" · "+esc(q.category):"")+(q.advancement?" · "+esc(advancementLabel(q)):"")+'</small>'+templateProgressHTML(q,actors)+'<div class="ts-q-tools">'+(button("push","Issue Quest")+button("acceptalltemplate","Accept for All Recipients",offeredQuestRecipients(actors,q.id).length?"":"disabled")+button("offerselected","Offer to "+(a?questActorName(a):"Selected Character"),!a||Object.hasOwn(entries(a),q.id)?"disabled":"title=\"Select a character token or choose a character on the right\""))+'</div>':'<p>Create a quest to begin.</p>')+'</section><section><small class="ts-q-kicker">CHARACTER QUEST PROGRESS</small><select data-q-field="actor">'+options(actors.map(a=>[a.uuid,questActorName(a)]),w.progressActor)+'</select><select data-q-field="issued">'+options(rows.map(r=>[r.id,r.title+" · "+questStatus(r)]),row?.id)+'</select>'+(row?'<h3>'+esc(row.title)+'</h3><small>'+esc(questStatus(row))+'</small><div class="ts-q-progress">'+row.objectives.map(o=>objectiveControl(o,"data-q-objective",objectiveState(o),!currentRecipient(row))).join("")+'</div>'+(row.status==="offered"?button("acceptoffer","Accept for Character")+(!mandatory(row)?button("declineoffer","Decline for Character"):""):"")+button("acceptall","Accept for All Recipients",offeredQuestRecipients(actors,row.id).length?"":"disabled")+button("editissued","Edit Character Quest")+button("completeone","Complete Character Quest")+button("completeall","Complete for All Recipients")+button("reset","Delete / Reset Character Quest"):'<p>No offered or accepted quests for this character.</p>')+'<div class="ts-q-tools">'+(currentRecipient(row)?button("partyprogress","Apply Objective States to All Recipients"):"")+'</div></section></div>';
 for(const input of w.root.querySelectorAll("[data-q-mixed]"))input.indeterminate=true;
}
export function questObjectivePatch(a,id,objectives){
 objectives=objectives.map(o=>withObjectiveState(o,objectiveState(o)));const complete=objectivesComplete(objectives);
 return {["flags."+ID+"."+FLAG+"."+id+".objectives"]:objectives,["flags."+ID+"."+FLAG+"."+id+".status"]:complete?"completed":"active",...(complete&&tracked(a)===id?{["flags."+ID+".trackedQuest"]:""}:{})};
}
async function updateObjective(a,id,oid,value){
 gmOnly();return serial(a,async()=>{const patch=sharedObjectivePatch(a,id,oid,value);if(patch)await a.update(patch);});
}
export function openQuestManager(a=null){
 gmOnly();if(manager?.root.isConnected){if(a)manager.progressActor=a.uuid;paintManager();raiseWindow(manager.root);return;}
 const root=windowShell("◆ QUEST MANAGER","ts-q-manager",()=>manager=null);manager={root,progressActor:a?.uuid};
 root.addEventListener("change",async e=>{const f=e.target.dataset.qField;try{if(e.target.dataset.qTemplateObjective){
 const w=manager;if(w.sharedBusy)return;
 const id=w.id,oid=e.target.dataset.qTemplateObjective,value=e.target.value;if(!value){paintManager();return;}
 w.sharedBusy=true;
 for(const control of root.querySelectorAll(".ts-q-body button,.ts-q-body input,.ts-q-body select"))control.disabled=true;
 try{await updateSharedObjective(id,oid,value);}finally{w.sharedBusy=false;if(manager===w)paintManager();}
 }else if(f){if(f==="template")manager.id=e.target.value;else if(f==="actor"){manager.progressActor=e.target.value;manager.progressId=null;}else if(f==="issued")manager.progressId=e.target.value;paintManager();}else if(e.target.dataset.qObjective){const a=await byActor(manager.progressActor);if(a)await updateObjective(a,manager.progressId,e.target.dataset.qObjective,e.target.value);}}catch(err){catchUI(err);paintManager();}});
 root.addEventListener("click",async e=>{const b=e.target.closest("[data-q-action]");if(!b||b.disabled||b.dataset.qAction==="close")return;b.disabled=true;try{const q=catalog()[manager.id],a=await byActor(manager.progressActor),row=entries(a)[manager.progressId];switch(b.dataset.qAction){
 case "new":{const r=await editQuest();if(r)manager.id=r.id;break;}
 case "edit":{const r=await editQuest(q);if(r)manager.id=r.id;break;}
 case "delete":await deleteQuestTemplate(q);break;
 case "push":await pushQuest(q);break;
 case "offerselected":if(a&&q&&await offer(a,q))ui.notifications.info(q.title+" offered to "+questActorName(a)+".");break;
 case "acceptoffer":if(a&&row)await respond(a,row.id,true);break;
 case "acceptall":if(row)await acceptAllRecipients(row);break;
 case "acceptalltemplate":if(q)await acceptAllRecipients(q);break;
 case "declineoffer":if(a&&row)await respond(a,row.id,false);break;
 case "editissued":if(a&&row)await editQuest(row,{actor:a});break;
 case "completeone":if(a&&row)await completeRecipients(row,[a]);break;
 case "completeall":if(row)await completeRecipients(row,actorList());break;
 case "reset":if(a&&row)await removeCharacterQuest(a,row.id);break;
 case "partyprogress":if(row&&await foundry.applications.api.DialogV2.confirm({window:{title:"Apply Objective States to All Recipients"},content:"<p>Apply this character’s hidden, active and completed objective states to every current recipient of this quest?</p>"})){const states=new Map(row.objectives.map(o=>[o.id,objectiveState(o)]));for(const p of actorList())await serial(p,async()=>{const live=entries(p)[row.id];if(!currentRecipient(live))return;const objectives=live.objectives.map(o=>states.has(o.id)?withObjectiveState(o,states.get(o.id)):o);const patch=live.status==="offered"?{["flags."+ID+"."+FLAG+"."+row.id+".objectives"]:objectives}:questObjectivePatch(p,row.id,objectives);await p.update(patch);});}break;
 }}catch(err){catchUI(err);}finally{if(manager)paintManager();}});
 paintManager();
}

// Automatic offers are issued only by the active GM and persist in the quest log.
const advancementSync=new Set();
async function syncAdvancement(a){
 if(!isGM()||a?.type!=="character"||a.getFlag(ID,"draft")||advancementSync.has(a.uuid))return;
 advancementSync.add(a.uuid);
 try{
  for(const q of pendingAdvancementOffers(a.getFlag(ID,"professions")??{},advancementQuestRecords(a),catalog()))await offer(a,q);
 }finally{advancementSync.delete(a.uuid);}
}
function scanAdvancement(){if(!isGM())return;for(const a of actorList())syncAdvancement(a).catch(e=>console.warn(ID,"Profession advancement quest",e));}
Hooks.once("init",()=>game.settings.register(ID,CAT,{scope:"world",config:false,type:Object,default:{},onChange:()=>{if(manager?.root.isConnected)paintManager();if(game.ready){paintHUD();scheduleOffers();scanStaleTrackers();scanAdvancement();}}}));
Hooks.once("ready",async()=>{
 const m=game.modules.get(ID);Object.assign(m.api??={},{openQuestLog,openQuestManager});
 try{const uuid=localStorage.getItem(hudActorKey());hudActor=uuid?await byActor(uuid):null;}catch{}if(!hudActor?.isOwner||(game.user.isGM&&!hasTrackedQuest(hudActor)))hudActor=preferredActor();paintHUD();scheduleOffers();scanStaleTrackers();scanAdvancement();
 window.addEventListener("resize",clampQuestHUD);
});
Hooks.on("updateActor",(a,changes)=>{if(!questActorChange(changes))return;refresh(a);if(isGM())syncAdvancement(a).catch(e=>console.warn(ID,"Profession advancement quest",e));});
Hooks.on("updateToken",(t,changes)=>{if(tokenPositionOnly(changes))return;if(t.actor?.isOwner&&t.actor.type==="character"){refresh(t.actor);if(isGM())syncAdvancement(t.actor).catch(e=>console.warn(ID,"Profession advancement quest",e));}});
Hooks.on("canvasReady",()=>{if(!hudActor?.isOwner||(game.user.isGM&&!hasTrackedQuest(hudActor)))hudActor=preferredActor();paintHUD();scheduleOffers();scanStaleTrackers();scanAdvancement();});
Hooks.on("controlToken",(t,controlled)=>{if(controlled&&t.actor?.type==="character"&&t.actor.isOwner){if(!game.user.isGM||hasTrackedQuest(t.actor)||!hasTrackedQuest(hudActor))hudActor=game.user.isGM&&!hasTrackedQuest(t.actor)?preferredActor():t.actor;paintHUD();if(game.user.isGM&&manager?.root.isConnected){manager.progressActor=t.actor.uuid;manager.progressId=null;paintManager();}}scheduleOffers();});
Hooks.on("deleteActor",a=>{logs.get(a.uuid)?.root.remove();logs.delete(a.uuid);if(hudActor?.uuid===a.uuid){hudActor=null;paintHUD();}});

async function updateIssuedQuest(template,actors=actorList(),{includeCompleted=false}={}){for(const a of actors)await serial(a,async()=>{const old=entries(a)[template.id];if(!old||(!includeCompleted&&(!["active","offered"].includes(old.status)||questStatus(old)==="completed")))return;const states=new Map(old.objectives.map(o=>[o.id,objectiveState(o)]));const next={...old,...template,advancement:old.advancement??null,objectives:template.objectives.map(o=>withObjectiveState(o,states.get(o.id)??"hidden"))};if(["active","completed"].includes(old.status))next.status=objectivesComplete(next.objectives)?"completed":"active";await a.update({["flags."+ID+"."+FLAG+"."+template.id]:next,...(next.status==="completed"&&tracked(a)===template.id?{["flags."+ID+".trackedQuest"]:""}:{})});});}
async function completeRecipients(row,actors){if(!await foundry.applications.api.DialogV2.confirm({window:{title:"Complete Quest"},content:"<p>Complete "+esc(row.title)+" for the selected recipient(s)? Rewards remain manually awarded.</p>"}))return;for(const a of actors)await serial(a,async()=>{const old=entries(a)[row.id];if(!old||!["active","completed"].includes(old.status))return;await a.update({["flags."+ID+"."+FLAG+"."+row.id+".status"]:"completed",["flags."+ID+"."+FLAG+"."+row.id+".objectives"]:old.objectives.map(o=>withObjectiveState(o,"completed")),...(tracked(a)===row.id?{["flags."+ID+".trackedQuest"]:""}:{})});});}

/** Expedition integration: use the existing template/offer/objective machinery. */
export async function createExpeditionQuest(plan){
 gmOnly();const id=String(plan.id);if(catalog()[id])throw Error("Expedition quest already exists.");
 const row={id,type:"system",title:plan.name,description:plan.brief,summary:"Resolve the anomaly and submit the expedition report.",category:"S.I.D.E. Expedition",rewards:"Clearance rewards are awarded by the GM.",range:15,advancement:null,objectives:plan.objectives.map(o=>withObjectiveState({id:o.id,text:o.text},"hidden"))};
 await game.settings.set(ID,CAT,{...rawCatalog(),[id]:row});return row;
}
export async function issueExpeditionQuest(plan){
 gmOnly();const q=catalog()[plan.id];if(!q)throw Error("Expedition quest template is missing.");
 const recipients=[];for(const p of plan.party){const a=await byActor(p.uuid);if(a&&playerOwners(a).length&&!entries(a)[q.id])recipients.push(a);}
 if(!recipients.length){ui.notifications.info("No unissued player-owned expedition recipients.");return;}
 if(!await foundry.applications.api.DialogV2.confirm({window:{title:"Issue Expedition Quest"},content:"<p>Issue "+esc(q.title)+" to "+esc(recipients.map(questActorName).join(", "))+"?</p>"}))return;
 for(const a of recipients){await offer(a,q);for(const o of plan.objectives)if(plan.objectiveState[o.id]||plan.objectiveDiscovery?.[o.id]==="active")await serial(a,async()=>{const patch=sharedObjectivePatch(a,q.id,o.id,plan.objectiveState[o.id]?"completed":"active");if(patch)await a.update(patch);});}
 ui.notifications.info("Expedition quest offered.");
}
export async function updateExpeditionObjective(id,oid,value){gmOnly();return updateSharedObjective(id,oid,value);}
export function expeditionObjectiveProgress(id,oid){gmOnly();return sharedObjectiveProgress(actorList(),id,oid);}
