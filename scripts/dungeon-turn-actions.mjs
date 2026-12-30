import {DUNGEON_ACTIONS,NOTE_LENGTH,actionText,cleanNote,actionKey,turnEntry,changeTurnEntry,spendTurnEntry,roomAtPoint,tokenOrigin} from "./dungeon-turn-rules.mjs";
import {createResourceQueue} from "./shared-resource-uses.mjs";
import {dungeonPlanForJournal} from "./dungeon-tracker-state.mjs";
import {trackedTokenIds} from "./manual-expedition-model.mjs";
import {holdMapText,roomsAlong,holdRefusal,lastRoomEntered} from "./hold-room.mjs";
const ID="the-system",FLAG="dungeonTurnActions",REQUEST="dungeonTurnRequest",CHANNEL="module.the-system";
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const serialize=createResourceQueue(),clientQueue=createResourceQueue(),advancing=new Set(),requests=new Map();
const say=(key,data={})=>game.i18n.format("THE_SYSTEM.DungeonTurn."+key,data);
const gm=()=>game.users.activeGM??game.users.find(u=>u.active&&u.isGM);
const authority=()=>game.user.id===gm()?.id;
const state=scene=>scene?.getFlag(ID,FLAG)??{};
export function dungeonPlan(scene){return dungeonPlanForJournal(game.journal.get(scene?.getFlag(ID,"expeditionJournal")));}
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
 const tokenIds=p?trackedTokenIds(p,scene):state(scene).participantIds;
 const manualMap=p?.manualMap??state(scene).manualMap;
 for(const t of scene?.tokens??[]){
  const a=t.actor;if(t.hidden||a?.type!=="character"||a.getFlag(ID,"draft")||Number(a.system?.attributes?.hp?.value??1)<=0||seen.has(a.uuid))continue;
  if(tokenIds&&!tokenIds.includes(t.id))continue;
  if(!manualMap&&![...game.users].some(u=>!u.isGM&&a.testUserPermission(u,"OWNER"))&&!configured.has(a.uuid)&&!configured.has("Actor."+t.actorId))continue;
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
async function writeEntry(scene,a,r){await scene.update({["flags."+ID+"."+FLAG+".entries."+actionKey(a.uuid)]:{searchMessage:null,searchRoom:null,searchElevation:null,note:"",...r}});}
async function syncUnlocked(scene){
 if(!authority()||!scene?.getFlag(ID,"expeditionJournal")||advancing.has(scene.id))return;
 const p=activePlan(scene),s=state(scene),journalId=scene.getFlag(ID,"expeditionJournal"),turn=Number(p?.turn??dungeonPlan(scene)?.turn??0),open=!!p;
 const manualMap=!!p?.manualMap,manualSearch=!!p?.tracker?.manualSearch,participantIds=p?trackedTokenIds(p,scene):null,holdMap=p?holdMapText(p):"";
 if((s.holdMap??"")===holdMap&&s.journalId===journalId&&s.turn===turn&&s.open===open&&!s.locked&&s.manualMap===manualMap&&s.manualSearch===manualSearch&&JSON.stringify(s.participantIds)===JSON.stringify(participantIds))return;
 const prefix="flags."+ID+"."+FLAG+".";
 await scene.update({[prefix+"journalId"]:journalId,[prefix+"turn"]:turn,[prefix+"open"]:open,[prefix+"locked"]:false,
  [prefix+"manualMap"]:manualMap,[prefix+"manualSearch"]:manualSearch,[prefix+"participantIds"]:participantIds,[prefix+"holdMap"]:holdMap});
}
export function syncDungeonTurn(scene){if(!scene||!authority())return Promise.resolve();return serialize(scene.id,()=>syncUnlocked(scene));}
function assertOpen(scene,p,expected){
 if(!authority()||!p||Number(p.turn??0)!==expected||advancing.has(scene.id)||inCombat(scene))throw Error("This dungeon turn is no longer accepting actions.");
}
function searchMessage(scene,t,turn,messageId,authorId=null){
 const m=messageId?game.messages.get(messageId):null,tag=m?.getFlag(ID,"dungeonNatureCheck"),author=m?.author?.id??m?.user?.id??m?.author??m?.user;
 if(!m||!tag||tag.sceneId!==scene.id||tag.journalId!==scene.getFlag(ID,"expeditionJournal")||tag.turn!==turn||tag.actor!==t.actor.uuid||tag.tokenId!==t.id||(authorId&&author!==authorId)||m.type!=="check"||m.system?.skill!=="nat"||!Number.isFinite(m.rolls?.[0]?.total))return null;
 return m;
}
async function rollNature(scene,t,turn){
 const id=foundry.utils.randomID(24),tag={id,sceneId:scene.id,journalId:scene.getFlag(ID,"expeditionJournal"),turn,actor:t.actor.uuid,tokenId:t.id};
 const rolls=await t.actor.rollSkill({skill:"nat",ability:"int"},{configure:true,options:{chooseAbility:false}},{data:{flavor:"Nature Survey",flags:{[ID]:{dungeonNatureCheck:tag}}}});
 if(!rolls?.length)return null;
 const m=[...game.messages].find(m=>m.getFlag(ID,"dungeonNatureCheck")?.id===id);
 if(!m)throw Error("Nature check message unavailable. Use a public or GM-visible roll.");
 return m.id;
}
async function applyChoice(scene,tokenId,user,expected,action,ready,messageId=null,note=""){
 return serialize(scene.id,async()=>{
  const p=activePlan(scene);assertOpen(scene,p,expected);
  if(!user?.active)throw Error("Player unavailable.");
  const t=eligible(scene,p).find(t=>t.id===tokenId);
  if(!t||!t.actor.testUserPermission(user,"OWNER"))throw Error("Choose an owned character on this expedition.");
  if(ready&&busy(t.actor,scene))throw Error("Finish the current gathering interaction first.");
  const previous=entry(scene,t,expected,scene.getFlag(ID,"expeditionJournal"));
  let r=changeTurnEntry(previous,action,ready,note);
  if(action==="search"&&ready&&!previous.spent&&!p.tracker?.manualSearch){
   const m=searchMessage(scene,t,expected,messageId,user.id);if(!m)throw Error("A GM-visible Nature check is required before marking this search ready.");
   const origin=tokenOrigin(t,p),room=roomAtPoint(p,origin,scene);
   if(room===null)throw Error("Move into a defined expedition room before searching.");
   r={...r,spent:true,searchMessage:m.id,searchRoom:room,searchElevation:origin.elevation};
  }
  await writeEntry(scene,t.actor,r);
 });
}
async function requestChoice(scene,tokenId,action,ready,note=""){
 const turn=dungeonTurnNumber(scene);if(turn===null)throw Error("No active dungeon turn.");
 return clientQueue(game.user.id,async()=>{
 if(dungeonTurnNumber(scene)!==turn)throw Error("The dungeon turn advanced; choose again.");
 if(!gm())throw Error("An active GM is required.");
 const t=scene.tokens.get(tokenId);if(!t?.actor?.testUserPermission(game.user,"OWNER"))throw Error("Choose an owned character.");
 const previous=entry(scene,t,turn,scene.getFlag(ID,"expeditionJournal"));
 let messageId=null;
 const manualSearch=authority()?activePlan(scene)?.tracker?.manualSearch:state(scene).manualSearch;
 if(action==="search"&&ready&&!previous.spent&&!manualSearch){
  messageId=await rollNature(scene,t,turn);if(!messageId)return;
 }
 if(authority())return applyChoice(scene,tokenId,game.user,turn,action,ready,messageId,note);
 const id=foundry.utils.randomID(24);
 const reply=new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>{requests.delete(id);reject(Error("No GM response. Check the dungeon-turn panel before retrying."));},15000);
  requests.set(id,{resolve,reject,timer});
 });
 try{await game.user.setFlag(ID,REQUEST,{id,sceneId:scene.id,tokenId,turn,action,ready:!!ready,messageId,note});}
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
  let error;try{const scene=game.scenes.get(r.sceneId);if(!scene)throw Error("Expedition scene unavailable.");await applyChoice(scene,r.tokenId,user,Number(r.turn),r.action,!!r.ready,r.messageId,r.note);}
  catch(e){error=e.message;}
  game.socket.emit(CHANNEL,{type:"dungeonTurnReply",id:r.id,userId:user.id,error});
 })();
});
export async function chooseDungeonSearch(a){
 const scene=canvas?.scene,t=eligible(scene,activePlan(scene)).find(t=>t.actor.uuid===a.uuid);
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
  return rows.filter(r=>r.record.ready&&r.record.action==="search"&&r.record.searchMessage).map(r=>({tokenId:r.token.id,actor:r.actor.uuid,total:searchMessage(scene,r.token,Number(current.turn??0),r.record.searchMessage)?.rolls?.[0]?.total??null,room:r.record.searchRoom,elevation:r.record.searchElevation}));
 });
}
export async function endDungeonAdvance(scene){
 advancing.delete(scene.id);await syncDungeonTurn(scene);
}
function noteField(token,actor,record,locked){
 if(record.action!=="other")return "";
 if(game.user.isGM)return record.note?'<span class="ts-dt-note">'+esc(record.note)+'</span>':"";
 return '<input type="text" class="ts-dt-note" data-dt-note="'+esc(token.id)+'" maxlength="'+NOTE_LENGTH+'" value="'+esc(record.note)+'" placeholder="'+esc(say("NotePlaceholder"))+'" aria-label="'+esc(say("NoteLabel",{name:actor.name}))+'" '+(locked||record.ready?"disabled":"")+'>';
}
function controls(rows,locked){
 const actions=Object.entries(DUNGEON_ACTIONS);
 return rows.map(({token,actor,record})=>'<div class="ts-dt-row"><b>'+esc(actor.name)+'</b><select aria-label="'+esc(actor.name)+' dungeon action" data-dt-select="'+esc(token.id)+'" '+(locked||record.ready||record.spent?"disabled":"")+'><option value="">Choose action</option>'+actions.map(([k,label])=>'<option value="'+k+'" '+(record.action===k?"selected":"")+'>'+esc(label)+'</option>').join("")+'</select><button type="button" data-dt-ready="'+esc(token.id)+'" aria-pressed="'+record.ready+'" class="'+(record.ready?"ts-dt-checked":"")+'" '+(locked||!record.action?"disabled":"")+' title="'+(record.ready?"Mark not ready":"Mark ready")+'"><i class="fas fa-'+(record.ready?"check-circle":"circle")+'"></i> '+(record.ready?"Ready":"Not ready")+'</button>'+noteField(token,actor,record,locked)+'</div>').join("");
}
// What the rest of the party is doing, for players who cannot control those characters.
function others(rows){
 return rows.map(({actor,record})=>'<div class="ts-dt-row ts-dt-other"><b>'+esc(actor.name)+'</b><span>'+esc(record.action?actionText(record):say("Deciding"))+'</span><em class="'+(record.ready?"ts-dt-checked":"")+'"><i class="fas fa-'+(record.ready?"check-circle":"circle")+'"></i> '+(record.ready?"Ready":"Not ready")+'</em></div>').join("");
}
function holdState(scene){
 const s=state(scene);if(!s.open||s.journalId!==scene?.getFlag(ID,"expeditionJournal")||!s.holdMap||inCombat(scene))return null;
 const free=s.holdFree?.journalId===s.journalId&&s.holdFree.turn===s.turn;
 return {map:JSON.parse(s.holdMap),turn:Number(s.turn),journalId:s.journalId,free};
}
// Each client remembers arrivals at once. The scene copy survives a page reload.
const arrivals=new Map();
function heldRoom(scene,token,hold){
 return [arrivals.get(token.uuid),state(scene).holds?.[token.id]].find(r=>r?.turn===hold.turn&&r.journalId===hold.journalId)?.room??null;
}
const movePoints=(movement,withPending)=>[movement.origin,...(movement.passed?.waypoints??[]),...(withPending?movement.pending?.waypoints??[]:[])];
Hooks.on("preMoveToken",(token,movement)=>{
 if(game.user.isGM)return;
 const scene=token.parent,hold=holdState(scene);
 if(!hold||hold.free||!eligible(scene).some(t=>t.id===token.id))return;
 const refusal=holdRefusal(roomsAlong(hold.map,scene,token,movePoints(movement,true)),heldRoom(scene,token,hold));
 if(!refusal)return;
 ui.notifications.warn(say(refusal==="held"?"HeldInRoom":"StopInRoom",{name:token.name}));
 collapsed=false;paint();panel?.animate([{boxShadow:"0 0 0 3px #ffcf5c"},{boxShadow:"0 0 0 0 transparent"}],{duration:900,iterations:2});
 return false;
});
Hooks.on("moveToken",(token,movement)=>{
 const scene=token.parent,hold=holdState(scene);
 if(!hold||hold.free||!eligible(scene,authority()?activePlan(scene):null).some(t=>t.id===token.id))return;
 const room=lastRoomEntered(roomsAlong(hold.map,scene,token,movePoints(movement,false)));if(room===null)return;
 const record={turn:hold.turn,journalId:hold.journalId,room};arrivals.set(token.uuid,record);
 if(authority())void scene.update({["flags."+ID+"."+FLAG+".holds."+token.id]:record}).catch(e=>console.warn(ID,"Hold the Room",e));
});
export function dungeonReadyHTML(scene,p){
 const rows=dungeonReadyRows(scene,p),count=rows.filter(r=>r.record.ready).length;
 return '<div class="ts-dt-gm"><div class="ts-dt-heading"><strong>PARTY READINESS</strong><span>'+count+' / '+rows.length+' ready</span></div>'+(rows.length?controls(rows,!!state(scene).locked||inCombat(scene)||!["active","cleared"].includes(p.status)):'<small>No participating characters on this scene.</small>')+holdHTML(scene)+'</div>';
}
function holdHTML(scene){
 const hold=holdState(scene);if(!hold)return "";
 return '<div class="ts-dt-hold"><small>'+esc(say(hold.free?"HoldOpen":"HoldOn"))+'</small><button type="button" data-dt-release="'+(hold.free?"hold":"free")+'">'+esc(say(hold.free?"HoldAgain":"LetThrough"))+'</button></div>';
}
export function bindDungeonControls(root,getScene){
 root.addEventListener("change",e=>{
  const select=e.target.closest("[data-dt-select]");if(!select)return;
  const scene=getScene();if(!scene)return;
  const action=select.value;select.disabled=true;
  void requestChoice(scene,select.dataset.dtSelect,action,false).catch(err=>{ui.notifications.warn(err.message);const t=scene.tokens.get(select.dataset.dtSelect);if(t?.actor)select.value=entry(scene,t,dungeonTurnNumber(scene),scene.getFlag(ID,"expeditionJournal")).action;}).finally(()=>{if(select.isConnected)select.disabled=false;});
 });
 root.addEventListener("click",e=>{
  const release=e.target.closest("[data-dt-release]");
  if(release){
   const scene=getScene(),s=state(scene);if(!scene||!game.user.isGM)return;
   release.disabled=true;
   void scene.setFlag(ID,FLAG+".holdFree",{journalId:s.journalId,turn:release.dataset.dtRelease==="free"?s.turn:-1}).catch(err=>ui.notifications.warn(err.message)).finally(()=>{if(release.isConnected)release.disabled=false;});
   return;
  }
  const b=e.target.closest("[data-dt-ready]");if(!b||b.disabled)return;
  const scene=getScene();if(!scene)return;
  const t=scene.tokens.get(b.dataset.dtReady),turn=dungeonTurnNumber(scene);if(!t||turn===null)return;
  const r=entry(scene,t,turn,scene.getFlag(ID,"expeditionJournal"));b.disabled=true;
  const typed=root.querySelector('[data-dt-note="'+t.id+'"]')?.value??r.note;
  void requestChoice(scene,t.id,r.action,!r.ready,typed).catch(err=>ui.notifications.warn(err.message)).finally(()=>{if(b.isConnected)b.disabled=false;});
 });
}
// Save what was typed on Enter or when leaving the box. The Ready button sends it by itself.
function bindNotes(root){
 root.addEventListener("keydown",e=>{if(e.key==="Enter"&&e.target.matches("[data-dt-note]")){e.preventDefault();e.target.blur();}});
 root.addEventListener("focusout",e=>{
  const box=e.target.closest("[data-dt-note]");if(!box||painting||e.relatedTarget?.closest("[data-dt-ready]"))return;
  const scene=canvas?.scene,t=scene?.tokens.get(box.dataset.dtNote),turn=dungeonTurnNumber(scene);if(!t||turn===null)return;
  const r=entry(scene,t,turn,scene.getFlag(ID,"expeditionJournal"));
  if(r.action!=="other"||r.ready||cleanNote(box.value)===(r.note??""))return;
  void requestChoice(scene,t.id,"other",false,box.value).catch(err=>ui.notifications.warn(err.message));
 });
}
let painting=false;
let panel=null,collapsed=false,queued=false;
function paint(){
 if(game.user.isGM)return;
 const scene=canvas?.scene,turn=dungeonTurnNumber(scene),party=turn===null?[]:dungeonReadyRows(scene),rows=party.filter(r=>r.actor.testUserPermission(game.user,"OWNER")),rest=party.filter(r=>!rows.includes(r));
 if(!rows.length||inCombat(scene)){panel?.remove();panel=null;return;}
 if(!panel){
  panel=document.createElement("section");panel.className="ts-dt-panel";
  panel.innerHTML='<header><strong><i class="fas fa-hourglass-half"></i> Dungeon Turn</strong><button type="button" data-dt-collapse aria-label="Minimize"><i class="fas fa-minus"></i></button></header><div data-dt-body></div>';
  panel.querySelector("[data-dt-collapse]").addEventListener("click",()=>{collapsed=!collapsed;paint();});
  bindDungeonControls(panel,()=>canvas?.scene);bindNotes(panel);document.body.append(panel);
 }
 panel.classList.toggle("collapsed",collapsed);
 const s=state(scene),body=panel.querySelector("[data-dt-body]");
 // Someone else's choice repaints the list: keep what this player is still typing.
 const typing=document.activeElement?.closest?.("[data-dt-note]"),draft=typing&&panel.contains(typing)?{id:typing.dataset.dtNote,value:typing.value,start:typing.selectionStart,end:typing.selectionEnd}:null;
 painting=true;
 body.innerHTML='<div class="ts-dt-heading"><span>NEXT TURN '+(turn+1)+'</span><span>'+party.filter(r=>r.record.ready).length+' / '+party.length+' ready</span></div>'+controls(rows,!!s.locked)+(rest.length?'<div class="ts-dt-heading ts-dt-party"><span>'+esc(say("Party"))+'</span></div>'+others(rest):"")+'<p class="ts-dt-free">'+esc(say("TalkingIsFree"))+'</p><small>Choose an action and mark ready.'+(s.manualSearch?" The GM resolves searches.":" "+"Nature Survey prompts a Nature check.")+'</small>';
 painting=false;
 const box=draft?body.querySelector('[data-dt-note="'+draft.id+'"]:not(:disabled)'):null;
 if(box){box.value=draft.value;box.focus({preventScroll:true});box.setSelectionRange(draft.start,draft.end);}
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
Hooks.on("updateJournalEntry",j=>{
 const scene=canvas?.scene;if(!authority()||!scene)return;
 const local=game.journal.get(scene.getFlag(ID,"expeditionJournal"));
 if(local?.id===j.id||local?.getFlag(ID,"expedition")?.dungeonRootId===j.id)syncViewed();
});
Hooks.on("updateScene",(s,changes)=>{if(s.id===canvas?.scene?.id&&(changes.flags?.[ID]?.[FLAG]||Object.keys(changes).some(k=>k.includes(FLAG))))schedule();});
function syncTokenScene(t){if(!t.parent)return;if(authority())void syncDungeonTurn(t.parent).catch(e=>console.warn(ID,"Dungeon roster sync",e));if(t.parent.id===canvas?.scene?.id)schedule();}
for(const h of ["createToken","deleteToken"])Hooks.on(h,syncTokenScene);
Hooks.on("updateToken",(t,c)=>{if("hidden" in c||"actorId" in c||"actorLink" in c)syncTokenScene(t);});
Hooks.on("updateActor",a=>{if(a.type==="character")schedule();});
for(const h of ["createCombat","updateCombat","deleteCombat"])Hooks.on(h,schedule);
