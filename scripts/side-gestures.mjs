const ID="the-system", CHANNEL="module."+ID, TYPE="side-gesture-v1";
const SEND_MS=65, HEARTBEAT_MS=1000, EXPIRE_MS=3500, PING_MS=700;
const hands=new Map(),markers=new Set(),lastPing=new Map();
let active=false, board=null, overlay=null, frame=0, interval=0, lastClient=null, point=null, shown=false, lastSent=0, dirty=false, localScene=null;
const HAND='<svg viewBox="0 0 70 86" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs><linearGradient id="hand-fill" x1="0%" y1="0%" x2="0%" y2="100%"><stop stop-color="currentColor" stop-opacity=".50"/><stop offset="1" stop-color="currentColor" stop-opacity=".16"/></linearGradient></defs><path d="M27 77 25 65 11 49Q7 44 11 40Q15 36 20 40L27 47 27 13Q27 6 33 6Q39 6 39 13V36L40 28Q42 24 47 26Q50 27 50 32V39L52 32Q55 29 59 32Q62 34 62 40V46Q65 42 68 46L68 55Q68 62 61 70L57 77Z" fill="url(#hand-fill)" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><g stroke="currentColor" stroke-width=".8" opacity=".45"><path d="M28 19h10M28 24h10M28 29h10M28 34h10M28 39h10M21 45h46M16 50h51M21 55h45M26 60h39M29 65h33M28 70h30"/></g><path d="M27 77h30M31 82h22" stroke="currentColor" stroke-width="2.5" fill="none"/><circle cx="33" cy="6" r="3" fill="currentColor" stroke="currentColor" stroke-width="1"/></svg>';
const sceneKey=()=>canvas.ready&&canvas.scene?{scene:canvas.scene.id,level:canvas.level?.id??null}:null;
export function sameGestureScene(a,b){return !!a&&!!b&&a.scene===b.scene&&(a.level??null)===(b.level??null);}
export function validGesturePoint(p){return !!p&&typeof p.x==="number"&&typeof p.y==="number"&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&Math.abs(p.x)<1e7&&Math.abs(p.y)<1e7;}
export function gestureColor(value){
 const raw=String(value?.css??value??"").trim();
 if(/^#[0-9a-f]{6}$/i.test(raw))return raw.toLowerCase();
 if(/^#[0-9a-f]{3}$/i.test(raw))return "#"+[...raw.slice(1)].map(c=>c+c).join("").toLowerCase();
 const n=typeof value==="number"||typeof value==="object"&&value!==null?Number(value):/^0x[0-9a-f]{1,6}$/i.test(raw)?Number(raw):NaN;
 return Number.isInteger(n)&&n>=0&&n<=0xffffff?"#"+n.toString(16).padStart(6,"0"):"#70d6ff";
}
function userColor(user){return gestureColor(user?.color);}
function send(action,extra={}){const scene=action==="hide"?(localScene??sceneKey()):(sceneKey()??localScene);if(!scene)return;game.socket.emit(CHANNEL,{type:TYPE,action,user:game.user.id,...scene,...extra});}
export function gestureHitsBoard(board,target){
 return !!board&&!!target&&(target===board||board.contains(target));
}
function onBoard(e){
 if(!board?.isConnected||!e||!Number.isFinite(e.clientX)||!Number.isFinite(e.clientY))return false;
 // Re-check the actual hit target: the UI can move or rerender without a mouse move.
 const target=document.elementFromPoint(e.clientX,e.clientY);
 return gestureHitsBoard(board,target);
}
function makeOverlay(){
 if(overlay?.isConnected)return overlay;
 overlay=document.createElement("div");overlay.className="ts-gesture-overlay";overlay.setAttribute("aria-hidden","true");document.body.append(overlay);return overlay;
}
function createHand(user){
 const node=document.createElement("div");node.className="ts-gesture-hand";node.style.color=userColor(user);
 // Each SVG gradient must have a unique ID in the document.
 const id="ts-hand-"+user.id;node.innerHTML=HAND.replaceAll("hand-fill",id);
 const name=document.createElement("span");name.className="ts-gesture-name";name.textContent=user.name;node.append(name);makeOverlay().append(node);return node;
}
function removeHand(id){hands.get(id)?.node.remove();hands.delete(id);}
function updateHand(user,p,local=false){
 if(!validGesturePoint(p))return;
 let h=hands.get(user.id);
 if(!h){h={node:createHand(user),x:p.x,y:p.y,tx:p.x,ty:p.y,local,seen:performance.now()};hands.set(user.id,h);}
 h.tx=p.x;h.ty=p.y;h.seen=performance.now();h.node.style.color=userColor(user);
 if(local){h.x=p.x;h.y=p.y;draw(h);}
 wake();
}
function draw(h){
 if(!canvas.ready)return;
 const p=canvas.clientCoordinatesFromCanvas({x:h.x,y:h.y});
 if(!validGesturePoint(p))return;
 h.node.style.transform="translate3d("+p.x+"px,"+p.y+"px,0)";
 h.node.hidden=p.x<0||p.y<0||p.x>innerWidth||p.y>innerHeight;
}
function tick(now){
 frame=0;
 for(const [id,h] of hands){
  if(!h.local&&(!game.users.get(id)?.active||now-h.seen>EXPIRE_MS)){removeHand(id);continue;}
  if(!h.local){h.x+=(h.tx-h.x)*.38;h.y+=(h.ty-h.y)*.38;}
  draw(h);
 }
 for(const m of markers){
  if(now>=m.end){m.node.remove();markers.delete(m);continue;}
  draw(m);
 }
 if(hands.size||markers.size)wake();
}
function wake(){if(!frame)frame=requestAnimationFrame(tick);}
function pointerPoint(e){
 if(!canvas.ready||!canvas.scene)return null;
 const p=canvas.canvasCoordinatesFromClient({x:e.clientX,y:e.clientY});
 return validGesturePoint(p)?{x:p.x,y:p.y}:null;
}
function hideLocal(){
 point=null;dirty=false;removeHand(game.user.id);
 if(shown){shown=false;send("hide");}
}
function updateLocal(e){
 if(!active)return;
 if(!onBoard(e)){hideLocal();return;}
 const p=pointerPoint(e);if(!p)return;
 point=p;dirty=true;updateHand(game.user,p,true);flush();
}
function flush(){
 if(!active||!point)return;
 if(lastClient&&!onBoard(lastClient)){hideLocal();return;}
 const now=performance.now();
 if(shown&&(!dirty||now-lastSent<SEND_MS)&&now-lastSent<HEARTBEAT_MS)return;
 send("hand",point);shown=true;dirty=false;lastSent=now;
}
function stop(){
 if(!active)return;
 hideLocal();active=false;clearInterval(interval);interval=0;
 board?.classList.remove("ts-gesture-active");localScene=null;
}
function toggle(){
 if(active){stop();return true;}
 if(!canvas.ready||!canvas.scene||!board)return false;
 active=true;localScene=sceneKey();board.classList.add("ts-gesture-active");
 interval=setInterval(flush,SEND_MS);
 if(lastClient&&onBoard(lastClient))updateLocal(lastClient);
 return true;
}
function allowPull(user){return !!user?.isGM||!!game.settings.get(ID,"gesturePlayerPull");}
function showPullMarker(user,p){
 const node=document.createElement("div");node.className="ts-gesture-pull";node.style.color=userColor(user);
 const img=document.createElement("span");img.className="ts-gesture-pull-symbol";node.append(img);makeOverlay().append(node);
 const marker={node,userId:user.id,x:p.x,y:p.y,end:performance.now()+2400};markers.add(marker);draw(marker);wake();
}
function displayPing(user,p,pull){
 const now=performance.now(),previous=lastPing.get(user.id)??-Infinity;
 if(now-previous<PING_MS)return;lastPing.set(user.id,now);
 const wantsPull=pull&&allowPull(user);
 if(wantsPull){
  showPullMarker(user,p);
  Promise.resolve(canvas.animatePan({x:p.x,y:p.y,duration:550})).catch(e=>console.warn(ID,"Gesture pan",e));
 }else{
  const color=userColor(user),options={style:"pulse",color,color2:color};
  const controls=canvas.controls;
  const draw=canvas.isOffscreen(p)?controls.drawOffscreenPing:controls.drawPing;
  Promise.resolve(draw.call(controls,p,options)).catch(e=>console.warn(ID,"Gesture ping",e));
 }
}
function receive(msg){
 if(msg?.type!==TYPE||msg.user===game.user.id||!sameGestureScene(msg,sceneKey()))return;
 const user=game.users.get(msg.user);if(!user?.active)return;
 if(msg.action==="hide"){removeHand(user.id);return;}
 if(!validGesturePoint(msg))return;
 const p={x:msg.x,y:msg.y};
 if(msg.action==="hand")updateHand(user,p);
 else if(msg.action==="ping"||msg.action==="pull")displayPing(user,p,msg.action==="pull");
}
function capture(e){
 if(!active||!onBoard(e)||![0,2].includes(e.button))return;
 e.preventDefault();e.stopImmediatePropagation();
 if(e.type!=="pointerdown")return;
 const p=pointerPoint(e);if(!p)return;
 const pull=e.button===2&&allowPull(game.user);
 if(performance.now()-(lastPing.get(game.user.id)??-Infinity)<PING_MS)return;
 send(pull?"pull":"ping",p);displayPing(game.user,p,pull);
}
function clearScene(){
 stop();for(const id of [...hands.keys()])removeHand(id);
 for(const m of markers)m.node.remove();markers.clear();lastPing.clear();
 if(frame)cancelAnimationFrame(frame);frame=0;
}
Hooks.once("init",()=>{
 game.settings.register(ID,"gesturePlayerPull",{name:"Allow players to pull cameras with S.I.D.E. gestures",hint:"When disabled, player right-click gestures become ordinary pings. GMs can always pull cameras.",scope:"world",config:true,type:Boolean,default:true});
 game.keybindings.register(ID,"sideGesture",{name:"Toggle S.I.D.E. gesture hand",hint:"Left-click to ping; right-click to pull the view. Press again to dismiss.",editable:[{key:"KeyX"}],repeat:false,onDown:()=>toggle()});
 // Replace the native chevron texture without replacing the native ping class.
 const chevron=CONFIG.Canvas?.pings?.styles?.chevron?.class;
 if(chevron&&"CHEVRON_PATH" in chevron){try{chevron.CHEVRON_PATH="modules/the-system/assets/side-ping.svg";}catch(e){console.warn(ID,"Native chevron texture could not be replaced",e);}}
});
Hooks.once("ready",()=>{
 game.socket.on(CHANNEL,receive);
 const trackPointer=e=>{lastClient={clientX:e.clientX,clientY:e.clientY};if(active)updateLocal(lastClient);};
 window.addEventListener("pointermove",trackPointer,{capture:true,passive:true});
 window.addEventListener("pointerover",trackPointer,{capture:true,passive:true});
 for(const type of ["pointerdown","pointerup","mousedown","mouseup","click","auxclick","dblclick","contextmenu"])window.addEventListener(type,capture,true);
 window.addEventListener("blur",stop);window.addEventListener("pagehide",stop);
 document.addEventListener("visibilitychange",()=>{if(document.hidden)stop();});
 window.addEventListener("pointerout",e=>{if(active&&!e.relatedTarget)hideLocal();},true);
 window.addEventListener("keydown",e=>{if(active&&e.code==="Escape"){e.preventDefault();e.stopImmediatePropagation();stop();}},true);
 board=document.getElementById("board");
});
Hooks.on("canvasReady",()=>{clearScene();board=document.getElementById("board");lastClient=null;});
Hooks.on("canvasTearDown",clearScene);
Hooks.on("canvasPan",()=>{if(active&&lastClient)updateLocal(lastClient);});
Hooks.on("userConnected",(user,connected)=>{if(!connected)removeHand(user.id);});

Hooks.on("updateUser",user=>{const color=userColor(user),hand=hands.get(user.id);if(hand)hand.node.style.color=color;for(const marker of markers)if(marker.userId===user.id)marker.node.style.color=color;});
