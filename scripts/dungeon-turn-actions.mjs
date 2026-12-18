import {DUNGEON_ACTIONS,dungeonSkill,advanceRestStreak,actionKey,turnEntry,changeTurnEntry,spendTurnEntry,roomAtPoint,tokenOrigin} from "./dungeon-turn-rules.mjs";
import {createResourceQueue} from "./shared-resource-uses.mjs";
import {registerWindow,windowViewport,clampWindowPosition} from "./window-manager.mjs";
const ID="the-system",FLAG="dungeonTurnActions",REQUEST="dungeonTurnRequest",CHANNEL="module.the-system";
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const serialize=createResourceQueue(),clientQueue=createResourceQueue(),advancing=new Set(),requests=new Map();
const gm=()=>game.users.activeGM??game.users.find(u=>u.active&&u.isGM);
const authority=()=>game.user.id===gm()?.id;
const state=scene=>scene?.getFlag(ID,FLAG)??{};
export function dungeonPlan(scene){return game.journal.get(scene?.getFlag(ID,"expeditionJournal"))?.getFlag(ID,"expedition")??null;}
function activePlan(scene){const p=dungeonPlan(scene);return p?.sceneId===scene?.id&&["active","cleared"].includes(p.status)?p:null;}
export function dungeonTurnNumber(scene){
 const p=activePlan(scene);
 if(p)return Number(p.turn??0);
 if(game.user.isGM)return null;
 const s=state(scene);return s.open&&s.journalId===scene?.getFlag(ID,"expeditionJournal")?Number(s.turn):null;
}
function inCombat(scene){return game.combats?.some(c=>c.started&&(c.scene?.id??c.scene)===scene?.id);}
function eligible(scene,p=null){
 const configured=new Set((p?.party??[]).map(x=>x.uuid)),seen=new Set(),rows=[];
 for(const t of scene?.tokens??[]){
  const a=t.actor;if(t.hidden||a?.type!=="character"||a.getFlag(ID,"draft")||Number(a.system?.attributes?.hp?.value??1)<=0||seen.has(a.uuid))continue;
  if(![...game.users].some(u=>!u.isGM&&a.testUserPermission(u,"OWNER"))&&!configured.has(a.uuid)&&!configured.has("Actor."+t.actorId))continue;
  seen.add(a.uuid);rows.push(t);
 }
 return rows;
}
function entry(scene,t,turn,journalId){
 return turnEntry(state(scene),t.actor.uuid,turn,journalId,scene.getFlag(ID,"foragingTurns")?.[actionKey(t.actor.uuid)]);
}
export function dungeonReadyRows(scene,p=activePlan(scene)){
 const turn=p?Number(p.turn??0):dungeonTurnNumber(scene),journalId=scene?.getFlag(ID,"expeditionJournal");
 if(turn===null||!journalId)return [];
 return eligible(scene,p).map(t=>({token:t,actor:t.actor,record:entry(scene,t,turn,journalId)}));
}
const busy=(a,scene)=>!!game.modules.get(ID)?.api?.dungeonGatherBusy?.(a,scene);
async function writeEntry(scene,a,r){await scene.update({["flags."+ID+"."+FLAG+".entries."+actionKey(a.uuid)]:{searchMessage:null,searchRoom:null,searchElevation:null,...r}});}
async function syncUnlocked(scene){
 if(!authority()||!scene?.getFlag(ID,"expeditionJournal")||advancing.has(scene.id))return;
 const p=activePlan(scene),s=state(scene),journalId=scene.getFlag(ID,"expeditionJournal"),turn=Number(p?.turn??dungeonPlan(scene)?.turn??0),open=!!p;
 if(s.journalId===journalId&&s.turn===turn&&s.open===open&&!s.locked)return;
 const prefix="flags."+ID+"."+FLAG+".";
 await scene.update({[prefix+"journalId"]:journalId,[prefix+"turn"]:turn,[prefix+"open"]:open,[prefix+"locked"]:false});
}
export function syncDungeonTurn(scene){if(!scene||!authority())return Promise.resolve();return serialize(scene.id,()=>syncUnlocked(scene));}
function assertOpen(scene,p,expected){
 if(!authority()||!p||Number(p.turn??0)!==expected||advancing.has(scene.id)||inCombat(scene))throw Error("This dungeon turn is no longer accepting actions.");
}
function searchMessage(scene,t,turn,messageId,authorId=null,skill="nat"){
 const m=messageId?game.messages.get(messageId):null,tag=m?.getFlag(ID,"dungeonNatureCheck"),author=m?.author?.id??m?.user?.id??m?.author??m?.user;
 if(!m||!tag||tag.sceneId!==scene.id||tag.journalId!==scene.getFlag(ID,"expeditionJournal")||tag.turn!==turn||tag.actor!==t.actor.uuid||tag.tokenId!==t.id||(authorId&&author!==authorId)||m.type!=="check"||m.system?.skill!==skill||!Number.isFinite(m.rolls?.[0]?.total))return null;
 return m;
}
async function rollDungeonSkill(scene,t,turn,action){
 const skill=dungeonSkill(action),ability=skill==="prc"?"wis":"int";
 const id=foundry.utils.randomID(24),tag={id,sceneId:scene.id,journalId:scene.getFlag(ID,"expeditionJournal"),turn,actor:t.actor.uuid,tokenId:t.id};
 const rolls=await t.actor.rollSkill({skill,ability},{configure:true,options:{chooseAbility:false}},{data:{flavor:DUNGEON_ACTIONS[action],flags:{[ID]:{dungeonNatureCheck:tag}}}});
 if(!rolls?.length)return null;
 const m=[...game.messages].find(m=>m.getFlag(ID,"dungeonNatureCheck")?.id===id);
 if(!m)throw Error("Skill check message unavailable. Use a public or GM-visible roll.");
 return m.id;
}
async function applyChoice(scene,tokenId,user,expected,action,ready,messageId=null){
 return serialize(scene.id,async()=>{
  const p=activePlan(scene);assertOpen(scene,p,expected);
  if(!user?.active)throw Error("Player unavailable.");
  const t=eligible(scene,p).find(t=>t.id===tokenId);
  if(!t||!t.actor.testUserPermission(user,"OWNER"))throw Error("Choose an owned character on this expedition.");
  if(ready&&busy(t.actor,scene))throw Error("Finish the current gathering interaction first.");
  const previous=entry(scene,t,expected,scene.getFlag(ID,"expeditionJournal"));
  let r=changeTurnEntry(previous,action,ready);
  if(dungeonSkill(action)&&ready&&!previous.spent){
   const m=searchMessage(scene,t,expected,messageId,user.id,dungeonSkill(action));if(!m)throw Error("A GM-visible skill check is required before marking ready.");
   const origin=tokenOrigin(t,p),room=roomAtPoint(p,origin);
   if(action==="search"&&room===null)throw Error("Move into a defined expedition room before surveying resources.");
   r={...r,spent:true,searchMessage:m.id,searchRoom:room,searchElevation:origin.elevation};
  }
  await writeEntry(scene,t.actor,r);
 });
}
async function requestChoice(scene,tokenId,action,ready){
 const turn=dungeonTurnNumber(scene);if(turn===null)throw Error("No active dungeon turn.");
 return clientQueue(game.user.id,async()=>{
 if(dungeonTurnNumber(scene)!==turn)throw Error("The dungeon turn advanced; choose again.");
 if(!gm())throw Error("An active GM is required.");
 const t=scene.tokens.get(tokenId);if(!t?.actor?.testUserPermission(game.user,"OWNER"))throw Error("Choose an owned character.");
 const previous=entry(scene,t,turn,scene.getFlag(ID,"expeditionJournal"));
 let messageId=null;
 if(dungeonSkill(action)&&ready&&!previous.spent){
  messageId=await rollDungeonSkill(scene,t,turn,action);if(!messageId)return;
 }
 if(authority())return applyChoice(scene,tokenId,game.user,turn,action,ready,messageId);
 const id=foundry.utils.randomID(24);
 const reply=new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>{requests.delete(id);reject(Error("No GM response. Check the dungeon-turn panel before retrying."));},15000);
  requests.set(id,{resolve,reject,timer});
 });
 try{await game.user.setFlag(ID,REQUEST,{id,sceneId:scene.id,tokenId,turn,action,ready:!!ready,messageId});}
 catch(e){const pending=requests.get(id);if(pending){clearTimeout(pending.timer);requests.delete(id);pending.reject(e);}}
 return reply;
 });
}
// User-document writes provide the authenticated initiator through the update hook.
// Only the active GM may change the shared scene readiness state.
Hooks.on("updateUser",(user,changes,options,userId)=>{
 if(!authority()||user.id!==userId)return;
 const path="flags."+ID+"."+REQUEST;
 if(!foundry.utils.hasProperty(changes,path)&&!Object.hasOwn(changes,path)&&!Object.hasOwn(changes,path+".id"))return;
 const r=user.getFlag(ID,REQUEST);if(!r?.id)return;
 void (async()=>{
  let error;try{const scene=game.scenes.get(r.sceneId);if(!scene)throw Error("Expedition scene unavailable.");await applyChoice(scene,r.tokenId,user,Number(r.turn),r.action,!!r.ready,r.messageId);}
  catch(e){error=e.message;}
  game.socket.emit(CHANNEL,{type:"dungeonTurnReply",id:r.id,userId:user.id,error});
 })();
});
export async function chooseDungeonSearch(a){
 const scene=canvas?.scene,p=activePlan(scene),t=eligible(scene,p).find(t=>t.actor.uuid===a.uuid);
 if(!t)throw Error("An owned character on the expedition is required.");
 await requestChoice(scene,t.id,"search",false);
 ui.notifications.info("Nature Survey selected. Mark ready in the dungeon-turn panel.");
}
export async function recordDungeonActivity(a,scene,action){
 const p=activePlan(scene);if(!p)return;
 return serialize(scene.id,async()=>{
  const current=activePlan(scene);assertOpen(scene,current,Number(p.turn??0));
  const t=eligible(scene,current).find(t=>t.actor.uuid===a.uuid);if(!t)throw Error("Character is not participating in this dungeon turn.");
  const r=spendTurnEntry(entry(scene,t,Number(current.turn??0),scene.getFlag(ID,"expeditionJournal")),action);
  await writeEntry(scene,a,r);
 });
}
export async function beginDungeonAdvance(scene,p,{force=false}={}){
 return serialize(scene.id,async()=>{
  const current=activePlan(scene);assertOpen(scene,current,Number(p.turn??0));
  const rows=dungeonReadyRows(scene,current);
  if(rows.some(r=>busy(r.actor,scene)))throw Error("Finish all ongoing gathering interactions before advancing.");
  if(!force&&rows.some(r=>!r.record.ready))throw Error("Not everyone is ready.");
  advancing.add(scene.id);
  try{await scene.update({["flags."+ID+"."+FLAG+".locked"]:true});}
  catch(e){advancing.delete(scene.id);throw e;}
  return {searches:rows.filter(r=>r.record.ready&&r.record.action==="search"&&r.record.searchMessage).map(r=>({tokenId:r.token.id,actor:r.actor.uuid,total:searchMessage(scene,r.token,Number(current.turn??0),r.record.searchMessage)?.rolls?.[0]?.total??null,room:r.record.searchRoom,elevation:r.record.searchElevation})),rest:advanceRestStreak(current.restStreak,rows,Number(current.turn??0)+1),restNames:Object.fromEntries(rows.map(r=>[actionKey(r.actor.uuid),r.actor.name]))};
 });
}
export async function endDungeonAdvance(scene){
 advancing.delete(scene.id);await syncDungeonTurn(scene);
}
function controls(rows,locked){
 return rows.map(({token,actor,record})=>'<div class="ts-dt-row"><b>'+esc(actor.name)+(game.modules.get(ID)?.api?.tokenLightsHTML?.(token)??'')+(record.action==="rest"?' <small>'+esc((dungeonPlan(token.parent)?.restStreak?.[actionKey(actor.uuid)]?.turns??0)*10)+' min rested</small>':record.action==="watch"?' <small>PP '+esc(actor.system?.skills?.prc?.passive??10)+'</small>':record.searchMessage&&game.user.isGM?' <small>Roll '+esc(game.messages.get(record.searchMessage)?.rolls?.[0]?.total??'—')+'</small>':'')+'</b><select aria-label="'+esc(actor.name)+' dungeon action" data-dt-select="'+esc(token.id)+'" '+(locked||record.ready||record.spent?"disabled":"")+'><option value="">Choose action</option>'+Object.entries(DUNGEON_ACTIONS).map(([k,label])=>'<option value="'+k+'" '+(record.action===k?"selected":"")+'>'+esc(label)+'</option>').join("")+'</select><button type="button" data-dt-ready="'+esc(token.id)+'" aria-pressed="'+record.ready+'" class="'+(record.ready?"ts-dt-checked":"")+'" '+(locked||!record.action?"disabled":"")+' title="'+(record.ready?"Mark not ready":"Mark ready")+'"><i class="fas fa-'+(record.ready?"check-circle":"circle")+'"></i> '+(record.ready?"Ready":"Not ready")+'</button></div>').join("");
}
export function dungeonReadyHTML(scene,p){
 const rows=dungeonReadyRows(scene,p),count=rows.filter(r=>r.record.ready).length;
 return '<div class="ts-dt-gm"><div class="ts-dt-heading"><strong>PARTY READINESS</strong><span>'+count+' / '+rows.length+' ready</span></div>'+(rows.length?controls(rows,!!state(scene).locked||inCombat(scene)||!["active","cleared"].includes(p.status)):'<small>No participating characters on this scene.</small>')+'</div>';
}
export function bindDungeonControls(root,getScene){
 root.addEventListener("change",e=>{
  const select=e.target.closest("[data-dt-select]");if(!select)return;
  const scene=getScene();if(!scene)return;
  const action=select.value;select.disabled=true;
  void requestChoice(scene,select.dataset.dtSelect,action,false).catch(err=>{ui.notifications.warn(err.message);const t=scene.tokens.get(select.dataset.dtSelect);if(t?.actor)select.value=entry(scene,t,dungeonTurnNumber(scene),scene.getFlag(ID,"expeditionJournal")).action;}).finally(()=>{if(select.isConnected)select.disabled=false;});
 });
 root.addEventListener("click",e=>{
  const b=e.target.closest("[data-dt-ready]");if(!b||b.disabled)return;
  const scene=getScene();if(!scene)return;
  const t=scene.tokens.get(b.dataset.dtReady),turn=dungeonTurnNumber(scene);if(!t||turn===null)return;
  const r=entry(scene,t,turn,scene.getFlag(ID,"expeditionJournal"));b.disabled=true;
  void requestChoice(scene,t.id,r.action,!r.ready).catch(err=>ui.notifications.warn(err.message)).finally(()=>{if(b.isConnected)b.disabled=false;});
 });
}
let panel=null,collapsed=false,queued=false;
function clampPanel(root){if(!root?.isConnected)return;const b=root.getBoundingClientRect(),v=windowViewport(root),p=clampWindowPosition({left:b.left,top:b.top},b.width,b.height,v.innerWidth,v.innerHeight);if(p){root.style.left=p.left+"px";root.style.top=p.top+"px";}}
function installPanelDrag(root){const header=root.querySelector("header");header.addEventListener("pointerdown",e=>{if(e.button!==0||e.target.closest("button")||root.classList.contains("ccs-external-window"))return;const rect=root.getBoundingClientRect(),dx=e.clientX-rect.left,dy=e.clientY-rect.top;header.setPointerCapture(e.pointerId);const move=event=>{const b=root.getBoundingClientRect(),v=windowViewport(root),p=clampWindowPosition({left:event.clientX-dx,top:event.clientY-dy},b.width,b.height,v.innerWidth,v.innerHeight);if(p){root.style.left=p.left+"px";root.style.top=p.top+"px";}};header.addEventListener("pointermove",move);header.addEventListener("lostpointercapture",()=>header.removeEventListener("pointermove",move),{once:true});});}
window.addEventListener("resize",()=>clampPanel(panel));
function paint(){
 if(game.user.isGM)return;
 const scene=canvas?.scene,turn=dungeonTurnNumber(scene),rows=turn===null?[]:dungeonReadyRows(scene).filter(r=>r.actor.testUserPermission(game.user,"OWNER"));
 if(!rows.length||inCombat(scene)){panel?.remove();panel=null;return;}
 if(!panel){
  panel=document.createElement("section");panel.className="ccs-cs ts-dt-panel";panel.style.left=Math.max(12,(innerWidth-360)/2)+"px";panel.style.top=Math.max(12,Math.min(100,innerHeight-80))+"px";
  panel.innerHTML='<header><strong><i class="fas fa-hourglass-half"></i> S.I.D.E. · DUNGEON TURN</strong><button type="button" data-dt-collapse aria-label="Minimize"><i class="fas fa-minus"></i></button></header><div data-dt-body></div>';
  panel.querySelector("[data-dt-collapse]").addEventListener("click",()=>{collapsed=!collapsed;paint();});
  bindDungeonControls(panel,()=>canvas?.scene);document.body.append(panel);registerWindow(panel,"dungeon-turn-actions");installPanelDrag(panel);
 }
 panel.classList.toggle("collapsed",collapsed);
 const s=state(scene),body=panel.querySelector("[data-dt-body]");
 body.innerHTML='<div class="ts-dt-heading"><span>NEXT TURN '+(turn+1)+'</span><span>'+rows.filter(r=>r.record.ready).length+' / '+rows.length+' ready</span></div>'+controls(rows,!!s.locked)+'<small>Choose an action, complete any manual interaction, then mark ready. Nature Survey rolls Intelligence (Nature); Search and Listen roll the listed skills. Watch uses passive Perception. Rest is 10 minutes; 6 uninterrupted turns qualify for a short rest. The GM resolves checks and rests.</small>';clampPanel(panel);
}
function schedule(){if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;paint();});}
function syncViewed(){if(authority()&&canvas?.scene)void syncDungeonTurn(canvas.scene).catch(e=>console.warn(ID,"Dungeon turn sync",e));schedule();}
Hooks.once("ready",()=>{
 game.socket.on(CHANNEL,m=>{if(m?.type!=="dungeonTurnReply"||m.userId!==game.user.id)return;const r=requests.get(m.id);if(!r)return;requests.delete(m.id);clearTimeout(r.timer);if(m.error)r.reject(Error(m.error));else r.resolve();schedule();});
 syncViewed();
});
Hooks.on("canvasReady",syncViewed);
Hooks.on("userConnected",syncViewed);
Hooks.on("canvasTearDown",()=>{panel?.remove();panel=null;});
Hooks.on("updateJournalEntry",j=>{if(authority()&&canvas?.scene?.getFlag(ID,"expeditionJournal")===j.id)syncViewed();});
Hooks.on("updateScene",(s,changes)=>{if(s.id===canvas?.scene?.id&&(changes.flags?.[ID]?.[FLAG]||Object.keys(changes).some(k=>k.includes(FLAG))))schedule();});
for(const h of ["createToken","deleteToken"])Hooks.on(h,t=>{if(t.parent?.id===canvas?.scene?.id)schedule();});
Hooks.on("updateToken",(t,c)=>{if(t.parent?.id===canvas?.scene?.id&&("hidden" in c||"actorId" in c||"actorLink" in c||Object.keys(c).some(k=>k.includes("expeditionLighting"))||c.flags?.[ID]?.expeditionLighting))schedule();});
Hooks.on("updateActor",a=>{if(a.type==="character")schedule();});
for(const h of ["createCombat","updateCombat","deleteCombat"])Hooks.on(h,schedule);
