import {sideBrand,SIDE_EMBLEM} from "./creator-loading.mjs";
import {gestureColor} from "./side-gestures.mjs";
import {safeShopAudioPath} from "./shop-sounds.mjs";
const ID="the-system",CHANNEL="module."+ID,TYPE="side-petition-v1",QUEUE="sidePetitions";
const PORTRAITS=".max-headroom-portrait-bar .max-headroom-portrait-tile[data-user-id]";
const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const primaryGM=()=>game.users.activeGM??[...game.users].find(u=>u.isGM&&u.active);
const isPrimary=()=>game.user.isGM&&primaryGM()?.id===game.user.id;
const color=user=>gestureColor(user?.color);
const HAND='<svg viewBox="0 0 96 108" aria-hidden="true"><path d="M32 99V86Q23 80 17 67L7 49Q4 43 9 39Q14 35 19 40L29 53V19Q29 12 35 12Q41 12 41 19V43V10Q41 3 48 3Q55 3 55 10V43V13Q55 6 61 6Q67 6 67 13V45V25Q67 19 73 19Q79 19 79 25V63Q79 79 66 89V99Z" fill="currentColor" fill-opacity=".20" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/><g stroke="currentColor" stroke-width="1" opacity=".45"><path d="M30 27h10M42 17h12M56 20h10M68 30h10M30 34h10M42 24h12M56 27h10M68 37h10M30 41h10M42 31h12M56 34h10M30 48h48M25 55h53M17 62h60M21 69h54M26 76h45M32 83h34M33 90h32"/></g><path d="M35 104H63M39 62q11-9 23 0M45 77q-5-8-5-14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" opacity=".85"/></svg>';
let queue={},initialized=false,playerPrompt=false,submitting=false,submitTimer=0,gmPrompt=null,write=Promise.resolve(),audioContext=null,ready=false;
const notices=new Map();
const PRIORITY="sidePriorityTransmission",PRIORITY_MS=4500;
let priorityNotice=null,priorityTimer=0,prioritySeen=null,prioritySending=false;
export function normalizePetitions(raw){
 if(!raw||typeof raw!=="object"||Array.isArray(raw))return {};
 return Object.fromEntries(Object.entries(raw).filter(([key,r])=>key&&r&&r.userId===key&&typeof r.id==="string"&&r.id&&Number.isFinite(r.created)).map(([key,r])=>[key,{id:r.id,userId:key,created:r.created}]));
}
export function petitionOrder(rows){return Object.values(normalizePetitions(rows)).sort((a,b)=>a.created-b.created||a.id.localeCompare(b.id));}
export function addPetition(rows,userId,id,created){
 const next=normalizePetitions(rows);
 if(!userId||!id||!Number.isFinite(created)||Object.hasOwn(next,userId))return next;
 return {...next,[userId]:{userId,id,created}};
}
export function acknowledgePetition(rows,userId,id){
 const next=normalizePetitions(rows);
 if(next[userId]?.id===id)delete next[userId];return next;
}
const pending=()=>normalizePetitions(game.settings.get(ID,QUEUE));
function serialize(fn){write=write.catch(()=>{}).then(fn).catch(e=>{console.error(ID,"S.I.D.E. petition",e);ui.notifications.error("Could not update S.I.D.E. petitions.");});return write;}
function unlockAudio(){
 try{const Audio=globalThis.AudioContext??globalThis.webkitAudioContext;if(!Audio)return;
 if(!audioContext||audioContext.state==="closed")audioContext=new Audio();
 if(audioContext.state==="suspended")void audioContext.resume().catch(()=>{});
 }catch{}
}
async function playCue(priority=false){
 const volume=Math.max(0,Math.min(1,Number(game.settings.get(ID,"petitionVolume"))/100));
 if(!volume)return;
 const path=safeShopAudioPath(game.settings.get(ID,priority?"priorityPetitionSound":"petitionSound"));
 try{
  if(path){const helper=foundry.audio?.AudioHelper??globalThis.AudioHelper;if(helper?.play){await helper.play({src:path,volume,autoplay:true,loop:false},false);return;}
   const a=new Audio(path);a.volume=volume;await a.play();return;}
  unlockAudio();const ctx=audioContext;if(!ctx||ctx.state!=="running")return;
  const start=ctx.currentTime;
  for(const [i,hz] of (priority?[440,587.33,880,659.25]:[523.25,659.25,783.99]).entries()){
   const t=start+i*(priority?.145:.105),osc=ctx.createOscillator(),gain=ctx.createGain();osc.type="sine";osc.frequency.value=hz;
   gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(.17*volume,t+.025);gain.gain.exponentialRampToValueAtTime(.0001,t+.34);
   osc.connect(gain);gain.connect(ctx.destination);osc.start(t);osc.stop(t+.35);osc.onended=()=>{osc.disconnect();gain.disconnect();};
  }
 }catch(e){console.debug(ID,"Petition audio unavailable",e);}
}
function portraitRect(userId){
 if(!game.modules.get("voice-reactive-portraits-bar")?.active)return null;
 for(const tile of document.querySelectorAll(PORTRAITS)){
  if(tile.dataset.userId!==userId||tile.hidden||tile.closest("[hidden]"))continue;
  const image=tile.querySelector(".max-headroom-portrait-tile__image-wrapper")??tile;
  const rect=image.getBoundingClientRect(),style=getComputedStyle(tile);
  if(style.display==="none"||style.visibility==="hidden"||Number(style.opacity)===0||rect.width<16||rect.height<16||rect.bottom<=0||rect.right<=0||rect.left>=innerWidth||rect.top>=innerHeight)continue;
  return rect;
 }
 return null;
}
function removeNotice(id){const n=notices.get(id);if(!n)return;cancelAnimationFrame(n.frame);n.node.remove();notices.delete(id);}
function announce(row){
 if(notices.has(row.id))return;
 const user=game.users.get(row.userId);if(!user)return;
 const node=document.createElement("div");node.className="ts-petition-notice";node.style.color=color(user);node.setAttribute("role","status");
 node.innerHTML='<div class="ts-petition-notice-hand">'+HAND+'</div><div class="ts-petition-notice-caption"><small>S.I.D.E. // REQUEST TO SPEAK</small><strong>'+esc(user.name)+'</strong></div>';
 document.body.append(node);
 const n={node,row,frame:0,end:performance.now()+Math.max(2,Math.min(10,Number(game.settings.get(ID,"petitionDuration"))||3))*1000};notices.set(row.id,n);
 function place(now){
  if(now>=n.end){removeNotice(row.id);return;}
  const rect=portraitRect(row.userId);
  node.classList.toggle("portrait",!!rect);
  if(rect){const size=Math.max(46,Math.min(100,rect.width*.52));node.style.setProperty("--ts-petition-size",size+"px");node.style.left=Math.max(size/2+5,Math.min(innerWidth-size/2-5,rect.right-size*.35))+"px";node.style.top=Math.max(size/2+5,Math.min(innerHeight-size/2-5,rect.top+size*.48))+"px";}
  else{node.style.removeProperty("--ts-petition-size");const centers=[...notices.values()].filter(v=>!v.node.classList.contains("portrait")),i=Math.max(0,centers.indexOf(n)),offset=(i-(centers.length-1)/2)*Math.min(190,innerWidth/Math.max(1,centers.length));node.style.left=Math.max(80,Math.min(innerWidth-80,innerWidth/2+offset))+"px";node.style.top="50%";}
  n.frame=requestAnimationFrame(place);
 }
 n.frame=requestAnimationFrame(place);void playCue();
}
function updateQueue(raw,{announceNew=true}={}){
 const next=normalizePetitions(raw),old=queue;queue=next;
 if(initialized&&announceNew)for(const row of petitionOrder(next))if(old[row.userId]?.id!==row.id)announce(row);
 if(next[game.user.id]){submitting=false;clearTimeout(submitTimer);}
 if(old[game.user.id]&&!next[game.user.id])ui.notifications.info("S.I.D.E. // Your petition has been acknowledged.");
 initialized=true;renderGM();
}
function dismissGM(){gmPrompt?.remove();gmPrompt=null;}
function renderGM(){
 if(!ready||!isPrimary()){dismissGM();return;}
 const rows=petitionOrder(queue),row=rows[0];
 if(!row){dismissGM();return;}
 const user=game.users.get(row.userId);
 if(gmPrompt?.isConnected&&gmPrompt.dataset.petitionId===row.id){gmPrompt.querySelector(".ts-petition-count").textContent=rows.length+" pending";return;}
 dismissGM();
 const root=document.createElement("section");root.className="ts-petition-gm";root.dataset.petitionId=row.id;root.setAttribute("role","dialog");root.setAttribute("aria-label","S.I.D.E. petition acknowledgment");
 root.innerHTML=sideBrand()+'<div class="ts-petition-kicker">INCOMING PETITION · ACKNOWLEDGMENT REQUIRED</div><div class="ts-petition-requester"><span class="ts-petition-small-hand">'+HAND+'</span><div><strong>'+esc(user?.name??"Disconnected player")+'</strong><p>Requests the floor to contribute to the discussion.</p></div></div><footer><small class="ts-petition-count">'+rows.length+' pending</small><button type="button"><i class="fas fa-check"></i> Acknowledge</button></footer>';
 root.querySelector(".ts-petition-small-hand").style.color=color(user);
 root.querySelector("button").addEventListener("click",e=>{const button=e.currentTarget;button.disabled=true;void serialize(async()=>{if(!isPrimary())return;const current=pending();if(current[row.userId]?.id!==row.id){updateQueue(current);return;}const next=acknowledgePetition(current,row.userId,row.id);await game.settings.set(ID,QUEUE,next);updateQueue(next);}).finally(()=>{if(button.isConnected)button.disabled=false;});});
 document.body.append(root);gmPrompt=root;
}
export function validPriorityTransmission(row,user,now=Date.now()){
 return !!row&&typeof row.id==="string"&&row.id.length>0&&row.userId===user?.id&&user.isGM===true&&Number.isFinite(row.created)&&now-row.created>=-5000&&now-row.created<PRIORITY_MS;
}
function showPriority(row){
 const user=game.users.get(row?.userId);
 if(!validPriorityTransmission(row,user)||row.id===prioritySeen)return;
 prioritySeen=row.id;
 clearTimeout(priorityTimer);priorityNotice?.remove();
 const node=document.createElement("div");node.className="ts-priority-transmission";node.setAttribute("role","status");node.setAttribute("aria-live","polite");
 node.innerHTML='<div class="ts-priority-sweep" aria-hidden="true"></div><div class="ts-priority-content"><div class="ts-priority-emblem">'+SIDE_EMBLEM+'</div><div class="ts-priority-text"><small>S.I.D.E. // PRIORITY TRANSMISSION</small><strong>Hold that thought, agents.</strong><span>The System is issuing a priority communication.</span></div><div class="ts-priority-hand">'+HAND+'</div></div>';
 document.body.append(node);priorityNotice=node;
 priorityTimer=setTimeout(()=>{node.remove();if(priorityNotice===node)priorityNotice=null;},PRIORITY_MS);
 void playCue(true);
}
async function issuePriority(){
 if(!game.user.isGM||prioritySending)return;
 const previous=game.settings.get(ID,PRIORITY);
 if(validPriorityTransmission(previous,game.users.get(previous?.userId)))return;
 prioritySending=true;
 try{
  const row={id:foundry.utils.randomID(),userId:game.user.id,created:Date.now()};
  // The world setting is GM-writeable only. Do not accept priority commands over the player request socket.
  await game.settings.set(ID,PRIORITY,row);
  showPriority(row);
 }catch(e){console.error(ID,"Priority transmission",e);ui.notifications.error("Could not issue the S.I.D.E. priority transmission.");}
 finally{prioritySending=false;}
}
function receive(msg){
 if(msg?.type!==TYPE||msg.action!=="request"||!isPrimary())return;
 const user=game.users.get(msg.userId);if(!user?.active||user.isGM)return;
 void serialize(async()=>{
  if(!isPrimary())return;
  const current=pending();if(current[user.id])return;
  const id=foundry.utils.randomID(),next=addPetition(current,user.id,id,Date.now());
  await game.settings.set(ID,QUEUE,next);updateQueue(next);
 });
}
async function requestPetition(){
 if(playerPrompt||submitting)return;
 if(game.user.isGM){await issuePriority();return;}
 if(queue[game.user.id]){ui.notifications.info("S.I.D.E. // Your petition is awaiting acknowledgment.");return;}
 if(!primaryGM()){ui.notifications.warn("S.I.D.E. // No active GM is available to acknowledge your petition.");return;}
 playerPrompt=true;
 try{
  const yes=await foundry.applications.api.DialogV2.confirm({classes:["ts-holographic-dialog","ts-petition-dialog"],window:{title:"S.I.D.E. // Official Petition Request"},position:{width:460},content:sideBrand()+'<div class="ts-petition-kicker">COMMUNICATION PROTOCOL · REQUEST THE FLOOR</div><h2>Petition for attention</h2><p>This petition signals to everyone that you have something to contribute. All participants are encouraged to raise their hand whenever they have an idea, question, or something they would like to share.</p><p>Your request will notify the group and remain pending until the Game Master acknowledges it.</p>',yes:{label:"Submit Petition",icon:"fa-solid fa-hand"},no:{label:"Cancel"}});
  if(!yes)return;
  if(!primaryGM()){ui.notifications.warn("S.I.D.E. // No active GM is available.");return;}
  if(queue[game.user.id])return;
  submitting=true;game.socket.emit(CHANNEL,{type:TYPE,action:"request",userId:game.user.id});
  clearTimeout(submitTimer);submitTimer=setTimeout(()=>{if(submitting){submitting=false;ui.notifications.warn("S.I.D.E. // Petition was not received. You may try again.");}},6000);
 }catch(e){console.error(ID,"Petition request",e);}finally{playerPrompt=false;}
}
Hooks.once("init",()=>{
 game.settings.register(ID,PRIORITY,{scope:"world",config:false,type:Object,default:{},onChange:v=>{if(ready)showPriority(v);}});
 game.settings.register(ID,"priorityPetitionSound",{name:"S.I.D.E. GM priority alert sound",hint:"Select a distinct alert audio file; leave blank for the built-in priority chime. Uses the personal petition alert volume.",scope:"world",config:true,type:String,filePicker:"audio",default:""});
 game.settings.register(ID,QUEUE,{scope:"world",config:false,type:Object,default:{},onChange:v=>{if(ready)updateQueue(v);}});
 game.settings.register(ID,"petitionSound",{name:"S.I.D.E. petition alert sound",hint:"Select an audio file; leave blank for the built-in holographic chime.",scope:"world",config:true,type:String,filePicker:"audio",default:""});
 game.settings.register(ID,"petitionVolume",{name:"S.I.D.E. petition alert volume",hint:"Personal alert volume; set to 0 to mute.",scope:"client",config:true,type:Number,range:{min:0,max:100,step:5},default:65});
 game.settings.register(ID,"petitionDuration",{name:"S.I.D.E. raised-hand display duration",hint:"Seconds the raised hand remains visible.",scope:"world",config:true,type:Number,range:{min:2,max:10,step:1},default:3});
 game.keybindings.register(ID,"raiseHand",{name:"Raise hand · S.I.D.E. petition",hint:"Players submit a petition; GMs issue an immediate S.I.D.E. priority transmission.",editable:[{key:"KeyR"}],repeat:false,onDown:()=>{void requestPetition();return true;}});
});
Hooks.once("ready",()=>{
 ready=true;game.socket.on(CHANNEL,receive);updateQueue(pending(),{announceNew:false});
 document.addEventListener("pointerdown",unlockAudio,{once:true,capture:true});
 document.addEventListener("keydown",unlockAudio,{once:true,capture:true});
});
Hooks.on("userConnected",()=>{if(ready)renderGM();});
Hooks.on("updateUser",user=>{for(const n of notices.values())if(n.row.userId===user.id)n.node.style.color=color(user);if(gmPrompt?.isConnected){const row=petitionOrder(queue)[0];if(row?.userId===user.id)gmPrompt.querySelector(".ts-petition-small-hand").style.color=color(user);}});
