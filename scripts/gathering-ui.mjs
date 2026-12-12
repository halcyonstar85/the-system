import {playEnchantedFishingCue} from "./enchanted-fishing-audio.mjs";
import {positiveXPChanges} from "./playtest-rewards.mjs";
import {tileContains,tileCenter,clientToMap,canvasView} from "./map-geometry.mjs";
import {rarityAttribute,normalizeRarity,RARITY_COLORS} from "./item-rarity-frame.mjs";
const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const tiers=["common","uncommon","rare","epic","legendary","mythic"];
const cap=x=>String(x??"").replace(/^./,c=>c.toUpperCase());
const labels={loot:"Loot Acquired",harvesting:"Botanical Gathering",mining:"Mining",fishing:"Fishing",corpse:"Harvesting",archaeology:"Excavation"};
let selector=null,audio=null,rewardFrame=0;
const rewardStacks=new Map();
// Capture the exact token at the start of a gathering operation, so changing the
// selection during a roll or GM socket request cannot move the reward elsewhere.
export function chooseGatheringToken(tokens,actorUuid,preferred=null){
 const matching=tokens.filter(t=>t.actor?.uuid===actorUuid&&t.visible!==false&&!t.document?.hidden);
 const controlled=matching.filter(t=>t.controlled),pool=controlled.length?controlled:matching;
 if(preferred&&Number.isFinite(preferred.x)&&Number.isFinite(preferred.y))return [...pool].sort((a,b)=>Math.hypot((a.center?.x??a.document.x)-preferred.x,(a.center?.y??a.document.y)-preferred.y)-Math.hypot((b.center?.x??b.document.x)-preferred.x,(b.center?.y??b.document.y)-preferred.y))[0]??null;
 return pool[0]??null;
}
export function gatheringRewardAnchor(actor,preferred=null){
 if(!actor||!canvas?.ready||!canvas.scene)return null;
 const token=chooseGatheringToken(canvas.tokens?.placeables??[],actor.uuid,preferred);
 return token?{sceneId:canvas.scene.id,tokenId:token.id,actorUuid:actor.uuid}:null;
}
export function rewardHeadPoint(token,gridSize=100){
 const doc=token.document??token,w=Number(token.w??Number(doc.width)*gridSize),h=Number(token.h??Number(doc.height)*gridSize);
 const x=Number(token.x??doc.x),y=Number(token.y??doc.y);
 return {x:x+w/2,y:y};
}
function positionRewardStack(entry){
 const {el,anchor}=entry;
 if(!canvas?.ready||canvas.scene?.id!==anchor.sceneId){el.remove();return false;}
 const token=canvas.tokens?.get(anchor.tokenId);
 if(!token||token.actor?.uuid!==anchor.actorUuid||token.document?.hidden){el.remove();return false;}
 if(token.visible===false){el.style.visibility="hidden";return true;}
 const world=rewardHeadPoint(token,canvas.scene.grid?.size??100);
 const view=document.getElementById("board")??canvas.app?.canvas??canvas.app?.view;
 let point;
 if(typeof canvas.clientCoordinatesFromCanvas==="function")point=canvas.clientCoordinatesFromCanvas(world);
 else if(view&&canvas.stage?.worldTransform){
  const screen=canvas.stage.worldTransform.apply(world),rect=view.getBoundingClientRect(),renderer=canvas.app?.renderer?.screen;
  point={x:rect.left+screen.x*rect.width/(renderer?.width||rect.width),y:rect.top+screen.y*rect.height/(renderer?.height||rect.height)};
 }
 if(!point||!Number.isFinite(point.x)||!Number.isFinite(point.y)){el.style.visibility="hidden";return true;}
 const rect=view?.getBoundingClientRect()??{left:0,top:0,right:innerWidth,bottom:innerHeight};
 const visible=point.x>=rect.left&&point.x<=rect.right&&point.y>=rect.top&&point.y<=rect.bottom;
 el.style.visibility=visible?"visible":"hidden";
 if(visible){const half=el.offsetWidth/2;el.style.left=Math.max(rect.left+half+4,Math.min(rect.right-half-4,point.x))+"px";el.style.top=(point.y-12)+"px";}
 return true;
}
function followRewards(){
 rewardFrame=0;
 for(const [key,entry] of rewardStacks)if(!entry.el.isConnected||!entry.el.childElementCount||(entry.anchor&&!positionRewardStack(entry))){entry.el.remove();rewardStacks.delete(key);}
 if(rewardStacks.size)rewardFrame=requestAnimationFrame(followRewards);
}
function getRewardStack(anchor){
 const key=anchor?anchor.sceneId+":"+anchor.tokenId:"fallback";
 let entry=rewardStacks.get(key);
 if(entry?.el.isConnected)return entry;
 const el=document.createElement("div");el.className="ts-gather-reward-stack"+(anchor?" anchored":"");el.setAttribute("aria-live","polite");
 if(anchor)el.style.visibility="hidden";
 document.body.append(el);entry={el,anchor,key};rewardStacks.set(key,entry);
 return entry;
}
export function unlockGatheringAudio(){
 try{const C=globalThis.AudioContext??globalThis.webkitAudioContext;if(!C)return;if(!audio)audio=new C();if(audio.state==="suspended")audio.resume().catch(()=>{});}catch{}
}
// Original local procedural Foley. No network assets or copyrighted recordings.
export function gatheringSound(kind,rarity="common",gainScale=1){
 try{
  if(!audio||audio.state!=="running")return;
  const now=audio.currentTime,volume=kind.startsWith("shop-")?.085:kind.startsWith("enchanted-fishing-")?.12:.24,output=audio.createGain();output.gain.value=volume*Math.max(0,Math.min(1,Number(gainScale)||0));output.connect(audio.destination);
  const noise=(time,duration,frequency,q,amp,mode="bandpass",end=frequency)=>{
   const n=Math.ceil(audio.sampleRate*duration),buffer=audio.createBuffer(1,n,audio.sampleRate),data=buffer.getChannelData(0);for(let i=0;i<n;i++)data[i]=Math.random()*2-1;
   const src=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain();src.buffer=buffer;filter.type=mode;filter.Q.value=q;filter.frequency.setValueAtTime(frequency,time);filter.frequency.exponentialRampToValueAtTime(Math.max(20,end),time+duration);gain.gain.setValueAtTime(.0001,time);gain.gain.exponentialRampToValueAtTime(amp,time+.009);gain.gain.exponentialRampToValueAtTime(.0001,time+duration);src.connect(filter);filter.connect(gain);gain.connect(output);src.start(time);src.stop(time+duration);
  };
  const tone=(time,duration,hz,amp,type="sine",end=hz)=>{
   const osc=audio.createOscillator(),gain=audio.createGain();osc.type=type;osc.frequency.setValueAtTime(hz,time);osc.frequency.exponentialRampToValueAtTime(end,time+duration);gain.gain.setValueAtTime(.0001,time);gain.gain.exponentialRampToValueAtTime(amp,time+.008);gain.gain.exponentialRampToValueAtTime(.0001,time+duration);osc.connect(gain);gain.connect(output);osc.start(time);osc.stop(time+duration);
  };
  if(kind.startsWith("enchanted-fishing-")){
   const ms=playEnchantedFishingCue(kind,now,tone,noise);
   if(ms)setTimeout(()=>output.disconnect(),ms);else output.disconnect();return;
  }
  if(kind==="shop-category-open"||kind==="shop-category-close"){
   const down=kind==="shop-category-open";
   noise(now,.035,down?2250:3200,1.4,.62,"bandpass",down?850:1450);
   tone(now,.048,down?190:320,.28,"triangle",down?100:190);
   noise(now+.035,.023,down?3400:2100,1.2,.24,"bandpass",1200);
   setTimeout(()=>output.disconnect(),160);return;
  }
  if(kind==="shop-transaction"){
   // Short drawer clack, spring mechanism, and bright register bell.
   noise(now,.045,850,1,.55,"bandpass",300);tone(now,.075,165,.25,"triangle",85);
   for(let i=0;i<3;i++)noise(now+.05+i*.029,.025,2100+i*400,1.3,.24,"bandpass",850);
   for(const [offset,hz,amp] of [[.125,1318.51,.38],[.18,1567.98,.23]]){
    tone(now+offset,.65,hz,amp);tone(now+offset,.35,hz*2.01,amp*.33);tone(now+offset,.19,hz*2.76,amp*.14);
   }
   setTimeout(()=>output.disconnect(),1000);return;
  }
  if(kind==="shop-open"||kind==="shop-close"){
   // Small brass door bell: a short uneven double strike, with gently
   // decaying inharmonic partials. Leaving reverses the pitch contour.
   const entering=kind==="shop-open",strikes=entering?[[0,880,.22],[.115,1046.5,.15]]:[[0,1046.5,.17],[.14,783.99,.13]];
   for(const [offset,hz,amp] of strikes){
    tone(now+offset,.66,hz,amp);
    tone(now+offset,.40,hz*2.01,amp*.39);
    tone(now+offset,.25,hz*2.74,amp*.20);
    tone(now+offset,.15,hz*4.08,amp*.09);
    noise(now+offset,.035,2600,1.5,amp*.15,"bandpass",1800);
   }
   setTimeout(()=>output.disconnect(),1000);return;
  }
  if(kind==="rune"){tone(now,1.65,659.25,.14,"sine");tone(now+.11,1.85,987.77,.085,"sine");tone(now+.28,1.65,1318.51,.045,"sine");tone(now+.52,1.25,1567.98,.025,"sine");setTimeout(()=>output.disconnect(),2500);return;}
  if(kind==="fish-discovery"){[523.25,659.25,783.99,1046.5].forEach((hz,i)=>{tone(now+i*.115,.43,hz,.19,"sine");tone(now+i*.115,.25,hz*2,.035,"sine");});tone(now+.47,.72,523.25,.075,"sine");tone(now+.47,.72,659.25,.075,"sine");tone(now+.47,.72,1046.5,.12,"sine");setTimeout(()=>output.disconnect(),1400);return;}
  if(kind==="fish-cast"){noise(now,.30,3000,.7,.38,"bandpass",680);noise(now+.27,.15,850,.8,.20,"lowpass",330);tone(now+.26,.09,520,.05,"sine",160);}
  else if(kind==="fish-reel"||kind==="fish-empty"||kind==="fish-miss"){const count=kind==="fish-reel"?7:12;for(let i=0;i<count;i++){const t=now+i*.035;noise(t,.028,2200,.85,.22,"bandpass",1100);tone(t,.022,720+(i%3)*100,.06,"triangle",410);}if(kind!=="fish-reel"){noise(now+.33,.20,1400,.7,.32,"bandpass",380);tone(now+.40,.10,280,.06,"sine",90);}}
  else if(kind==="fish-bite"){for(const offset of [0,.20,.39]){noise(now+offset,.11,1550,.75,.13,"bandpass",440);tone(now+offset+.015,.075,410,.024,"sine",145);}noise(now+.04,.23,660,.7,.09,"lowpass",230);}
  else if(kind==="fish-splash"){noise(now,.38,950,.6,.65,"lowpass",220);noise(now+.025,.27,2900,.85,.38,"bandpass",520);for(let i=0;i<5;i++)tone(now+i*.039,.15,420+i*65,.075,"sine",115+i*16);}
  else if(kind==="mining"){for(const t of [0,.19]){noise(now+t,.15,1450,1,.7,"bandpass",550);tone(now+t,.16,1020,.22,"triangle",720);tone(now+t,.12,215,.23,"sine",90);}}
  else if(kind==="fishing"){noise(now,.37,680,.65,.65,"lowpass",220);noise(now+.04,.2,2200,.8,.3,"bandpass",560);for(let i=0;i<4;i++)tone(now+.04+i*.035,.12,300+i*55,.08,"sine",105+i*22);}
  else if(kind==="corpse"){noise(now,.24,500,.7,.45,"lowpass",210);noise(now+.08,.19,1300,1,.18,"bandpass",800);}
  else{for(let i=0;i<5;i++)noise(now+i*.055,.18,1800+i*290,.6,.24,"highpass",900+i*180);}
  if(kind.startsWith("fish-")){setTimeout(()=>output.disconnect(),1000);return;}
  const tier=tiers.indexOf(normalizeRarity(rarity));
  if(tier>=1){const notes=tier>=4?[523.25,659.25,783.99,1046.5]:tier>=2?[523.25,659.25,783.99]:[659.25,880];notes.forEach((hz,i)=>tone(now+.27+i*.095,.26,hz,.12+tier*.018,"sine"));}
  setTimeout(()=>output.disconnect(),1600);
 }catch(e){console.debug("The System gathering audio",e);}
}
export function rewardRow(id,material,quantity,img){return {id,name:material?.name??id,rarity:normalizeRarity(material?.rarity)||"common",quantity:Number(quantity)||0,img:img??material?.img};}
export function showGatheringRewards(kind,rows,{note="",anchor=null,sound=true,broadcast=true}={}){
 const list=(rows??[]).filter(r=>r.quantity>0);if(!list.length)return;
 const top=list.reduce((a,b)=>tiers.indexOf(b.rarity)>tiers.indexOf(a.rarity)?b:a,list[0]).rarity;
 if(sound)gatheringSound(kind,top);
 if(broadcast&&anchor)game.socket.emit("module.the-system",{type:"sharedGatheringReward",sender:game.user.id,kind,rows:list,note,anchor});
 const entry=getRewardStack(anchor),rewards=entry.el;
 const card=document.createElement("section");card.className="ts-gather-reward";card.dataset.tier=top;card.style.setProperty("--gather-color",RARITY_COLORS[top]??RARITY_COLORS.common);
 card.innerHTML='<div class="ts-gather-reward-head"><span>'+esc(labels[kind]??"Gathering")+' · SUCCESS</span><button type="button" aria-label="Dismiss reward">×</button></div>'+list.map(r=>'<div class="ts-gather-reward-row" style="--item-color:'+RARITY_COLORS[r.rarity]+'"><img'+rarityAttribute(r.rarity)+' src="'+esc(r.img||"icons/svg/item-bag.svg")+'" alt=""><div><b>'+esc(r.name)+'</b><small>'+esc(cap(r.rarity))+'</small></div><strong>×'+esc(r.quantity)+'</strong></div>').join("")+(note?'<div class="ts-gather-reward-note">'+esc(note)+'</div>':"");
 const close=()=>{card.remove();if(!rewards.childElementCount){rewards.remove();if(rewardStacks.get(entry.key)===entry)rewardStacks.delete(entry.key);}};card.querySelector("button").onclick=close;rewards.append(card);
 while(rewards.childElementCount>5)rewards.firstElementChild.remove();
 if(anchor)positionRewardStack(entry);if(!rewardFrame)rewardFrame=requestAnimationFrame(followRewards);
 const duration=tiers.indexOf(top)>=2?6500:4000;setTimeout(()=>{if(card.isConnected){card.classList.add("leaving");setTimeout(close,220);}},duration);
}
export function selectGatherNode(actor,rows){
 if(selector?.isConnected)selector.close();
 return new Promise(resolve=>{
  let choice=null;const root=document.createElement("dialog");selector=root;root.className="ts-gather-selector";root.setAttribute("aria-label","Nearby resources");
  root.innerHTML='<header><div><b>NEARBY RESOURCES</b><small>'+esc(actor.name)+'</small></div><button type="button" data-close aria-label="Close">×</button></header><div class="ts-gather-node-list">'+rows.map(r=>'<button type="button" class="ts-gather-node" data-node="'+esc(r.node.id)+'" '+(r.allowed?"":"disabled")+'><img'+rarityAttribute(r.rarity)+' src="'+esc(r.img)+'" alt=""><span><b>'+esc(r.node.name)+'</b><small>'+esc(cap(r.rarity))+(r.showRank?' · Rank '+esc(r.node.rank??1):'')+'</small><small>'+esc(r.allowed?r.remaining+" attempt"+(r.remaining===1?"":"s")+" · "+(r.dc?"Survival DC "+r.dc:"Guaranteed"):r.reason)+'</small></span><i class="fas fa-'+(r.allowed?"hand":"lock")+'"></i></button>').join("")+'</div>';
  document.body.append(root);
  root.addEventListener("click",e=>{const b=e.target.closest("button");if(!b||b.disabled)return;if(b.hasAttribute("data-close"))root.close();else if(b.dataset.node){choice=b.dataset.node;root.close();}});
  root.addEventListener("close",()=>{root.remove();if(selector===root)selector=null;resolve(choice);},{once:true});root.showModal();
 });
}
// Geometry is separate for deterministic regression tests. A tile is clicked on its
// actual footprint, not its full gathering radius. Legacy positioned spots use a cell.
export function hitGatherNode(point,nodes,tileFor,gridSize=100){
 const hits=[];for(const n of nodes){if(!Number.isFinite(n.x)||!Number.isFinite(n.y)||n.hidden)continue;const tile=n.tileId?tileFor(n.tileId):null;if(n.tileId&&!tile||tile?.hidden)continue;
  if(tile){const center=tileCenter(tile);if(center&&tileContains(tile,point))hits.push({node:n,distance:Math.hypot(point.x-center.x,point.y-center.y)});continue;}
  const dx=point.x-n.x,dy=point.y-n.y;if(Math.abs(dx)<=gridSize/2&&Math.abs(dy)<=gridSize/2)hits.push({node:n,distance:Math.hypot(dx,dy)});
 }return hits.sort((a,b)=>a.distance-b.distance)[0]?.node??null;
}
export function installGatherClicks(api){
 let pressed=null,board=null,oldCursor="";const busy=new Set();
 const blocked=c=>busy.has(c.actor.uuid)&&!c.cancel;
 function clearCursor(){if(board){board.style.cursor=oldCursor;board=null;}}
 function candidate(e){
  if(!canvas?.ready||!canvas.scene||!canvas.tokens?.active||game.paused&&!game.user.isGM||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return null;
  const view=canvasView(canvas);if(!view||e.target!==view)return null;
  const tokens=(canvas.tokens.controlled??[]).filter(t=>t.actor?.isOwner&&t.actor.type==="character"&&!t.document.hidden);
  const actors=[...new Map(tokens.map(t=>[t.actor.uuid,t.actor])).values()];if(actors.length!==1)return null;
  const point=clientToMap(canvas,{x:e.clientX,y:e.clientY},view);if(!point)return null;
  const special=api.specialAt?.(actors[0],point);if(special)return {actor:actors[0],node:special,scene:canvas.scene.id,view,special:true};
  // Do not steal token selection, token dragging, or clicks through fog.
  if((canvas.tokens.placeables??[]).some(t=>t.visible!==false&&(!t.document.hidden||game.user.isGM)&&point.x>=t.document.x&&point.x<=t.document.x+Number(t.w??t.document.width*(canvas.scene.grid?.size??100))&&point.y>=t.document.y&&point.y<=t.document.y+Number(t.h??t.document.height*(canvas.scene.grid?.size??100))))return null;
  const n=hitGatherNode(point,api.nodes(actors[0]),id=>canvas.scene.tiles.get(id),canvas.scene.grid?.size??100);if(!n||!["harvesting","mining","fishing","archaeology"].includes(n.profession))return null;
  if(!game.user.isGM&&canvas.visibility?.tokenVision&&(!canvas.visibility.testVisibility({x:n.x,y:n.y},{tolerance:2})))return null;
  const cancel=!!api.cancelFishing?.(actors[0],n);if(!cancel){const status=api.access(actors[0],n);if(!status.allowed)return null;}
  return {actor:actors[0],node:n,scene:canvas.scene.id,view,cancel};
 }
 document.addEventListener("pointerdown",e=>{
  unlockGatheringAudio();if(e.button!==0)return;let c;try{c=candidate(e);}catch{return;}if(!c||blocked(c))return;pressed={...c,pointer:e.pointerId,x:e.clientX,y:e.clientY};e.preventDefault();e.stopImmediatePropagation();
 },true);
 document.addEventListener("pointerup",e=>{
  if(!pressed||pressed.pointer!==e.pointerId)return;const start=pressed;pressed=null;e.preventDefault();e.stopImmediatePropagation();
  if(Math.hypot(e.clientX-start.x,e.clientY-start.y)>6||blocked(start))return;let c;try{c=candidate(e);}catch{return;}
  if(!c||c.scene!==start.scene||c.actor.uuid!==start.actor.uuid||c.node.id!==start.node.id)return;
  if(start.cancel){if(c.cancel)Promise.resolve(api.gather(c.actor,c.node)).catch(err=>ui.notifications.warn(err.message));return;}
  if(blocked(c))return;busy.add(c.actor.uuid);Promise.resolve(c.special?api.special(c.actor,c.node):api.gather(c.actor,c.node)).catch(err=>ui.notifications.warn(err.message)).finally(()=>busy.delete(c.actor.uuid));
 },true);
 document.addEventListener("pointercancel",()=>{pressed=null;clearCursor();},true);
 document.addEventListener("pointermove",e=>{if(pressed)return;let c;try{c=candidate(e);}catch{}if(c&&!blocked(c)){if(board!==c.view){clearCursor();board=c.view;oldCursor=board.style.cursor;}board.style.cursor="pointer";}else clearCursor();},true);
 window.addEventListener("blur",()=>{pressed=null;clearCursor();});
}

const xpSnapshots=new Map();
function readXP(actor){
 const out={character:Number(actor.system?.details?.xp?.value??0)};
 for(const [key,value] of Object.entries(actor.getFlag("the-system","professions")?.learned??{}))out[key]=Number(value?.xp??0);
 return out;
}
function rememberXP(actor){if(actor?.type==="character")xpSnapshots.set(actor.uuid,readXP(actor));}
function showXP(actor,changes){
 if(!changes.length)return;
 const anchor=gatheringRewardAnchor(actor);if(!anchor)return;
 const entry=getRewardStack(anchor);
 for(const {key,amount} of changes){
  const el=document.createElement("div");el.className="ts-floating-xp";el.textContent="+"+amount+" "+(key==="character"?"XP":cap(key)+" XP");entry.el.append(el);
  setTimeout(()=>el.remove(),1900);
 }
 positionRewardStack(entry);if(!rewardFrame)rewardFrame=requestAnimationFrame(followRewards);
}
if(globalThis.Hooks){
 Hooks.once("ready",()=>{
  for(const actor of game.actors)rememberXP(actor);
  game.socket.on("module.the-system",message=>{
   if(message?.type!=="sharedGatheringReward"||message.sender===game.user.id||message.anchor?.sceneId!==canvas.scene?.id||!Object.hasOwn(labels,message.kind)||!Array.isArray(message.rows))return;
   const token=canvas.tokens?.get(message.anchor.tokenId),sender=game.users.get(message.sender);
   if(!token||token.document.hidden||token.visible===false||token.actor?.uuid!==message.anchor.actorUuid||!sender||!token.actor.testUserPermission(sender,"OWNER"))return;
   const rows=message.rows.slice(0,40).filter(r=>r&&tiers.includes(r.rarity)&&Number.isFinite(Number(r.quantity))&&Number(r.quantity)>0);
   showGatheringRewards(message.kind,rows,{anchor:message.anchor,note:String(message.note??"").slice(0,300),sound:false,broadcast:false});
  });
 });
 Hooks.on("canvasReady",()=>{for(const token of canvas.tokens?.placeables??[])rememberXP(token.actor);});
 Hooks.on("createActor",rememberXP);
 Hooks.on("updateActor",actor=>{
  if(actor.type!=="character")return;
  const before=xpSnapshots.get(actor.uuid),after=readXP(actor);xpSnapshots.set(actor.uuid,after);
  if(before&&!actor.getFlag("the-system","draft"))showXP(actor,positiveXPChanges(before,after));
 });
 Hooks.on("deleteActor",actor=>xpSnapshots.delete(actor.uuid));
}
