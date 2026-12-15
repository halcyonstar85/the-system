const ID="the-system", CHANNEL="module."+ID, TYPE="side-gesture-v1";
const SEND_MS=65, HEARTBEAT_MS=1000, EXPIRE_MS=3500, PING_MS=700;
const TRAIL_LIMIT=12, TRAIL_MS=50, TRAIL_LIFE=600, TRAIL_STEP=8, TRAIL_JUMP=180;
let idleTimer=0, motionPreference=null, trailEnabled=true, swayEnabled=true, heldButtons=0;
const POSE_IDLE_MS=150, PULL_REACH_MS=240, PULL_PAN_MS=550;
const pendingPulls=new Map();let localPin=null, specialMode=null, specialStartedGesture=false, shiftCapture=false;
let gmDragToken=null,gmPressedToken=null,gmDragEnded=false,gmPressClient=null,gmPointerGrip=false,gmPressTime=0,gmLeftDown=false;
const observedTokenPrototypes=new WeakSet(),observedPlaceableMethods=new WeakSet();
const hands=new Map(),markers=new Set(),lastPing=new Map();
let active=false, board=null, overlay=null, frame=0, interval=0, lastClient=null, point=null, shown=false, lastSent=0, dirty=false, localScene=null;
// Approved scanline hologram pose masks. CSS aligns each pose to the cursor.
const HAND_SPRITES='<span class="ts-gesture-mesh ts-gesture-neutral"></span><span class="ts-gesture-mesh ts-gesture-point"></span><span class="ts-gesture-mesh ts-gesture-grab"></span><span class="ts-gesture-mesh ts-gesture-middle"></span><span class="ts-gesture-mesh ts-gesture-drop"></span><span class="ts-gesture-mesh ts-gesture-pinch"></span>';
export const GM_GESTURE_STYLES=Object.freeze({avatar:"System Avatar",gauntlet:"Authority Gauntlet",designator:"Tactical Designator"});
const GM_GESTURES=Object.freeze({
 avatar:'<svg viewBox="0 0 110 110" aria-hidden="true" xmlns="http://www.w3.org/2000/svg"><g fill="none" stroke="currentColor" stroke-width="1.6"><g class="ts-gesture-orbit"><circle cx="55" cy="55" r="49" stroke-dasharray="23 9 4 9" opacity=".7"/><path d="M55 1v9M55 100v9M1 55h9M100 55h9" stroke="#efc16b" stroke-width="2"/></g><path d="M55 13 91 34v42L55 97 19 76V34Z" fill="currentColor" fill-opacity=".12" stroke-width="1.8"/><path d="M55 20 83 37v36L55 90 27 73V37Z" opacity=".4"/><path d="M55 28 76 68 55 58 34 68Z M55 28v30M41 78h28" stroke="#efc16b" stroke-width="3" stroke-linejoin="round"/><circle cx="55" cy="53" r="3.6" fill="#efc16b" stroke="none"/></g></svg>',
 designator:'<svg viewBox="0 0 110 110" aria-hidden="true" xmlns="http://www.w3.org/2000/svg"><g fill="none" stroke="currentColor" stroke-width="1.8"><g class="ts-gesture-orbit ts-gesture-orbit-reverse"><circle cx="55" cy="55" r="38" stroke-dasharray="44 15"/><path d="M55 13v12M55 85v12M13 55h12M85 55h12" stroke="#efc16b"/></g><circle cx="55" cy="55" r="27" opacity=".5"/><path d="M55 26v10M55 74v10M26 55h10M74 55h10M16 28V16h12M82 16h12v12M94 82v12H82M28 94H16V82" opacity=".8"/><path d="M55 36 68 63 55 57 42 63Z M55 36v21" stroke="#efc16b" stroke-width="2.5" fill="currentColor" fill-opacity=".18" stroke-linejoin="round"/><circle cx="55" cy="55" r="2.7" fill="#efc16b" stroke="none"/></g></svg>'
});
export function resolveGestureStyle(isGM,configured){return isGM?(Object.hasOwn(GM_GESTURE_STYLES,configured)?configured:"avatar"):"player";}
export function allowedMiddleGesture(user,requested){return user?.isGM===true&&requested===true;}
export function allowedDropGesture(user,requested){return user?.isGM===true&&requested===true;}
function configuredGestureStyle(user,middle=false){return resolveGestureStyle(user?.isGM, user?.isGM?(middle?"gauntlet":game.settings.get(ID,"gmGestureStyle")):null);}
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
function paintHand(node,user,middle=false){
 const style=configuredGestureStyle(user,middle);
 node.style.color=userColor(user);
 if(node.dataset.gestureStyle!==style){
  node.dataset.gestureStyle=style;
  const handStyle=style==="player"||style==="gauntlet";
  node.innerHTML='<div class="ts-gesture-art">'+(handStyle?HAND_SPRITES:GM_GESTURES[style])+'</div>';
  const name=document.createElement("span");name.className="ts-gesture-name";node.append(name);
 }
 const name=node.querySelector(".ts-gesture-name"),label=style==="player"?user.name:"// THE SYSTEM";
 if(name.textContent!==label)name.textContent=label;
}
function createHand(user,middle=false){
 const node=document.createElement("div");node.className="ts-gesture-hand";
 paintHand(node,user,middle);makeOverlay().append(node);return node;
}
function refreshGestureStyles(){
 for(const [id,hand] of hands){const user=game.users.get(id);if(user){clearTrail(hand);resetMotion(hand);paintHand(hand.node,user,hand.forceHand);}}
 if(hands.size)wake();
}
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
const shortestAngle=(a,b)=>((b-a+180)%360+360)%360-180;
export function gestureDirection(dx,dy){return Math.atan2(dx,-dy)*180/Math.PI;}
export function gesturePose(held,lastMove,now){return !!held||now-lastMove<POSE_IDLE_MS;}
export function gestureHandPose(buttons,lastMove,now,middle=false,drop=false){return drop===true?"drop":middle===true?"middle":buttons&2?"grab":gesturePose(buttons&1,lastMove,now)?"point":"idle";}
// GM movement alone never points. Keep the map-pull and token-pickup
// artwork separate, and preserve the existing persistent F/G overrides.
export function renderedGesturePose(isGM,buttons,lastMove,now,middle=false,drop=false,planted=false){
 if(drop)return "drop";
 if(middle)return "middle";
 if(planted)return "grab";
 if(isGM)return buttons===3?"pinch":buttons&2?"grab":buttons&1?"point":"idle";
 return gestureHandPose(buttons,lastMove,now);
}
export function gestureButtons(buttons,held=false){return Number.isInteger(buttons)&&buttons>=0&&buttons<=3?buttons:held===true?1:0;}
// GM pointer state is visual only: a native left drag uses the grab pose,
// but ordinary native clicks and right-button camera movement are untouched.
export function gmGestureButtons(buttons,shiftPull,tokenDrag){
 if(tokenDrag)return 3;
 const left=gestureButtons(buttons)&1;
 return left?(shiftPull?2:1):0;
}
// Native token dragging must take precedence even when a synthetic pointer
// event has no buttons mask, or Foundry has grabbed the pointer itself.
export function nativePlaceableGestureDrag(layer,pressed,observed){
 if(!layer)return false;
 if(layer._draggedToken)return true;
 if(observed)return true;
 if(pressed?.isDragged===true||pressed?.mouseInteractionManager?.isDragging===true)return true;
 if((layer.controlled??[]).some(t=>t.isDragged===true))return true;
 // Existing-object drag previews have an original; creation previews do not.
 return (layer.preview?.children??[]).some(t=>t?.previewType==="dragging"||!!t?._original?.document?.documentName);
}
export function nativeTokenGestureDrag(layer,pressed,observed){return nativePlaceableGestureDrag(layer,pressed,observed);}
export function isShiftPullClick(event){
 return event?.button===0&&event.shiftKey===true&&!event.altKey&&!event.ctrlKey&&!event.metaKey;
}
export function gmHandInput({leftDown,shift,token,nativeDrag,elapsed,holdMs=500}){
 if(shift)return leftDown?2:0;
 if(nativeDrag||leftDown&&token)return 3;
 // Once the hold threshold is reached, keep pointing until release.
 return leftDown&&elapsed>=holdMs?1:0;
}
function localVisualButtons(buttons=heldButtons){
 if(!game.user.isGM)return gestureButtons(buttons);
 const nativeDrag=!gmDragEnded&&nativePlaceableGestureDrag(activeGestureLayer(),gmPressedToken,gmDragToken);
 const hold=globalThis.foundry?.canvas?.interaction?.MouseInteractionManager?.LONG_PRESS_DURATION_MS;
 return gmHandInput({leftDown:gmLeftDown,shift:shiftCapture,token:gmPressedToken||gmPointerGrip,nativeDrag,elapsed:performance.now()-gmPressTime,holdMs:Number.isFinite(hold)?hold:500});
}
// Closed-form damped spring, independent of frame rate; stable even after a dropped frame.
export function springGesture(value,velocity,target,dt){
 const d=clamp(dt,0,.25),x=value-target,k=14,w=12,e=Math.exp(-k*d),c=Math.cos(w*d),n=Math.sin(w*d);
 const next=target+e*(x*c+(velocity+k*x)*n/w);
 const speed=e*(velocity*c-(k*velocity+(k*k+w*w)*x)*n/w);
 return Math.abs(next-target)<.08&&Math.abs(speed)<.7?{value:target,velocity:0}:{value:next,velocity:speed};
}
// The wrist trails slightly behind the fixed contact point. Project
// screen-space velocity across the resting silhouette's long axis;
// the pinch is more constrained than the relaxed hand.
export function weightedHandSway(pose,dx,dy,dt){
 if(pose!=="idle"&&pose!=="pinch")return 0;
 const interval=clamp(dt,1/120,.1);
 const speedX=dx/interval,speedY=dy/interval;
 return pose==="idle"
  ?clamp((speedX*.45-speedY*.89)*.014,-7,7)
  :clamp((speedX*.22-speedY*.98)*.011,-5,5);
}
function resetMotion(h){
 h.motion=null;
 h.node.classList.remove("ts-gesture-pointing","ts-gesture-grabbing","ts-gesture-pressed","ts-gesture-middle-active","ts-gesture-drop-active","ts-gesture-pinching");
 h.node.style.removeProperty("--ts-gesture-angle");
 h.node.style.removeProperty("--ts-gesture-stretch");
}
function resetMotions(){for(const h of hands.values())resetMotion(h);}
function rebaseMotions(){for(const h of hands.values())if(h.motion)h.motion.rebase=true;}
function animateMotion(h,p,now){
 let m=h.motion;
 if(!m){m=h.motion={x:p.x,y:p.y,time:now,lastMove:-Infinity,direction:0,angle:0,velocity:0,stretch:0,stretchVelocity:0,energy:0,weightedSway:0,weightedPose:null};}
 if(m.rebase||h.planted){m.x=p.x;m.y=p.y;m.rebase=false;m.weightedSway=0;if(h.planted)m.energy=0;}
 const dx=p.x-m.x,dy=p.y-m.y,d2=dx*dx+dy*dy,dt=Math.max(0,(now-m.time)/1000);
 m.time=now;
 if(d2>=1.5*1.5){m.x=p.x;m.y=p.y;m.direction=gestureDirection(dx,dy);m.lastMove=now;m.energy=clamp(Math.sqrt(d2)*.003,0,.045);}
 const hand=h.node.dataset.gestureStyle==="player"||h.node.dataset.gestureStyle==="gauntlet";
 const pose=renderedGesturePose(h.isGM,h.buttons??0,m.lastMove,now,h.middle,h.drop,h.planted),pointing=pose==="point"||pose==="grab",grabbing=hand&&pose==="grab",middle=hand&&pose==="middle",dropping=hand&&pose==="drop",pinching=hand&&pose==="pinch";
 if(hand){
  const point=pose==="point";
  if(h.node.classList.contains("ts-gesture-pointing")!==point)h.node.classList.toggle("ts-gesture-pointing",point);
  if(h.node.classList.contains("ts-gesture-grabbing")!==grabbing)h.node.classList.toggle("ts-gesture-grabbing",grabbing);
  if(h.node.classList.contains("ts-gesture-middle-active")!==middle)h.node.classList.toggle("ts-gesture-middle-active",middle);
  if(h.node.classList.contains("ts-gesture-drop-active")!==dropping)h.node.classList.toggle("ts-gesture-drop-active",dropping);
  if(h.node.classList.contains("ts-gesture-pinching")!==pinching)h.node.classList.toggle("ts-gesture-pinching",pinching);
  const pressed=!!(h.buttons&3);
  if(h.node.classList.contains("ts-gesture-pressed")!==pressed)h.node.classList.toggle("ts-gesture-pressed",pressed);
 }
 const effects=swayEnabled&&!motionPreference?.matches;
 // The fingertip is always fixed to the actual cursor; only the artwork rotates.
 const restingAngle=grabbing&&!h.planted?-8:0;
 let target=hand?(pose==="point"?m.direction:restingAngle):0;
 // Idle and pinch retain their pose while the existing spring absorbs
 // the motion impulse. The parent cursor and fingertip/contact stay fixed.
 const weighted=effects&&hand&&h.isGM&&!h.planted&&(pose==="idle"||pinching);
 if(weighted){
  if(m.weightedPose!==pose){m.weightedPose=pose;m.weightedSway=0;}
  if(d2>=1.5*1.5)m.weightedSway=weightedHandSway(pose,dx,dy,dt);
  else m.weightedSway*=Math.exp(-12*Math.min(dt,.25));
  if(Math.abs(m.weightedSway)<.08)m.weightedSway=0;
  target=m.weightedSway;
 }else{m.weightedSway=0;m.weightedPose=null;}
 if(effects&&!hand&&pointing)target=clamp(dx*-.42,-9,9);
 target=m.angle+shortestAngle(m.angle,target);
 if(effects){
  const a=springGesture(m.angle,m.velocity,target,dt);m.angle=a.value;m.velocity=a.velocity;
  const b=springGesture(m.stretch,m.stretchVelocity,grabbing?-2:pointing?m.energy*100:0,dt);m.stretch=b.value;m.stretchVelocity=b.velocity;
 }else{m.angle=target;m.velocity=m.stretch=m.stretchVelocity=m.energy=0;}
 // Avoid style mutations when the quantized transform is unchanged.
 const angle=(Math.round(m.angle*10)/10)+"deg",stretch=(1+clamp(m.stretch/100,-.025,.055)).toFixed(3);
 if(h.node.style.getPropertyValue("--ts-gesture-angle")!==angle)h.node.style.setProperty("--ts-gesture-angle",angle);
 if(h.node.style.getPropertyValue("--ts-gesture-stretch")!==stretch)h.node.style.setProperty("--ts-gesture-stretch",stretch);
 m.energy*=Math.exp(-15*Math.min(dt,.25));if(m.energy<.0002)m.energy=0;
 return now-m.lastMove<POSE_IDLE_MS||Math.abs(m.velocity)>.7||Math.abs(shortestAngle(m.angle,weighted?m.weightedSway:hand?(pose==="point"?m.direction:restingAngle):0))>.1||Math.abs(m.weightedSway)>.08||Math.abs(m.stretchVelocity)>.7||Math.abs(m.stretch-(effects&&grabbing?-2:0))>.08||m.energy>0;
}
export function trailSample(previous,p,now){
 if(!previous)return "reset";
 const dx=p.x-previous.x,dy=p.y-previous.y,d2=dx*dx+dy*dy;
 if(d2>TRAIL_JUMP*TRAIL_JUMP)return "reset";
 return now-previous.time>=TRAIL_MS&&d2>=TRAIL_STEP*TRAIL_STEP?"emit":"wait";
}
function clearTrail(h){
 h.trailSample=null;
 if(!h.particles)return;
 for(const particle of h.particles){particle.animation?.cancel();particle.node.remove();}
 h.particles=null;h.particleIndex=0;
}
function clearTrails(){for(const h of hands.values())clearTrail(h);}
function emitTrail(h,p,now){
 if(h.node.dataset.gestureStyle==="player"||!trailEnabled||motionPreference?.matches){if(h.particles||h.trailSample)clearTrail(h);return;}
 const previous=h.trailSample,decision=trailSample(previous,p,now);
 if(decision==="wait")return;
 h.trailSample={x:p.x,y:p.y,time:now};
 if(decision==="reset"){if(previous){clearTrail(h);h.trailSample={x:p.x,y:p.y,time:now};}return;}
 // One bounded pool per GM, sampled from the already-rendered cursor path.
 // No extra socket messages, particle ticker, or canvas-sized render surface.
 h.particles??=[];const index=(h.particleIndex??0)%TRAIL_LIMIT;h.particleIndex=index+1;
 let particle=h.particles[index];
 if(!particle){
  const node=document.createElement("span");node.className="ts-gesture-particle";
  if(typeof node.animate!=="function")return;
  makeOverlay().insertBefore(node,h.node);particle={node,animation:null};h.particles[index]=particle;
 }
 particle.animation?.cancel();
 const node=particle.node,dx=p.x-previous.x,dy=p.y-previous.y,length=Math.hypot(dx,dy)||1,side=index%2?1:-1;
 const x=previous.x-dy/length*side*4,y=previous.y+dx/length*side*4;
 node.style.color=index%3===0&&h.node.dataset.gestureStyle!=="gauntlet"?"#efc16b":h.node.style.color;
 node.style.left=x+"px";node.style.top=y+"px";
 particle.animation=node.animate([{opacity:.82,transform:"translate(-50%,-50%) rotate(45deg) scale(1)"},{opacity:0,transform:"translate(-50%,-50%) rotate(45deg) scale(.25)"}],{duration:TRAIL_LIFE,easing:"ease-out",fill:"forwards"});
}
function removeHand(id){const h=hands.get(id);if(h){clearTrail(h);h.node.remove();}hands.delete(id);}
function updateHand(user,p,local=false,buttons=0,planted=false,middle=local&&specialMode==="middle",drop=local&&specialMode==="drop"){
 if(!validGesturePoint(p))return;
 drop=allowedDropGesture(user,drop);
 middle=!drop&&allowedMiddleGesture(user,middle);
 const visual=local?localVisualButtons(buttons):gestureButtons(buttons);
 const forceHand=middle||drop||!!user.isGM&&(planted===true||visual!==0);
 let h=hands.get(user.id);
 if(!h){h={node:createHand(user,forceHand),x:p.x,y:p.y,tx:p.x,ty:p.y,local,isGM:!!user.isGM,middle,drop,forceHand,seen:performance.now()};hands.set(user.id,h);}
 else if(h.middle!==middle||h.drop!==drop||h.forceHand!==forceHand){h.middle=middle;h.drop=drop;h.forceHand=forceHand;resetMotion(h);paintHand(h.node,user,forceHand);}
 h.isGM=!!user.isGM;h.tx=p.x;h.ty=p.y;h.buttons=visual;h.planted=planted===true;h.seen=performance.now();
 if(local||h.planted){h.x=p.x;h.y=p.y;if(draw(h))wake();else if(!local)wake();}
 else wake();
}
function draw(h,now=performance.now(),trail=true){
 if(!canvas.ready)return;
 const p=canvas.clientCoordinatesFromCanvas({x:h.x,y:h.y});
 if(!validGesturePoint(p))return;
 const hidden=p.x<0||p.y<0||p.x>innerWidth||p.y>innerHeight;
 if(h.node.hidden!==hidden)h.node.hidden=hidden;
 if(h.screenX!==p.x||h.screenY!==p.y){h.screenX=p.x;h.screenY=p.y;h.node.style.transform="translate3d("+p.x+"px,"+p.y+"px,0)";}
 if(!h.node.classList.contains("ts-gesture-hand"))return;
 if(hidden){if(h.trailSample||h.particles)clearTrail(h);resetMotion(h);return false;}
 if(trail&&!h.planted)emitTrail(h,p,now);
 return animateMotion(h,p,now);
}
function tick(now){
 frame=0;let moving=false;
 for(const [id,h] of hands){
  if(!h.local&&(!game.users.get(id)?.active||now-h.seen>EXPIRE_MS)){removeHand(id);continue;}
  if(!h.local){
   const dx=h.tx-h.x,dy=h.ty-h.y;
   if(Math.abs(dx)+Math.abs(dy)>.15){h.x+=dx*.38;h.y+=dy*.38;moving=true;}
   else{h.x=h.tx;h.y=h.ty;}
  }
  if(draw(h,now))moving=true;
 }
 for(const m of markers){
  if(now>=m.end){m.node.remove();markers.delete(m);continue;}
  draw(m,now);
 }
 if(moving)wake();
 else if((markers.size||[...hands.values()].some(h=>!h.local))&&!idleTimer)
  idleTimer=setTimeout(()=>{idleTimer=0;wake();},250);
}
function wake(){if(idleTimer){clearTimeout(idleTimer);idleTimer=0;}if(!frame)frame=requestAnimationFrame(tick);}
function pointerPoint(e){
 if(!canvas.ready||!canvas.scene)return null;
 const p=canvas.canvasCoordinatesFromClient({x:e.clientX,y:e.clientY});
 return validGesturePoint(p)?{x:p.x,y:p.y}:null;
}
function hideLocal(){
 clearTokenGestureDrag();point=null;dirty=false;heldButtons=0;localPin=null;removeHand(game.user.id);
 if(shown){shown=false;send("hide");}
}
function updateLocal(e){
 if(!active)return;
 if(localPin){point=localPin.point;updateHand(game.user,point,true,heldButtons,true);flush(true);return;}
 if(!onBoard(e)){hideLocal();return;}
 const p=pointerPoint(e);if(!p)return;
 point=p;dirty=true;updateHand(game.user,p,true,heldButtons);flush(true);
}
function flush(verified=false,force=false){
 if(!active||!point)return;
 if(!localPin&&!verified&&lastClient&&!onBoard(lastClient)){hideLocal();return;}
 const visual=localVisualButtons();
 // Foundry can enter/leave a token drag after our capture-phase mouse event.
 // The existing heartbeat checks its actual state and immediately publishes
 // a changed pose, even if the pointer is momentarily stationary.
 const h=hands.get(game.user.id);
 if(h&&h.buttons!==visual){updateHand(game.user,point,true,heldButtons,!!localPin);force=true;}
 const now=performance.now();
 if(!force&&shown&&(!dirty||now-lastSent<SEND_MS)&&now-lastSent<HEARTBEAT_MS)return;
 send("hand",{...point,held:visual!==0,buttons:visual,planted:!!localPin,middle:allowedMiddleGesture(game.user,specialMode==="middle"),drop:allowedDropGesture(game.user,specialMode==="drop")});shown=true;dirty=false;lastSent=now;
}
function stop(){
 if(!active)return;
 hideLocal();active=false;specialMode=null;specialStartedGesture=false;shiftCapture=false;clearInterval(interval);interval=0;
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
// F and G are mutually exclusive persistent overrides. Switching between
// them preserves whether the normal X gesture was already active.
export function nextSpecialGesture(active,mode,started,requested){
 if(!active)return {mode:requested,started:true,stop:false};
 if(mode===requested)return {mode:null,started:false,stop:!!started};
 return {mode:requested,started:!!started,stop:false};
}
function toggleSpecial(requested){
 if(!game.user.isGM)return false;
 if(!active&&(!canvas.ready||!canvas.scene||!board))return false;
 const next=nextSpecialGesture(active,specialMode,specialStartedGesture,requested);
 if(next.stop){stop();return true;}
 specialMode=next.mode;specialStartedGesture=next.started;
 if(!active){
  if(!toggle()){specialMode=null;specialStartedGesture=false;return false;}
  return true;
 }
 if(point){dirty=true;updateHand(game.user,point,true,heldButtons,!!localPin);flush(false,true);}
 else if(lastClient&&onBoard(lastClient))updateLocal(lastClient);
 return true;
}
function toggleMiddle(){return toggleSpecial("middle");}
function toggleDrop(){return toggleSpecial("drop");}
function allowPull(user){return !!user?.isGM||!!game.settings.get(ID,"gesturePlayerPull");}
function showPullMarker(user,p){
 const node=document.createElement("div");node.className="ts-gesture-pull";node.style.color=userColor(user);
 const img=document.createElement("span");img.className="ts-gesture-pull-symbol";node.append(img);makeOverlay().append(node);
 const marker={node,userId:user.id,x:p.x,y:p.y,end:performance.now()+2400};markers.add(marker);draw(marker);wake();
}
export function releasePlantedCursor(pin,buttons,moved){return !!pin&&!pin.busy&&!(buttons&2)&&!!moved;}
function finishPull(id,job){
 if(pendingPulls.get(id)!==job)return;
 pendingPulls.delete(id);
 if(job.pin&&localPin===job.pin)localPin.busy=false;
}
function displayPing(user,p,pull){
 const now=performance.now(),previous=lastPing.get(user.id)??-Infinity;
 if(now-previous<PING_MS)return;lastPing.set(user.id,now);
 const wantsPull=pull&&allowPull(user);
 if(wantsPull){
  // Plant the hand before moving the view. Each client projects the same
  // world point through its own changing camera, rather than reading the mouse.
  const old=pendingPulls.get(user.id);if(old){clearTimeout(old.timer);pendingPulls.delete(user.id);}
  const scene=sceneKey(),pin=user.id===game.user.id?localPin:null;
  const job={scene,pin,timer:0};pendingPulls.set(user.id,job);
  if(hands.has(user.id))updateHand(user,p,user.id===game.user.id,user.id===game.user.id?heldButtons:2,true,hands.get(user.id).middle,hands.get(user.id).drop);
  const reach=motionPreference?.matches?0:PULL_REACH_MS;
  job.timer=setTimeout(()=>{
   if(pendingPulls.get(user.id)!==job||!sameGestureScene(scene,sceneKey())){finishPull(user.id,job);return;}
   showPullMarker(user,p);
   // Camera animation is still the original Foundry pan, just staged after contact.
   Promise.resolve().then(()=>canvas.animatePan({x:p.x,y:p.y,duration:PULL_PAN_MS})).catch(e=>console.warn(ID,"Gesture pan",e)).finally(()=>finishPull(user.id,job));
  },reach);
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
 if(msg.action==="hand")updateHand(user,p,false,gestureButtons(msg.buttons,msg.held),msg.planted===true,msg.middle===true,msg.drop===true);
 else if(msg.action==="ping"||msg.action==="pull")displayPing(user,p,msg.action==="pull");
}
function syncHeld(e){
 if(game.user.isGM){
  if(e.type==="pointermove")return; // explicit down/up, not synthetic move masks
  if((e.type==="pointerup"||e.type==="mouseup")&&e.button===0){
   clearTokenGestureDrag();gmDragEnded=true;heldButtons&=~1;publishNativePose();return;
  }
 }
 const next=heldButtons&Number(e.buttons??0)&3;
 if(next===heldButtons)return;
 heldButtons=next;
 if(!(next&1))clearTokenGestureDrag();
 if(point){updateHand(game.user,point,true,next,!!localPin);flush(false,true);}
}
// Hit-test only the active editing layer on mouse-down. Prefer native
// hover targets; bounds are a fallback for rectangular tokens and tiles.
function activeGestureLayer(){return canvas?.activeLayer??canvas?.tokens??null;}
export function placeableAtGesturePress(layer,p){
 if(!layer||layer.active===false||!validGesturePoint(p))return null;
 const eligible=t=>!!t&&t.isPreview!==true&&t.isVisible!==false&&t.visible!==false&&t.isInteractable!==false&&t.isFilteredOut!==true&&!t.destroyed;
 const contains=t=>{
  if(!eligible(t))return false;
  const b=t.bounds;
  if(typeof b?.contains==="function")return b.contains(p.x,p.y);
  const x=b?.x??t.x,y=b?.y??t.y,w=b?.width??t.w,h=b?.height??t.h;
  return [x,y,w,h].every(Number.isFinite)&&w>0&&h>0&&p.x>=x&&p.x<x+w&&p.y>=y&&p.y<y+h;
 };
 if(eligible(layer.hover))return layer.hover;
 const objects=layer.placeables??[];
 // Native hit testing handles wall segments, polygonal regions and icons.
 // Do not mistake their entire rectangular bounds for draggable surfaces.
 for(let i=objects.length-1;i>=0;i--){
  const obj=objects[i],type=obj?.document?.documentName??layer.documentName;
  if(type&&!["Token","Tile"].includes(type))continue;
  if(contains(obj))return obj;
 }
 return null;
}
export function tokenAtGesturePress(layer,p){return placeableAtGesturePress(layer,p);}
export function shouldLatchTokenGrip(pressed,origin,e){
 return !!pressed&&!!origin&&!!(Number(e?.buttons)&1)&&Number.isFinite(e.clientX)&&Number.isFinite(e.clientY)&&Math.hypot(e.clientX-origin.x,e.clientY-origin.y)>=4;
}
function latchTokenGrip(e){
 if(!active||!game.user.isGM||shiftCapture||gmPointerGrip||e.type!=="pointermove")return false;
 if(!shouldLatchTokenGrip(gmPressedToken,gmPressClient,e))return false;
 gmPointerGrip=true;return true;
}
function clearTokenGestureDrag(){
 gmDragToken=null;gmPressedToken=null;gmDragEnded=false;gmPressClient=null;gmPointerGrip=false;gmPressTime=0;gmLeftDown=false;
}
function publishNativePose(){
 if(!active||!game.user.isGM||!point)return;
 dirty=true;
 updateHand(game.user,point,true,heldButtons,!!localPin);
 flush(true,true);
}
function observeTokenDrag(token){
 if(!active||!game.user.isGM||shiftCapture||gmDragEnded&&!gmLeftDown)return;
 if(token?.layer&&token.layer!==activeGestureLayer())return;
 if(gmDragToken===token&&!gmDragEnded)return;
 gmDragToken=token;gmDragEnded=false;publishNativePose();
}
function observeTokenDragEnd(token){
 if(!active||!game.user.isGM||gmDragToken!==token)return;
 gmDragToken=null;gmDragEnded=true;publishNativePose();
}
function finishGivePose(){
 if(!active||!game.user.isGM||specialMode!=="drop")return false;
 // Completing the visual handoff must keep the shared cursor active,
 // including when G originally activated it without X.
 specialMode=null;specialStartedGesture=false;
 localPin=null;heldButtons&=~1;clearTokenGestureDrag();
 const h=hands.get(game.user.id);if(h)resetMotion(h);
 publishNativePose();
 return true;
}
// Observe the actual v14 Token lifecycle, without replacing permissions,
// movement, click behavior, return values, or native token sheet handling.
export function installTokenGestureObservers(proto){
 if(!proto||observedTokenPrototypes.has(proto))return false;
 observedTokenPrototypes.add(proto);
 const observe=(key,fn)=>{
  const original=proto[key];if(typeof original!=="function"||observedPlaceableMethods.has(original))return;
  try{
   const wrapped=function(...args){
    const result=original.apply(this,args);
    if(result!==false){try{fn(this);}catch(e){console.warn(ID,"Token gesture observer",key,e);}}
    return result;
   };
   proto[key]=wrapped;observedPlaceableMethods.add(wrapped);
  }catch(e){console.warn(ID,"Placeable gesture observer could not attach",key,e);}
 };
 for(const key of ["_initializeDragLeft","_onDragLeftStart","_onDragLeftMove"])observe(key,observeTokenDrag);
 for(const key of ["_finalizeDragLeft","_onDragLeftCancel","_onDragLeftDrop","_onDragEnd"])observe(key,observeTokenDragEnd);
 observe("_onClickLeft",token=>{if(active&&game.user.isGM&&gmLeftDown&&!shiftCapture){gmPressedToken=token;publishNativePose();}});
 observe("_onClickLeft2",object=>{if(object?.document?.documentName==="Token")finishGivePose();});
 return true;
}
const observedManagers=new WeakSet(),observedManagerCallbacks=new WeakSet();
function gesturePlaceable(target){
 const Base=globalThis.foundry?.canvas?.placeables?.PlaceableObject;
 const layer=activeGestureLayer();
 for(let object=target;object;object=object.parent){
  if((Base&&object instanceof Base)||(object.document?.documentName&&object.layer&&object.layer===layer))return object;
 }
 return null;
}
export function installGestureManagerObserver(proto){
 if(!proto||observedManagers.has(proto)||typeof proto.callback!=="function"||observedManagerCallbacks.has(proto.callback))return false;
 const original=proto.callback;
 proto.callback=function(action,event,...args){
  const result=original.call(this,action,event,...args);
  try{
   if(active&&game.user.isGM&&!shiftCapture&&result!==false){
    // A manager target may be a placeable, control icon or shape handle.
    const token=gesturePlaceable(this.target)??gesturePlaceable(event?.target);
    if(token){
     if(action==="dragLeftStart"||action==="dragLeftMove")observeTokenDrag(token);
     else if(action==="dragLeftDrop"||action==="dragLeftCancel")observeTokenDragEnd(token);
     else if(action==="clickLeft2"&&token.document?.documentName==="Token")finishGivePose();
    }
   }
  }catch(e){console.warn(ID,"Gesture manager observer",e);}
  return result;
 };
 observedManagers.add(proto);observedManagerCallbacks.add(proto.callback);return true;
}
function setupTokenGestureObservers(){
 if(!game.user?.isGM)return;
 const placeables=globalThis.foundry?.canvas?.placeables;
 installTokenGestureObservers(placeables?.PlaceableObject?.prototype);
 const layers=canvas?.layers??[];
 const list=Array.isArray(layers)?layers:Object.values(layers);
 for(const layer of new Set([...list,activeGestureLayer(),canvas?.tokens].filter(Boolean))){
  const cls=layer.placeableClass??globalThis.CONFIG?.[layer.documentName]?.objectClass;
  if(cls)installTokenGestureObservers(cls.prototype);
  const first=layer.placeables?.[0];
  if(first){
   installTokenGestureObservers(Object.getPrototypeOf(first));
   const manager=first.mouseInteractionManager;
   if(manager)installGestureManagerObserver(Object.getPrototypeOf(manager));
  }
 }
 installTokenGestureObservers(globalThis.CONFIG?.Token?.objectClass?.prototype??placeables?.Token?.prototype);
 installGestureManagerObserver(globalThis.foundry?.canvas?.interaction?.MouseInteractionManager?.prototype);
}
function consumeGestureEvent(e){e.preventDefault();e.stopImmediatePropagation();}
function gestureClick(e,p,pull){
 heldButtons|=e.button===0?1:2;
 lastClient??={};lastClient.clientX=e.clientX;lastClient.clientY=e.clientY;
 const readyPing=performance.now()-(lastPing.get(game.user.id)??-Infinity)>=PING_MS&&!pendingPulls.has(game.user.id);
 if(pull&&readyPing)localPin={point:{x:p.x,y:p.y},busy:true};
 else if(e.button===0&&!localPin?.busy)localPin=null;
 point=p;dirty=true;updateHand(game.user,p,true,heldButtons,!!localPin);flush(true,true);
 if(!readyPing)return;
 send(pull?"pull":"ping",p);displayPing(game.user,p,pull);
}
function captureGM(e){
 // Only a deliberate Shift+left-click is intercepted. Native Foundry
 // clicks, long presses, drags, double clicks and right clicks pass through.
 if(e.type==="pointerup"||e.type==="mouseup")syncHeld(e);
 if(e.type!=="pointerdown"){
  // Fallback for systems dispatching a DOM double-click instead of the
  // native Token callback. Never cancel the actual native interaction.
  if(e.type==="dblclick"&&e.button===0&&!shiftCapture&&specialMode==="drop"&&onBoard(e)&&activeGestureLayer()===canvas.tokens&&canvas.tokens?.hover)finishGivePose();
  // Swallow the rest of the custom Shift-click sequence even if Shift is
  // released first, so Foundry never receives a second/native pull.
  if(shiftCapture&&e.button===0)consumeGestureEvent(e);
  return;
 }
 if(e.button===0){shiftCapture=false;clearTokenGestureDrag();}
 if(!onBoard(e))return;
 const p=pointerPoint(e);if(!p)return;
 if(e.button===0){gmLeftDown=true;gmPressTime=performance.now();gmPressClient={x:e.clientX,y:e.clientY};}
 if(isShiftPullClick(e)){
  shiftCapture=true;consumeGestureEvent(e);gestureClick(e,p,true);return;
 }
 if(e.button===0){
  gmPressClient={x:e.clientX,y:e.clientY};
  gmPressedToken=placeableAtGesturePress(activeGestureLayer(),p);
  if(gmPressedToken){
   installTokenGestureObservers(Object.getPrototypeOf(gmPressedToken));
   const manager=gmPressedToken.mouseInteractionManager;
   if(manager)installGestureManagerObserver(Object.getPrototypeOf(manager));
  }
 }
 // An ordinary native click always targets the real mouse position,
 // including after a previously planted camera pull.
 localPin=null;
 heldButtons|=e.button===0?1:2;
 lastClient??={};lastClient.clientX=e.clientX;lastClient.clientY=e.clientY;
 point=p;dirty=true;updateHand(game.user,p,true,heldButtons);flush(true,true);
}
function capture(e){
 if(!active||![0,2].includes(e.button))return;
 if(game.user.isGM){captureGM(e);return;}
 // Players keep the existing dedicated ping and right-click pull controls.
 if(e.type==="pointerup"||e.type==="mouseup")syncHeld(e);
 if(!onBoard(e))return;
 consumeGestureEvent(e);
 if(e.type!=="pointerdown")return;
 const p=localPin?.point??pointerPoint(e);if(!p)return;
 gestureClick(e,p,e.button===2&&allowPull(game.user));
}
function clearScene(){
 stop();for(const job of pendingPulls.values())clearTimeout(job.timer);pendingPulls.clear();
 for(const id of [...hands.keys()])removeHand(id);
 for(const m of markers)m.node.remove();markers.clear();lastPing.clear();
 if(frame)cancelAnimationFrame(frame);frame=0;if(idleTimer)clearTimeout(idleTimer);idleTimer=0;
}
Hooks.once("init",()=>{
 setupTokenGestureObservers();
 game.settings.register(ID,"gestureSway",{name:"S.I.D.E. gesture movement physics",hint:"Add spring-damped sway to holographic gestures. Disabling removes the spring animation. Pointing gestures still follow their movement direction.",scope:"client",config:true,type:Boolean,default:true,onChange:value=>{swayEnabled=!!value;resetMotions();if(hands.size)wake();}});
 game.settings.register(ID,"gmGestureTrail",{name:"S.I.D.E. GM gesture particle trail",hint:"Render a lightweight local particle trail for GM gestures. No additional network traffic; disabled for reduced motion.",scope:"client",config:true,type:Boolean,default:true,onChange:value=>{trailEnabled=!!value;clearTrails();}});
 game.settings.register(ID,"gmGestureStyle",{name:"S.I.D.E. GM gesture style",hint:"Choose how The System appears to everyone when a GM activates the X gesture. Changes apply immediately.",scope:"world",config:true,type:String,choices:GM_GESTURE_STYLES,default:"avatar",onChange:refreshGestureStyles});
 game.settings.register(ID,"gesturePlayerPull",{name:"Allow players to pull cameras with S.I.D.E. gestures",hint:"When disabled, player right-click gestures become ordinary pings. GMs can always pull cameras.",scope:"world",config:true,type:Boolean,default:true});
 game.keybindings.register(ID,"sideGesture",{name:"Toggle S.I.D.E. gesture hand",hint:"GM: normal Foundry mouse controls, Shift-click to pull the view. Players: left-click to ping, right-click to pull. Press X again to dismiss.",editable:[{key:"KeyX"}],repeat:false,onDown:()=>toggle()});
 game.keybindings.register(ID,"middleGesture",{name:"Toggle S.I.D.E. middle-finger gesture (GM only)",hint:"Hold the middle-finger pose until pressed again. Works with or without X gesture mode.",editable:[{key:"KeyF"}],restricted:true,repeat:false,onDown:toggleMiddle});
 game.keybindings.register(ID,"dropGesture",{name:"Toggle S.I.D.E. drop hand (GM only)",hint:"Hold the holographic cube until pressed again. Works with or without X gesture mode.",editable:[{key:"KeyG"}],restricted:true,repeat:false,onDown:toggleDrop});
 // Replace the native chevron texture without replacing the native ping class.
 const chevron=CONFIG.Canvas?.pings?.styles?.chevron?.class;
 if(chevron&&"CHEVRON_PATH" in chevron){try{chevron.CHEVRON_PATH="modules/the-system/assets/side-ping.svg";}catch(e){console.warn(ID,"Native chevron texture could not be replaced",e);}}
});
Hooks.once("ready",()=>{
 setupTokenGestureObservers();
 game.socket.on(CHANNEL,receive);
 trailEnabled=!!game.settings.get(ID,"gmGestureTrail");swayEnabled=!!game.settings.get(ID,"gestureSway");
 motionPreference=window.matchMedia?.("(prefers-reduced-motion: reduce)");motionPreference?.addEventListener?.("change",()=>{clearTrails();resetMotions();if(hands.size)wake();});
 window.addEventListener("resize",()=>{clearTrails();resetMotions();if(hands.size||markers.size)wake();});
 const trackPointer=e=>{
  const moved=e.type==="pointermove"&&!!lastClient&&(e.clientX!==lastClient.clientX||e.clientY!==lastClient.clientY);
  lastClient??={};lastClient.clientX=e.clientX;lastClient.clientY=e.clientY;
  if(active){
   if(e.type==="pointermove")syncHeld(e);
   const latched=latchTokenGrip(e);
   if(releasePlantedCursor(localPin,localVisualButtons(),moved)){localPin=null;dirty=true;}
   updateLocal(lastClient);
   if(latched)flush(true,true);
  }
 };
 window.addEventListener("pointermove",trackPointer,{capture:true,passive:true});
 window.addEventListener("pointerover",trackPointer,{capture:true,passive:true});
 for(const type of ["pointerdown","pointerup","mousedown","mouseup","click","auxclick","dblclick","contextmenu"])window.addEventListener(type,capture,true);
 window.addEventListener("pointercancel",()=>{if(active){heldButtons=0;shiftCapture=false;clearTokenGestureDrag();gmDragEnded=true;if(point){updateHand(game.user,point,true,0,!!localPin);flush(false,true);}}},true);
 window.addEventListener("blur",stop);window.addEventListener("pagehide",stop);
 document.addEventListener("visibilitychange",()=>{if(document.hidden)stop();});
 window.addEventListener("pointerout",e=>{if(!e.relatedTarget){lastClient=null;if(active)hideLocal();}},true);
 window.addEventListener("keydown",e=>{if(active&&e.code==="Escape"){e.preventDefault();e.stopImmediatePropagation();stop();}},true);
 board=document.getElementById("board");
});
Hooks.on("canvasReady",()=>{setupTokenGestureObservers();clearScene();board=document.getElementById("board");lastClient=null;});
Hooks.on("canvasTearDown",clearScene);
Hooks.on("canvasPan",()=>{clearTrails();rebaseMotions();if(active&&lastClient&&!localPin)updateLocal(lastClient);if(hands.size||markers.size)wake();});
Hooks.on("userConnected",(user,connected)=>{if(!connected)removeHand(user.id);});

Hooks.on("updateUser",user=>{const color=userColor(user),hand=hands.get(user.id);if(hand)paintHand(hand.node,user,hand.forceHand);for(const marker of markers)if(marker.userId===user.id)marker.node.style.color=color;});
