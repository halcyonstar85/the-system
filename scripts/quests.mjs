import {advancementOptions,advancementBinding,pendingAdvancementGate,pendingAdvancementOffers} from "./profession-advancement.mjs";
import {tileBounds} from "./map-geometry.mjs";
import {chooseMapPlacement} from "./map-placement.mjs";
import {registerWindow,raiseWindow,windowViewport} from "./window-manager.mjs";
const ID="the-system",FLAG="quests",CAT="questCatalog",CHANNEL="module."+ID;
const TYPES={dynamic:"Dynamic Quest",system:"System Quest",profession:"Profession Quest",class:"Class Quest",npc:"NPC Quest"};
const ART="modules/the-system/assets/quest-marker.svg";
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const uid=()=>foundry.utils.randomID();
const gmOnly=()=>{if(!game.user.isGM)throw Error("GM only.");};
// Normalize the read view only; do not rewrite existing quest records on open.
export function questRecords(raw){
 const records=raw&&typeof raw==="object"&&!Array.isArray(raw)?raw:{};
 return Object.fromEntries(Object.entries(records).filter(([id,q])=>id&&!id.startsWith("-=")&&q&&typeof q==="object"&&!Array.isArray(q)).map(([id,q])=>[id,{
  ...q,id,title:typeof q.title==="string"&&q.title.trim()?q.title:"Untitled Quest ("+id+")",
  objectives:Array.isArray(q.objectives)?q.objectives.filter(o=>o&&typeof o==="object"&&!Array.isArray(o)):[],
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
const actorList=()=>[...new Map([...game.actors,...(canvas?.scene?.tokens??[])].map(x=>x.documentName==="Token"?x.actor:x).filter(a=>a?.type==="character"&&a.uuid).map(a=>[a.uuid,a])).values()].sort(questActorOrder);
const owned=()=>actorList().filter(a=>a.isOwner);
export function controlledQuestActors(tokens){return [...new Map((tokens??[]).filter(t=>t.actor?.type==="character"&&t.actor.isOwner&&!t.document.hidden).map(t=>[t.actor.uuid,t.actor])).values()];}
const selectedQuestActors=()=>controlledQuestActors(canvas?.tokens?.controlled??[]);
export function questOfferRecipients(user,actors,selected){return user.isGM?[]:actors;}
export function eligibleQuestTrigger(t,{authority=false,gmControlled=false,gmMoved=false,playerOwned=false}={}){return !!(authority&&!t.hidden&&t.actor?.type==="character"&&(gmControlled||gmMoved||playerOwned));}
const byActor=async uuid=>{if(!uuid)return null;const a=await fromUuid(uuid);return a?.documentName==="Actor"&&a.type==="character"?a:null;};
const catchUI=e=>{console.error(ID,"Quests",e);ui.notifications.error(e.message??String(e));};
const options=(rows,value)=>rows.map(([k,v])=>'<option value="'+esc(k)+'" '+(k===value?"selected":"")+'>'+esc(v)+'</option>').join("");
const mandatory=q=>q?.type==="system"||q?.type==="profession"&&!!q.advancement;
const advancementLabel=q=>advancementBinding(q?.advancement)?.name??"";
const lines=s=>String(s??"").split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
const button=(action,label,extra="")=>'<button type="button" data-q-action="'+esc(action)+'" '+extra+'>'+esc(label)+'</button>';
const objectiveHTML=q=>'<ul class="ts-q-objectives">'+(q.objectives??[]).map(o=>'<li class="'+(o.done?"done":"")+'"><i class="fas fa-'+(o.done?"check":"circle")+'"></i><span>'+esc(o.text)+'</span></li>').join("")+'</ul>';
const details=q=>'<div class="ts-q-description">'+esc(q.description)+'</div>'+objectiveHTML(q)+(q.rewards?'<div class="ts-q-rewards"><small>REWARDS</small><p>'+esc(q.rewards)+'</p></div>':"");
export function questStatus(q){return q?.status==="active"&&q.objectives?.length&&q.objectives.every(o=>o.done)?"completed":q?.status;}
export function questDistance(a,b,grid,distance){const dx=Math.max(0,a.x-b.x-b.width,b.x-a.x-a.width),dy=Math.max(0,a.y-b.y-b.height,b.y-a.y-a.height);return Math.hypot(dx,dy)/grid*distance;}
const tokenRect=(t,scene)=>({x:Number(t.x),y:Number(t.y),width:Number(t.width)*(Number(scene.grid?.size)||100),height:Number(t.height)*(Number(scene.grid?.size)||100)});
const tileRect=t=>tileBounds(t)??{x:Number(t.x),y:Number(t.y),width:Number(t.width),height:Number(t.height)};
const inRange=(a,b,scene,r)=>questDistance(a,b,Number(scene.grid?.size)||100,Number(scene.grid?.distance)||5)<=r;
const actorTokens=(a,scene)=>[...scene.tokens].filter(t=>t.actor?.uuid===a.uuid&&!t.hidden);
const near=(a,b,scene,r)=>actorTokens(a,scene).some(t=>inRange(tokenRect(t,scene),b,scene,r));
const queues=new Map();
function serial(a,fn){const key=a.uuid,prior=queues.get(key)??Promise.resolve();const next=prior.catch(()=>{}).then(fn);queues.set(key,next);next.finally(()=>{if(queues.get(key)===next)queues.delete(key);}).catch(()=>{});return next;}
async function offer(a,template,giver=null){
 if(!game.user.isGM)throw Error("GM only.");
 return serial(a,async()=>{if(entries(a)[template.id])return false;
 if(template.advancement){
  const b=advancementBinding(template.advancement),state=a.getFlag(ID,"professions")??{};
  if(!b||!state.learned?.[b.profession])return false;
  const gate=pendingAdvancementGate(b.profession,state.learned[b.profession].xp,entries(a));
  if(!gate||gate.rank!==b.rank||!pendingAdvancementOffers(state,entries(a),{[template.id]:template}).length)return false;
 }
 const q={...foundry.utils.deepClone(template),giver:giver?{name:giver.name,img:giver.img}:null,status:"offered",objectives:template.objectives.map(o=>({...o,done:false})),offeredAt:Date.now()};
 await a.setFlag(ID,FLAG+"."+q.id,q);scheduleOffers();return true;});
}
async function respond(a,id,accept){
 if(!a.isOwner)throw Error("You do not own this character.");
 return serial(a,async()=>{const q=entries(a)[id];if(q?.status!=="offered")return;
 if(mandatory(q)&&!accept)throw Error("A mandatory quest cannot be declined.");
 await a.update({["flags."+ID+"."+FLAG+"."+id+".status"]:accept?"active":"declined",...(accept&&!tracked(a)?{["flags."+ID+".trackedQuest"]:id}:{})});});
}
async function setTracked(a,id){if(!a.isOwner)throw Error("Not your character.");if(id&&questStatus(entries(a)[id])!=="active")throw Error("Only active quests can be tracked.");await a.setFlag(ID,"trackedQuest",id);}

// A persistent offered flag doubles as the reconnect-safe notification queue.
let currentOffer=null,offerQueued=false;
const logs=new Map(),hudActorKey=()=>ID+":quest-hud-actor:"+game.world.id+":"+game.user.id;
let hud=null,hudActor=null,manager=null;
function presentOffers(explicitActor=null,explicitId=null){
 if(currentOffer?.root.isConnected)return;
 for(const a of explicitActor?[explicitActor]:questOfferRecipients(game.user,owned(),[])){
  const q=explicitId?entries(a)[explicitId]:Object.values(entries(a)).find(q=>q.status==="offered");if(q?.status!=="offered")continue;
  const root=document.createElement("dialog");root.className="ts-q-offer ccs-skin-dialog";root.setAttribute("aria-label",q.title);
  root.innerHTML='<header><small>THE SYSTEM // '+esc(TYPES[q.type]).toUpperCase()+'</small><h2>'+esc(q.title)+'</h2><div>'+esc(a.name)+'</div></header>'+(q.giver?'<div class="ts-q-giver"><img src="'+esc(q.giver.img||"icons/svg/mystery-man.svg")+'" alt=""><div><small>QUEST GIVER</small><b>'+esc(q.giver.name)+'</b></div></div>':"")+'<main>'+details(q)+'</main><footer>'+button("accept",mandatory(q)?"Confirm":"Accept Quest")+(mandatory(q)?"":button("decline","Decline"))+'</footer>';
  currentOffer={root,actor:a,id:q.id};document.body.append(root);root.addEventListener("cancel",e=>e.preventDefault());
  root.addEventListener("click",async e=>{const b=e.target.closest("[data-q-action]");if(!b||b.disabled)return;for(const x of root.querySelectorAll("button"))x.disabled=true;try{await respond(a,q.id,b.dataset.qAction==="accept");if(currentOffer?.root===root)closeOffer();scheduleOffers();}catch(err){catchUI(err);for(const x of root.querySelectorAll("button"))x.disabled=false;}});
  root.showModal();return;
 }
}
function closeOffer(){const o=currentOffer;currentOffer=null;if(o){o.root.close();o.root.remove();}}
function scheduleOffers(){if(offerQueued)return;offerQueued=true;queueMicrotask(()=>{offerQueued=false;if(currentOffer&&(entries(currentOffer.actor)[currentOffer.id]?.status!=="offered"))closeOffer();presentOffers();});}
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
export function questRemovalPatch(a,id){return {["flags."+ID+"."+FLAG+".-="+id]:null,...(tracked(a)===id?{["flags."+ID+".trackedQuest"]:""}:{})};}
async function removeCharacterQuest(a,id){
 gmOnly();if(!a||!id||!Object.hasOwn(entries(a),id))return false;
 const q=entries(a)[id];
 if(!await foundry.applications.api.DialogV2.confirm({window:{title:"Delete Character Quest"},content:"<p>Delete "+esc(q?.title??id)+" from "+esc(a.name)+"? All objective progress for this character will be removed. The quest template and other characters' quests will remain. The quest may be offered again.</p>"}))return false;
 return serial(a,async()=>{if(!Object.hasOwn(entries(a),id))return false;await a.update(questRemovalPatch(a,id));refresh(a);return true;});
}
function paintLog(a){
 const w=logs.get(a.uuid);if(!w?.root.isConnected)return;
 const active=Object.entries(entries(a)).filter(([,q])=>q&&["active","completed"].includes(q.status)).map(([id,q])=>({...q,id}));const ordered=active.sort((x,y)=>(questStatus(x)==="completed")-(questStatus(y)==="completed")||String(x.title??x.id).localeCompare(String(y.title??y.id)));
 if(!ordered.some(q=>q.id===w.selected))w.selected=ordered[0]?.id;const q=entries(a)[w.selected];
 w.root.querySelector(".ts-q-body").innerHTML='<small class="ts-q-kicker">'+esc(a.name)+'</small><div class="ts-q-log-layout"><nav>'+ordered.map(q=>'<button data-q-action="select" data-id="'+esc(q.id)+'" class="'+(q.id===w.selected?"selected":"")+'"><small>'+esc(TYPES[q.type])+(questStatus(q)==="completed"?" · COMPLETE":"")+'</small><b>'+esc(q.title)+'</b>'+(tracked(a)===q.id&&questStatus(q)==="active"?'<small>TRACKING</small>':"")+'</button>').join("")+'</nav><article>'+(q?'<small>'+esc(TYPES[q.type])+'</small><h2>'+esc(q.title)+'</h2>'+details(q)+(questStatus(q)==="active"?button("track",tracked(a)===q.id?"Stop Tracking":"Track Quest"):'<p class="ts-q-completed">QUEST COMPLETE</p>'+(tracked(a)===q.id?button("track","Stop Tracking"):""))+(game.user.isGM?'<div class="ts-q-tools">'+button("deletequest","Delete Quest",'class="ts-q-delete" title="GM only: remove this quest from the character"')+'</div>':""):'<p>No accepted quests.</p>')+'</article></div>';
}
export function openQuestLog(a){
 if(!a?.isOwner||a.type!=="character")return;
 const existing=logs.get(a.uuid);if(existing?.root.isConnected){raiseWindow(existing.root);return;}
 const root=windowShell("◆ QUEST LOG","ts-q-log",()=>logs.delete(a.uuid),a),w={root,selected:tracked(a)};logs.set(a.uuid,w);
 root.addEventListener("click",async e=>{const b=e.target.closest("[data-q-action]");if(!b||b.disabled)return;try{if(b.dataset.qAction==="deletequest"){gmOnly();b.disabled=true;try{await removeCharacterQuest(a,w.selected);}finally{if(b.isConnected)b.disabled=false;}paintLog(a);}else if(b.dataset.qAction==="select"){w.selected=b.dataset.id;paintLog(a);}else if(b.dataset.qAction==="track"){const id=tracked(a)===w.selected?"":w.selected;await setTracked(a,id);hudActor=a;try{localStorage.setItem(hudActorKey(),a.uuid);}catch{}paintHUD();}}catch(err){catchUI(err);}});
 paintLog(a);
}
function preferredActor(){const selected=(canvas?.tokens?.controlled??[]).map(t=>t.actor).find(a=>a?.type==="character"&&a.isOwner);if(selected)return selected;return game.user.character?.isOwner?game.user.character:owned().find(a=>tracked(a));}
function paintHUD(){
 if(!hudActor?.isOwner)hudActor=preferredActor();const a=hudActor,q=entries(a)[tracked(a)];
 if(!q||!["active","completed"].includes(questStatus(q))){hud?.remove();hud=null;return;}
 if(!hud?.isConnected){
 hud=document.createElement("aside");hud.className="ts-q-hud";hud.setAttribute("aria-label","Tracked quest");hud.style.left=Math.max(0,innerWidth-550)+"px";hud.style.top="105px";
 const header=document.createElement("header");header.textContent="QUEST OBJECTIVES";hud.append(header,document.createElement("div"));document.body.append(hud);
 const key=ID+":quest-hud-position:"+game.world.id+":"+game.user.id;try{const p=JSON.parse(localStorage.getItem(key)||"null");if(Number.isFinite(p?.left)&&Number.isFinite(p?.top)){hud.style.left=Math.max(0,Math.min(innerWidth-hud.offsetWidth,p.left))+"px";hud.style.top=Math.max(0,Math.min(innerHeight-60,p.top))+"px";}}catch{}
 drag(hud,header,()=>{try{const r=hud.getBoundingClientRect();localStorage.setItem(key,JSON.stringify({left:r.left,top:r.top}));}catch{}});
 header.title="Drag to move objectives";header.addEventListener("dblclick",()=>openQuestLog(hudActor));
 }
 hud.lastElementChild.innerHTML='<h3>'+esc(q.title)+'</h3>'+(q.summary?'<p>'+esc(q.summary)+'</p>':"")+objectiveHTML(q);
}
function refresh(a){if(a?.type!=="character")return;paintLog(a);if(hudActor?.uuid===a.uuid)hudActor=a;else if(!hudActor||!tracked(hudActor))hudActor=preferredActor();paintHUD();scheduleOffers();if(manager?.root.isConnected&&manager.progressActor===a.uuid)paintManager();}

// GM quest catalog and authoring. A quest ID is stable; issued snapshots are not overwritten.
async function editQuest(q=null){
 gmOnly();const initial=q??{id:uid(),type:"dynamic",title:"",description:"",summary:"",rewards:"",objectives:[],range:15,category:"",advancement:null};
 const result=await foundry.applications.api.DialogV2.wait({window:{title:q?"Edit Quest":"Create Quest"},position:{width:560},content:'<div class="ts-q-editor"><label>Quest type<select name="type">'+options(Object.entries(TYPES),initial.type)+'</select></label><label>Title<input required name="title" value="'+esc(initial.title)+'"></label><label>Class / profession label (optional)<input name="category" value="'+esc(initial.category)+'"></label><label>Profession advancement milestone (Profession Quest only)<select name="advancement">'+options([["","None — ordinary quest"],...advancementOptions().map(g=>[g.key,g.name])],advancementBinding(initial.advancement)?.key??"")+'</select></label><p class="ts-q-kicker">Advancement quests are automatically offered at the rank boundary. Completion unlocks further PXP.</p><label>Quest description<textarea name="description" rows="4">'+esc(initial.description)+'</textarea></label><label>Short tracker details<textarea name="summary" rows="2">'+esc(initial.summary)+'</textarea></label><label>Objectives (one per line)<textarea name="objectives" rows="5">'+esc(initial.objectives.map(o=>o.text).join("\n"))+'</textarea></label><label>Reward details (GM awards manually)<textarea name="rewards" rows="2">'+esc(initial.rewards)+'</textarea></label><label>Trigger / interaction radius (scene distance units)<input type="number" min="0" max="10000" name="range" value="'+esc(initial.range??15)+'"></label></div>',buttons:[{action:"save",label:"Save Quest",callback:(_e,b)=>{const f=b.form.elements,title=f.title.value.trim(),objectives=lines(f.objectives.value),range=Number(f.range.value);if(!title||!objectives.length||!Number.isFinite(range)||range<0)throw Error("Enter a title, at least one objective, and a nonnegative radius.");const binding=advancementBinding(f.advancement.value);
 if(binding&&f.type.value!=="profession")throw Error("Advancement milestones require the Profession Quest type.");
 if(binding&&Object.values(catalog()).some(other=>other.id!==initial.id&&advancementBinding(other.advancement)?.key===binding.key))throw Error("That profession milestone already has an advancement quest.");
 const before=advancementBinding(initial.advancement)?.key??"",after=binding?.key??"";
 if(before!==after&&actorList().some(a=>entries(a)[initial.id]))throw Error("This quest has already been issued. Create a new quest to change its advancement milestone.");
 return {id:initial.id,type:f.type.value,title,advancement:binding?{profession:binding.profession,rank:binding.rank}:null,category:f.category.value.trim(),description:f.description.value.trim(),summary:f.summary.value.trim(),rewards:f.rewards.value.trim(),range,objectives:objectives.map((text,i)=>({id:initial.objectives.find(o=>o.text===text)?.id??uid(),text}))};}},{action:"cancel",label:"Cancel",callback:()=>null}],close:()=>null});
 if(!result)return null;await game.settings.set(ID,CAT,{...rawCatalog(),[result.id]:result});if(q)await updateIssuedQuest(result);return result;
}
export const canPlaceQuestTile=q=>!!q?.id&&Object.hasOwn(TYPES,q.type);
async function pickQuest(){const qs=Object.values(catalog()).filter(canPlaceQuestTile).sort(questRecordOrder);if(!qs.length){ui.notifications.info("Create a quest in Quest Manager first.");return null;}const id=await foundry.applications.api.DialogV2.wait({window:{title:"Select Quest"},content:'<label>Quest <select name="quest">'+options(qs.map(q=>[q.id,(TYPES[q.type]??"Unknown Quest Type")+" · "+q.title]))+'</select></label>',buttons:[{action:"select",label:"Select",callback:(_e,b)=>b.form.elements.quest.value},{action:"cancel",label:"Cancel",callback:()=>null}],close:()=>null});return catalog()[id]??null;}
export async function placeQuestTile(q=null){
 gmOnly();q=q??await pickQuest();if(!canPlaceQuestTile(q))return;
 const scene=canvas.scene;if(!scene)throw Error("Open a scene first.");const size=Number(scene.grid?.size)||100;
 const root=manager?.root,previousVisibility=root?.style.visibility;let p;
 if(root?.isConnected)root.style.visibility="hidden";
 try{p=await chooseMapPlacement(scene,{width:size,height:size,src:ART,name:q.title,hidden:true});}finally{if(root?.isConnected)root.style.visibility=previousVisibility;}
 if(!p)return;if(canvas.scene?.id!==scene.id)throw Error("Scene changed.");
 await scene.createEmbeddedDocuments("Tile",[{...p,width:size,height:size,hidden:true,texture:{src:ART},flags:{[ID]:{questTrigger:{id:q.id}}}}]);ui.notifications.info("Hidden quest trigger placed.");
}
async function assignNPC(q){
 gmOnly();if(q.type!=="npc")throw Error("Select an NPC Quest.");
 const tokens=(canvas?.tokens?.controlled??[]).filter(t=>t.actor?.type==="npc");if(tokens.length!==1)throw Error("Select exactly one NPC token on the map first.");
 const t=tokens[0].document,ids=t.getFlag(ID,"questGiver")??[];if(!ids.includes(q.id))await t.setFlag(ID,"questGiver",[...ids,q.id]);ui.notifications.info(t.name+" now offers "+q.title+".");
}
function partyActors(){
 let folder;try{folder=game.settings.get(ID,"partyFolder");}catch{}
 const inParty=a=>{let f=a.folder;const seen=new Set();while(f&&!seen.has(f.id)){if(f.id===folder)return true;seen.add(f.id);f=f.folder??f.parent;if(typeof f==="string")f=game.folders.get(f);}return false;};
 const all=actorList();if(folder){const list=all.filter(a=>inParty(a)&&playerOwners(a).length);if(list.length)return list;}
 const assigned=new Set([...game.users].filter(u=>!u.isGM&&u.character).map(u=>u.character.uuid));const onScene=new Set([...canvas?.scene?.tokens??[]].map(t=>t.actor?.uuid));
 const list=all.filter(a=>playerOwners(a).length&&(assigned.has(a.uuid)||onScene.has(a.uuid)));return list.length?list:all.filter(a=>playerOwners(a).length);
}
async function pushQuest(q){
 gmOnly();
 const all=actorList().filter(a=>playerOwners(a).length),party=new Set(partyActors().map(a=>a.uuid));if(!all.length)throw Error("No player-owned characters.");
 const ids=await foundry.applications.api.DialogV2.wait({window:{title:"Issue "+q.title},position:{width:440},content:'<p>'+ (q.type==="system"?"System quests are mandatory. Current party members are preselected.":"Select the individual recipient characters.")+'</p><div class="ts-q-targets">'+all.map(a=>'<label><input type="checkbox" name="recipients" value="'+esc(a.uuid)+'" '+(q.type==="system"&&party.has(a.uuid)?"checked":"")+'>'+esc(a.name)+'</label>').join("")+'</div>',buttons:[{action:"send",label:"Issue Quest",callback:(_e,b)=>[...b.form.querySelectorAll("[name=recipients]:checked")].map(i=>i.value)},{action:"cancel",label:"Cancel",callback:()=>null}],close:()=>null});
 if(!ids?.length)return;let count=0;for(const id of ids){const a=await byActor(id);if(a&&await offer(a,q))count++;}ui.notifications.info(q.title+" offered to "+count+" character(s). Existing quests were not duplicated.");
}
function paintManager(){
 const w=manager;if(!w?.root.isConnected)return;
 const qs=Object.values(catalog()).sort(questRecordOrder);if(!qs.some(q=>q.id===w.id))w.id=qs[0]?.id;const q=catalog()[w.id],actors=actorList();if(!actors.some(a=>a.uuid===w.progressActor))w.progressActor=actors[0]?.uuid;const a=actors.find(a=>a.uuid===w.progressActor);
 const rows=a?Object.entries(entries(a)).map(([id,q])=>({...q,id,title:q?.title??id,objectives:Array.isArray(q?.objectives)?q.objectives:[]})):[];const row=rows.find(v=>v.id===w.progressId)??rows[0];w.progressId=row?.id;
 w.root.querySelector(".ts-q-body").innerHTML='<div class="ts-q-manager-grid"><section><small class="ts-q-kicker">QUEST TEMPLATES</small><select data-q-field="template">'+options(qs.map(q=>[q.id,(TYPES[q.type]??"Unknown Quest Type")+" · "+q.title]),w.id)+'</select><div class="ts-q-tools">'+button("new","Create Quest")+(q?button("edit","Edit Quest")+button("delete","Delete Template"):"")+'</div>'+(q?'<h3>'+esc(q.title)+'</h3><small>'+esc(TYPES[q.type])+(q.category?" · "+esc(q.category):"")+(q.advancement?" · "+esc(advancementLabel(q)):"")+'</small>'+details(q)+'<div class="ts-q-tools">'+(button("push","Issue Quest")+button("offerselected","Offer to "+(a?questActorName(a):"Selected Character"),!a||Object.hasOwn(entries(a),q.id)?"disabled":"title=\"Select a character token or choose a character on the right\"")+(q.type==="npc"?button("npc","Assign to Selected NPC")+button("removenpc","Remove from Selected NPC"):""))+button("place","Place Quest Tile")+'</div>':'<p>Create a quest to begin.</p>')+'</section><section><small class="ts-q-kicker">CHARACTER QUEST PROGRESS</small><select data-q-field="actor">'+options(actors.map(a=>[a.uuid,questActorName(a)]),w.progressActor)+'</select><select data-q-field="issued">'+options(rows.map(r=>[r.id,r.title+" · "+questStatus(r)]),row?.id)+'</select>'+(row?'<h3>'+esc(row.title)+'</h3><small>'+esc(questStatus(row))+'</small><div class="ts-q-progress">'+row.objectives.map(o=>'<label><input type="checkbox" data-q-objective="'+esc(o.id)+'" '+(o.done?"checked":"")+' '+(!["active","completed"].includes(row.status)?"disabled":"")+'><span>'+esc(o.text)+'</span></label>').join("")+'</div>'+(row.status==="offered"?button("reviewoffer","Review / Respond to Offer"):"")+button("editissued","Edit Quest & Objectives")+button("completeone","Complete Character Quest")+button("completeall","Complete for All Recipients")+button("reset","Delete / Reset Character Quest"):'<p>No offered or accepted quests for this character.</p>')+'<div class="ts-q-tools">'+(row&&["active","completed"].includes(row.status)?button("partyprogress","Apply Objective States to Party"):"")+'</div></section></div>';
}
async function updateObjective(a,id,oid,value){
 gmOnly();return serial(a,async()=>{const q=entries(a)[id];if(!q||!["active","completed"].includes(q.status))return;
 const objectives=q.objectives.map(o=>o.id===oid?{...o,done:!!value}:o);await a.update({["flags."+ID+"."+FLAG+"."+id+".objectives"]:objectives});});
}
export function openQuestManager(a=null){
 gmOnly();if(manager?.root.isConnected){if(a)manager.progressActor=a.uuid;paintManager();raiseWindow(manager.root);return;}
 const root=windowShell("◆ QUEST MANAGER","ts-q-manager",()=>manager=null);manager={root,progressActor:a?.uuid};
 root.addEventListener("change",async e=>{const f=e.target.dataset.qField;try{if(f){if(f==="template")manager.id=e.target.value;else if(f==="actor"){manager.progressActor=e.target.value;manager.progressId=null;}else if(f==="issued")manager.progressId=e.target.value;paintManager();}else if(e.target.dataset.qObjective){const a=await byActor(manager.progressActor);if(a)await updateObjective(a,manager.progressId,e.target.dataset.qObjective,e.target.checked);}}catch(err){catchUI(err);paintManager();}});
 root.addEventListener("click",async e=>{const b=e.target.closest("[data-q-action]");if(!b||b.disabled||b.dataset.qAction==="close")return;b.disabled=true;try{const q=catalog()[manager.id],a=await byActor(manager.progressActor),row=entries(a)[manager.progressId];switch(b.dataset.qAction){
 case "new":{const r=await editQuest();if(r)manager.id=r.id;break;}
 case "edit":{const r=await editQuest(q);if(r)manager.id=r.id;break;}
 case "delete":if(q&&await foundry.applications.api.DialogV2.confirm({window:{title:"Delete Quest Template"},content:"<p>Remove "+esc(q.title)+" from the catalog? Existing character quests remain.</p>"})){const next={...rawCatalog()};delete next[q.id];await game.settings.set(ID,CAT,next);}break;
 case "place":await placeQuestTile(q);break;
 case "npc":await assignNPC(q);break;
 case "removenpc":{const t=(canvas?.tokens?.controlled??[]).find(t=>t.actor?.type==="npc")?.document;if(!t)throw Error("Select an NPC token.");await t.setFlag(ID,"questGiver",(t.getFlag(ID,"questGiver")??[]).filter(id=>id!==q.id));break;}
 case "push":await pushQuest(q);break;
 case "offerselected":if(a&&q&&await offer(a,q))ui.notifications.info(q.title+" offered to "+questActorName(a)+".");break;
 case "reviewoffer":if(a&&row?.status==="offered")presentOffers(a,row.id);break;
 case "editissued":if(row){const result=await editQuest(catalog()[row.id]??row);if(result)manager.id=result.id;}break;
 case "completeone":if(a&&row)await completeRecipients(row,[a]);break;
 case "completeall":if(row)await completeRecipients(row,actorList());break;
 case "reset":if(a&&row)await removeCharacterQuest(a,row.id);break;
 case "partyprogress":if(row&&await foundry.applications.api.DialogV2.confirm({window:{title:"Apply Party Progress"},content:"<p>Apply these objective states to every current party character with this accepted quest?</p>"})){for(const p of partyActors()){const other=entries(p)[row.id];if(other?.status==="active"){const states=new Map(row.objectives.map(o=>[o.id,o.done]));await serial(p,()=>p.update({["flags."+ID+"."+FLAG+"."+row.id+".objectives"]:other.objectives.map(o=>({...o,done:states.has(o.id)?states.get(o.id):o.done}))}));}}}break;
 }}catch(err){catchUI(err);}finally{if(manager)paintManager();}});
 paintManager();
}

// Hidden tile proximity: evaluated only by the primary GM, on movement/create, not every frame.
async function checkToken(t,{gmMoved=false}={}){
 const gmControlled=(canvas?.tokens?.controlled??[]).some(token=>token.document?.uuid===t.uuid);
 if(!eligibleQuestTrigger(t,{authority:isGM(),gmControlled,gmMoved,playerOwned:t.actor?.type==="character"&&playerOwners(t.actor).length>0}))return;
 const scene=t.parent;if(scene?.documentName!=="Scene")return;const definitions=catalog(),a=t.actor;
 for(const tile of scene.tiles){const id=tile.getFlag(ID,"questTrigger")?.id,q=definitions[id];if(!canPlaceQuestTile(q)||Object.hasOwn(entries(a),id))continue;if(inRange(tokenRect(t,scene),tileRect(tile),scene,q.range))await offer(a,q);}
}
// NPC interaction shares the existing map hit dispatcher so other interactions are untouched.
export function hitQuestGiver(a,point){
 const scene=canvas?.scene;if(!scene)return null;
 for(const t of canvas.tokens?.placeables??[]){const doc=t.document;if(doc.hidden||t.visible===false||t.actor?.type!=="npc")continue;const ids=doc.getFlag(ID,"questGiver")??[];if(!ids.length)continue;
 const r=tokenRect(doc,scene);if(point.x<r.x||point.x>r.x+r.width||point.y<r.y||point.y>r.y+r.height)continue;
 if(!game.user.isGM&&canvas.visibility?.tokenVision&&!canvas.visibility.testVisibility(point,{tolerance:2}))continue;
 if(!ids.some(id=>catalog()[id]?.type==="npc"&&!entries(a)[id]))continue;return {id:"quest:"+doc.id,profession:"questGiver",tokenUuid:doc.uuid};
 }return null;
}
async function npcOffer(a,t,user){
 if(!isGM()||!user?.active||!a?.testUserPermission(user,"OWNER")||!t||t.hidden||t.actor?.type!=="npc")return;
 const scene=t.parent,definitions=catalog();for(const id of t.getFlag(ID,"questGiver")??[]){const q=definitions[id];if(q?.type==="npc"&&!entries(a)[id]&&near(a,tokenRect(t,scene),scene,q.range))await offer(a,q,{name:t.name,img:t.actor.img});}
}
export async function interactQuestGiver(a,node){
 const t=await fromUuid(node.tokenUuid);if(!t||!a.isOwner)return;const g=primaryGM();if(!g)throw Error("A GM must be online to offer quests.");
 const available=(t.getFlag(ID,"questGiver")??[]).map(id=>catalog()[id]).filter(q=>q?.type==="npc"&&!entries(a)[q.id]);if(!available.some(q=>near(a,tokenRect(t,t.parent),t.parent,q.range)))throw Error("Move closer to the quest giver.");
 if(game.user.id===g.id)await npcOffer(a,t,game.user);else game.socket.emit(CHANNEL,{type:"questNPCRequest",actor:a.uuid,token:t.uuid,user:game.user.id});
}
// Automatic offers are issued only by the active GM and persist in the quest log.
const advancementSync=new Set();
async function syncAdvancement(a){
 if(!isGM()||a?.type!=="character"||a.getFlag(ID,"draft")||advancementSync.has(a.uuid))return;
 advancementSync.add(a.uuid);
 try{
  for(const q of pendingAdvancementOffers(a.getFlag(ID,"professions")??{},entries(a),catalog()))await offer(a,q);
 }finally{advancementSync.delete(a.uuid);}
}
function scanAdvancement(){if(!isGM())return;for(const a of actorList())syncAdvancement(a).catch(e=>console.warn(ID,"Profession advancement quest",e));}
Hooks.once("init",()=>game.settings.register(ID,CAT,{scope:"world",config:false,type:Object,default:{},onChange:()=>{if(manager?.root.isConnected)paintManager();if(game.ready)scanAdvancement();}}));
Hooks.once("ready",async()=>{
 const m=game.modules.get(ID);Object.assign(m.api??={},{openQuestLog,openQuestManager,placeQuestTile});
 game.socket.on(CHANNEL,async msg=>{if(!isGM())return;try{if(msg?.type==="questNPCRequest")await npcOffer(await byActor(msg.actor),await fromUuid(msg.token),game.users.get(msg.user));}catch(err){console.error(ID,"Quest request",err);}});
 try{const uuid=localStorage.getItem(hudActorKey());hudActor=uuid?await byActor(uuid):null;}catch{}if(!hudActor?.isOwner)hudActor=preferredActor();paintHUD();scheduleOffers();scanAdvancement();
});
Hooks.on("updateActor",a=>{refresh(a);if(isGM())syncAdvancement(a).catch(e=>console.warn(ID,"Profession advancement quest",e));});
Hooks.on("updateToken",(t,change,_options,userId)=>{if("x"in change||"y"in change||"hidden"in change)checkToken(t,{gmMoved:!!game.users.get(userId)?.isGM}).catch(catchUI);if(t.actor?.isOwner&&t.actor.type==="character"){refresh(t.actor);if(isGM())syncAdvancement(t.actor).catch(e=>console.warn(ID,"Profession advancement quest",e));}});
Hooks.on("createToken",t=>checkToken(t).catch(catchUI));
Hooks.on("createTile",t=>{if(isGM()&&t.getFlag(ID,"questTrigger"))for(const token of t.parent?.tokens??[])checkToken(token).catch(catchUI);});
Hooks.on("canvasReady",()=>{if(isGM())for(const t of canvas.scene?.tokens??[])checkToken(t).catch(catchUI);if(!hudActor?.isOwner)hudActor=preferredActor();paintHUD();scheduleOffers();scanAdvancement();});
Hooks.on("controlToken",(t,controlled)=>{if(controlled&&t.actor?.type==="character"&&t.actor.isOwner){hudActor=t.actor;paintHUD();if(game.user.isGM&&manager?.root.isConnected){manager.progressActor=t.actor.uuid;manager.progressId=null;paintManager();}}scheduleOffers();});
Hooks.on("deleteActor",a=>{logs.get(a.uuid)?.root.remove();logs.delete(a.uuid);if(hudActor?.uuid===a.uuid){hudActor=null;paintHUD();}});

async function updateIssuedQuest(template){for(const a of actorList())await serial(a,async()=>{const old=entries(a)[template.id];if(!old||!["active","offered"].includes(old.status)||questStatus(old)==="completed")return;const states=new Map(old.objectives.map(o=>[o.id,o.done]));const next={...old,...template,advancement:old.advancement??null,objectives:template.objectives.map(o=>({...o,done:!!states.get(o.id)}))};await a.setFlag(ID,FLAG+"."+template.id,next);});}
async function completeRecipients(row,actors){if(!await foundry.applications.api.DialogV2.confirm({window:{title:"Complete Quest"},content:"<p>Complete "+esc(row.title)+" for the selected recipient(s)? Rewards remain manually awarded.</p>"}))return;for(const a of actors)await serial(a,async()=>{const old=entries(a)[row.id];if(!old||!["active","completed"].includes(old.status))return;await a.update({["flags."+ID+"."+FLAG+"."+row.id+".status"]:"completed",["flags."+ID+"."+FLAG+"."+row.id+".objectives"]:old.objectives.map(o=>({...o,done:true})),...(tracked(a)===row.id?{["flags."+ID+".trackedQuest"]:""}:{})});});}
