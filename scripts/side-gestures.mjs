const ID="the-system", CHANNEL="module."+ID, TYPE="side-gesture-v1";
const SEND_MS=65, HEARTBEAT_MS=1000, EXPIRE_MS=3500, PING_MS=700;
const TRAIL_LIMIT=12, TRAIL_MS=50, TRAIL_LIFE=600, TRAIL_STEP=8, TRAIL_JUMP=180;
let idleTimer=0, motionPreference=null, trailEnabled=true, swayEnabled=true, heldButtons=0;
const POSE_IDLE_MS=150;
const hands=new Map(),markers=new Set(),lastPing=new Map();
let active=false, board=null, overlay=null, frame=0, interval=0, lastClient=null, point=null, shown=false, lastSent=0, dirty=false, localScene=null;
const HAND='<svg viewBox="0 0 70 86" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs><linearGradient id="hand-fill" x1="0%" y1="0%" x2="0%" y2="100%"><stop stop-color="currentColor" stop-opacity=".50"/><stop offset="1" stop-color="currentColor" stop-opacity=".16"/></linearGradient></defs><path d="M27 77 25 65 11 49Q7 44 11 40Q15 36 20 40L27 47 27 13Q27 6 33 6Q39 6 39 13V36L40 28Q42 24 47 26Q50 27 50 32V39L52 32Q55 29 59 32Q62 34 62 40V46Q65 42 68 46L68 55Q68 62 61 70L57 77Z" fill="url(#hand-fill)" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><g stroke="currentColor" stroke-width=".8" opacity=".45"><path d="M28 19h10M28 24h10M28 29h10M28 34h10M28 39h10M21 45h46M16 50h51M21 55h45M26 60h39M29 65h33M28 70h30"/></g><path d="M27 77h30M31 82h22" stroke="currentColor" stroke-width="2.5" fill="none"/><circle cx="33" cy="6" r="3" fill="currentColor" stroke="currentColor" stroke-width="1"/></svg>';
// Three-quarter dorsal view, with the wrist trailing the hand and the
// curved finger tips foreshortened toward the map. The grab contact is (33,6/7).
// Resting pose traced from the supplied side-on reference: wrist at upper
// right, back of hand visible, index droops left and other fingers hang behind.
function referenceIdleHand(armored){
 const far='<path d="M32 72Q38 72 44 78L46 81Q47 85 44 86Q42 86 39 83L34 79Z" fill="currentColor" fill-opacity=".12" opacity=".66"/><path d="M24 77Q29 75 34 78L39 90Q43 98 39 100Q36 102 32 96L24 86Z" fill="currentColor" fill-opacity=".16" opacity=".78"/><path d="M17 81Q22 78 26 84L30 99Q35 107 31 109Q27 111 24 105L20 96Z" fill="currentColor" fill-opacity=".20" opacity=".85"/>';
 const outline='M109 2Q99 2 88 7Q75 13 64 23Q50 35 39 46Q31 54 27 65Q24 69 18 74Q13 78 10 85L1 98Q-1 102 3 103Q6 103 10 98L19 89Q26 83 33 79Q42 76 50 73Q59 69 68 70Q75 70 76 77Q77 82 75 91Q71 104 76 107Q81 111 85 105Q88 101 89 92L92 75Q95 66 95 53Q95 41 99 33Q102 28 109 26Z';
 const planes='<path d="M96 11Q75 21 60 39Q44 58 35 70Q52 61 65 58Q83 56 89 67Q92 51 94 39Q96 30 103 25L109 22V4Z" fill="currentColor" fill-opacity=".10" stroke="none"/><path d="M33 79Q45 72 56 69Q72 65 77 75Q78 83 75 95L75 103Q77 108 82 106Q86 103 87 96L90 77Q91 70 89 65Q85 60 78 61Q61 61 48 70Z" fill="currentColor" fill-opacity=".15" stroke="none"/><path d="M25 72Q35 63 39 54M46 56Q58 43 71 34M79 86Q77 96 78 101" fill="none" opacity=".42" stroke-width="1.1" stroke-linecap="round"/>';
 const detail=armored?'<path d="M92 5Q98 2 109 2V26Q103 28 99 33L86 17Z" fill="currentColor" fill-opacity=".24"/><path d="M91 9L103 28M95 6L107 25" fill="none" stroke="#efc16b" stroke-width="1.8"/><path d="M42 53L61 32 80 22 88 39 80 57 62 63Z" fill="none" opacity=".75"/><path d="M59 44L77 38 70 54 67 47Z M59 44L67 47" fill="none" stroke="#efc16b" stroke-width="2.2" stroke-linejoin="round"/>':'<path d="M92 8L103 27" fill="none" stroke-width="1.8" opacity=".7"/>';
 return '<svg class="ts-gesture-neutral" viewBox="0 0 109 114" aria-hidden="true" xmlns="http://www.w3.org/2000/svg"><g stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">'+far+'<path d="'+outline+'" fill="currentColor" fill-opacity=".26"/>'+planes+detail+'</g></svg>';
}
function relaxedHand(armored,grab=false){
 if(!grab)return referenceIdleHand(armored);
 const view=armored?"0 0 70 96":"0 0 70 86";
 const shift=armored?1:0;
 const shell=grab
 ? "M30 72Q25 62 22 53L12 43Q7 38 10 33Q13 30 19 33L24 38L23 23Q22 14 28 9Q32 5 38 7Q44 9 45 17L46 22Q50 13 56 17Q61 20 59 30Q65 25 68 30Q70 35 65 44Q68 44 68 49Q64 60 55 67L53 77Z"
 : "M30 73Q27 65 23 59L12 49Q8 45 12 40Q16 37 21 42L27 48L25 34Q23 26 29 22Q35 19 40 23L42 27Q47 22 52 27Q56 30 55 36Q60 32 64 37Q67 40 63 46Q67 46 66 51Q64 61 55 67L53 77Z";
 // Separate curled digit contours, darker side planes, and tapered dorsal
 // tendons suggest depth without flattening the hand into a palm silhouette.
 const fingers=grab
 ? '<path d="M23 23Q25 14 33 12Q39 11 40 19L40 32Q39 39 34 41Q29 42 28 37L29 26M45 23Q50 20 53 25L51 38Q49 43 45 43M58 31Q61 29 63 34L58 44Q55 49 52 47M64 46Q65 47 63 52L58 57M24 38Q29 43 26 50" fill="none" stroke-linecap="round" stroke-width="1.4"/><path d="M29 26Q30 31 28 37Q29 42 34 41L38 38 36 29ZM45 30L45 43Q50 44 51 38L51 29ZM58 39L52 47Q55 49 58 44L61 39Z" fill="currentColor" fill-opacity=".12" stroke="none"/>'
 : '<path d="M25 34Q28 25 34 26Q40 27 40 34L39 42Q37 47 33 45Q30 43 32 36M42 29Q48 26 50 32L49 43Q47 49 43 47M55 36Q59 35 60 40L56 49Q54 52 50 51M63 47Q64 49 62 53L57 58M27 48Q31 47 34 53" fill="none" stroke-linecap="round" stroke-width="1.4"/><path d="M32 36Q30 43 33 45Q37 47 39 42L39 36ZM43 39L43 47Q47 49 49 43L49 38ZM56 43L50 51Q54 53 56 49L59 44Z" fill="currentColor" fill-opacity=".12" stroke="none"/>';
 const planes='<path d="M29 69Q34 59 35 52Q41 55 43 49Q47 55 51 51L58 56Q55 64 50 68L49 75Z" fill="currentColor" fill-opacity=".10" stroke="none"/><path d="M30 72L37 57M40 73L46 57M50 68L55 57M23 54L30 59" fill="none" stroke-width=".9" opacity=".46"/>';
 const details=armored?'<path d="M30 72L53 77 51 88 28 84Z" fill="currentColor" fill-opacity=".26"/><path d="M31 78L51 82M30 82L50 86M42 49L50 65 41 60 33 63Z M42 49L41 60" fill="none" stroke="#efc16b" stroke-width="1.8"/><path d="M29 54L38 48 51 52 59 59 52 69 34 66Z" fill="none" opacity=".65"/>':'<path d="M30 73L53 77M30 79L50 83" fill="none" stroke-width="2.1"/><path d="M29 60L54 66M32 65L51 70" fill="none" opacity=".35" stroke-width=".8"/>';
 const contact=grab?'<g transform="translate(33 6)" fill="none" stroke="currentColor"><ellipse rx="16" ry="6" stroke-width="1.2" opacity=".7"/><path d="M-21 0h5M16 0h5M0-10v4M0 6v4" stroke-width="1.1" opacity=".55"/></g>':'';
 // Idle fingers hang loosely; only the grab shows a map contact indicator.
 const offset=grab?shift:shift-13;
 return '<svg class="ts-gesture-'+(grab?"grab":"neutral")+'" viewBox="'+view+'" aria-hidden="true" xmlns="http://www.w3.org/2000/svg"><g transform="translate(0 '+offset+')" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round">'+contact+'<path d="'+shell+'" fill="currentColor" fill-opacity=".25"/>'+planes+fingers+details+'</g></svg>';
}
export const GM_GESTURE_STYLES=Object.freeze({avatar:"System Avatar",gauntlet:"Authority Gauntlet",designator:"Tactical Designator"});
const GM_GESTURES=Object.freeze({
 avatar:'<svg viewBox="0 0 110 110" aria-hidden="true" xmlns="http://www.w3.org/2000/svg"><g fill="none" stroke="currentColor" stroke-width="1.6"><g class="ts-gesture-orbit"><circle cx="55" cy="55" r="49" stroke-dasharray="23 9 4 9" opacity=".7"/><path d="M55 1v9M55 100v9M1 55h9M100 55h9" stroke="#efc16b" stroke-width="2"/></g><path d="M55 13 91 34v42L55 97 19 76V34Z" fill="currentColor" fill-opacity=".12" stroke-width="1.8"/><path d="M55 20 83 37v36L55 90 27 73V37Z" opacity=".4"/><path d="M55 28 76 68 55 58 34 68Z M55 28v30M41 78h28" stroke="#efc16b" stroke-width="3" stroke-linejoin="round"/><circle cx="55" cy="53" r="3.6" fill="#efc16b" stroke="none"/></g></svg>',
 gauntlet:'<svg viewBox="0 0 70 96" aria-hidden="true" xmlns="http://www.w3.org/2000/svg"><g stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M27 77 25 65 11 49Q7 44 11 40L16 37 27 47V13L30 7H36L39 13V36L42 26H47L50 32V39L53 31H58L62 40V46L66 43 68 46V55Q68 62 61 70L57 77Z" fill="currentColor" fill-opacity=".23"/><path d="M27 77h30v12H27Z" fill="currentColor" fill-opacity=".26"/><path d="M29 19h8M29 28h8M29 37h8M41 33h8M52 39h8M60 48h7M14 44l6 8M27 49l8-7 15 3 12 10-7 17H33L24 59Z" fill="none" opacity=".8"/><path d="M31 81h22M31 85h22M29 14h8M31 9h4" stroke="#efc16b" fill="none"/><path d="M43 49 52 66 43 61 34 66Z M43 49v12" stroke="#efc16b" stroke-width="2.2" fill="#efc16b" fill-opacity=".12"/><circle cx="33" cy="7" r="3" fill="#efc16b" stroke="none"/></g></svg>',
 designator:'<svg viewBox="0 0 110 110" aria-hidden="true" xmlns="http://www.w3.org/2000/svg"><g fill="none" stroke="currentColor" stroke-width="1.8"><g class="ts-gesture-orbit ts-gesture-orbit-reverse"><circle cx="55" cy="55" r="38" stroke-dasharray="44 15"/><path d="M55 13v12M55 85v12M13 55h12M85 55h12" stroke="#efc16b"/></g><circle cx="55" cy="55" r="27" opacity=".5"/><path d="M55 26v10M55 74v10M26 55h10M74 55h10M16 28V16h12M82 16h12v12M94 82v12H82M28 94H16V82" opacity=".8"/><path d="M55 36 68 63 55 57 42 63Z M55 36v21" stroke="#efc16b" stroke-width="2.5" fill="currentColor" fill-opacity=".18" stroke-linejoin="round"/><circle cx="55" cy="55" r="2.7" fill="#efc16b" stroke="none"/></g></svg>'
});
export function resolveGestureStyle(isGM,configured){return isGM?(Object.hasOwn(GM_GESTURE_STYLES,configured)?configured:"avatar"):"player";}
function configuredGestureStyle(user){return resolveGestureStyle(user?.isGM, user?.isGM?game.settings.get(ID,"gmGestureStyle"):null);}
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
function paintHand(node,user){
 const style=configuredGestureStyle(user);
 node.style.color=userColor(user);
 if(node.dataset.gestureStyle!==style){
  node.dataset.gestureStyle=style;
  const handStyle=style==="player"||style==="gauntlet";
  const image=style==="player"?HAND.replaceAll("hand-fill","ts-hand-"+user.id):GM_GESTURES[style];
  node.innerHTML=handStyle?'<div class="ts-gesture-art">'+relaxedHand(style==="gauntlet")+relaxedHand(style==="gauntlet",true)+image.replace("<svg ","<svg class=\"ts-gesture-point\" ")+"</div>":'<div class="ts-gesture-art">'+image+"</div>";
  const name=document.createElement("span");name.className="ts-gesture-name";node.append(name);
 }
 const name=node.querySelector(".ts-gesture-name"),label=style==="player"?user.name:"// THE SYSTEM";
 if(name.textContent!==label)name.textContent=label;
}
function createHand(user){
 const node=document.createElement("div");node.className="ts-gesture-hand";
 paintHand(node,user);makeOverlay().append(node);return node;
}
function refreshGestureStyles(){
 for(const [id,hand] of hands){const user=game.users.get(id);if(user){clearTrail(hand);resetMotion(hand);paintHand(hand.node,user);}}
}
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
const shortestAngle=(a,b)=>((b-a+180)%360+360)%360-180;
export function gestureDirection(dx,dy){return Math.atan2(dx,-dy)*180/Math.PI;}
export function gesturePose(held,lastMove,now){return !!held||now-lastMove<POSE_IDLE_MS;}
export function gestureHandPose(buttons,lastMove,now){return buttons&2?"grab":gesturePose(buttons&1,lastMove,now)?"point":"idle";}
export function gestureButtons(buttons,held=false){return Number.isInteger(buttons)&&buttons>=0&&buttons<=3?buttons:held===true?1:0;}
// Closed-form damped spring, independent of frame rate; stable even after a dropped frame.
export function springGesture(value,velocity,target,dt){
 const d=clamp(dt,0,.25),x=value-target,k=14,w=12,e=Math.exp(-k*d),c=Math.cos(w*d),n=Math.sin(w*d);
 const next=target+e*(x*c+(velocity+k*x)*n/w);
 const speed=e*(velocity*c-(k*velocity+(k*k+w*w)*x)*n/w);
 return Math.abs(next-target)<.08&&Math.abs(speed)<.7?{value:target,velocity:0}:{value:next,velocity:speed};
}
function resetMotion(h){
 h.motion=null;
 h.node.classList.remove("ts-gesture-pointing","ts-gesture-grabbing","ts-gesture-pressed");
 h.node.style.removeProperty("--ts-gesture-angle");
 h.node.style.removeProperty("--ts-gesture-stretch");
}
function resetMotions(){for(const h of hands.values())resetMotion(h);}
function rebaseMotions(){for(const h of hands.values())if(h.motion)h.motion.rebase=true;}
function animateMotion(h,p,now){
 let m=h.motion;
 if(!m){m=h.motion={x:p.x,y:p.y,time:now,lastMove:-Infinity,direction:0,angle:0,velocity:0,stretch:0,stretchVelocity:0,energy:0};}
 if(m.rebase){m.x=p.x;m.y=p.y;m.rebase=false;}
 const dx=p.x-m.x,dy=p.y-m.y,d2=dx*dx+dy*dy,dt=Math.max(0,(now-m.time)/1000);
 m.time=now;
 if(d2>=1.5*1.5){m.x=p.x;m.y=p.y;m.direction=gestureDirection(dx,dy);m.lastMove=now;m.energy=clamp(Math.sqrt(d2)*.003,0,.045);}
 const hand=h.node.dataset.gestureStyle==="player"||h.node.dataset.gestureStyle==="gauntlet";
 const pose=gestureHandPose(h.buttons??0,m.lastMove,now),pointing=pose!=="idle",grabbing=hand&&pose==="grab";
 if(hand){
  const point=pose==="point";
  if(h.node.classList.contains("ts-gesture-pointing")!==point)h.node.classList.toggle("ts-gesture-pointing",point);
  if(h.node.classList.contains("ts-gesture-grabbing")!==grabbing)h.node.classList.toggle("ts-gesture-grabbing",grabbing);
  const pressed=!!(h.buttons&3);
  if(h.node.classList.contains("ts-gesture-pressed")!==pressed)h.node.classList.toggle("ts-gesture-pressed",pressed);
 }
 const effects=swayEnabled&&!motionPreference?.matches;
 // The fingertip is always fixed to the actual cursor; only the artwork rotates.
 const restingAngle=grabbing?-8:0;
 let target=hand?(pose==="point"?m.direction:restingAngle):0;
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
 return now-m.lastMove<POSE_IDLE_MS||Math.abs(m.velocity)>.7||Math.abs(shortestAngle(m.angle,hand?(pose==="point"?m.direction:restingAngle):0))>.1||Math.abs(m.stretchVelocity)>.7||Math.abs(m.stretch-(effects&&grabbing?-2:0))>.08||m.energy>0;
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
 node.style.color=index%3===0?"#efc16b":h.node.style.color;
 node.style.left=x+"px";node.style.top=y+"px";
 particle.animation=node.animate([{opacity:.82,transform:"translate(-50%,-50%) rotate(45deg) scale(1)"},{opacity:0,transform:"translate(-50%,-50%) rotate(45deg) scale(.25)"}],{duration:TRAIL_LIFE,easing:"ease-out",fill:"forwards"});
}
function removeHand(id){const h=hands.get(id);if(h){clearTrail(h);h.node.remove();}hands.delete(id);}
function updateHand(user,p,local=false,buttons=0){
 if(!validGesturePoint(p))return;
 let h=hands.get(user.id);
 if(!h){h={node:createHand(user),x:p.x,y:p.y,tx:p.x,ty:p.y,local,seen:performance.now()};hands.set(user.id,h);}
 h.tx=p.x;h.ty=p.y;h.buttons=gestureButtons(buttons);h.seen=performance.now();
 if(local){h.x=p.x;h.y=p.y;if(draw(h))wake();}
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
 if(trail)emitTrail(h,p,now);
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
 point=null;dirty=false;heldButtons=0;removeHand(game.user.id);
 if(shown){shown=false;send("hide");}
}
function updateLocal(e){
 if(!active)return;
 if(!onBoard(e)){hideLocal();return;}
 const p=pointerPoint(e);if(!p)return;
 point=p;dirty=true;updateHand(game.user,p,true,heldButtons);flush(true);
}
function flush(verified=false,force=false){
 if(!active||!point)return;
 if(!verified&&lastClient&&!onBoard(lastClient)){hideLocal();return;}
 const now=performance.now();
 if(!force&&shown&&(!dirty||now-lastSent<SEND_MS)&&now-lastSent<HEARTBEAT_MS)return;
 send("hand",{...point,held:heldButtons!==0,buttons:heldButtons});shown=true;dirty=false;lastSent=now;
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
 if(msg.action==="hand")updateHand(user,p,false,gestureButtons(msg.buttons,msg.held));
 else if(msg.action==="ping"||msg.action==="pull")displayPing(user,p,msg.action==="pull");
}
function syncHeld(e){
 const next=heldButtons&Number(e.buttons??0)&3;
 if(next===heldButtons)return;
 heldButtons=next;
 if(point){updateHand(game.user,point,true,next);flush(false,true);}
}
function capture(e){
 if(!active||![0,2].includes(e.button))return;
 // Release even over HUD controls, without consuming their input.
 if(e.type==="pointerup"||e.type==="mouseup")syncHeld(e);
 if(!onBoard(e))return;
 e.preventDefault();e.stopImmediatePropagation();
 if(e.type!=="pointerdown")return;
 const p=pointerPoint(e);if(!p)return;
 heldButtons|=e.button===0?1:2;
 lastClient??={};lastClient.clientX=e.clientX;lastClient.clientY=e.clientY;
 point=p;dirty=true;updateHand(game.user,p,true,heldButtons);flush(true,true);
 const pull=e.button===2&&allowPull(game.user);
 if(performance.now()-(lastPing.get(game.user.id)??-Infinity)<PING_MS)return;
 send(pull?"pull":"ping",p);displayPing(game.user,p,pull);
}
function clearScene(){
 stop();for(const id of [...hands.keys()])removeHand(id);
 for(const m of markers)m.node.remove();markers.clear();lastPing.clear();
 if(frame)cancelAnimationFrame(frame);frame=0;if(idleTimer)clearTimeout(idleTimer);idleTimer=0;
}
Hooks.once("init",()=>{
 game.settings.register(ID,"gestureSway",{name:"S.I.D.E. gesture movement physics",hint:"Add spring-damped sway to holographic gestures. Disabling keeps directional pointing but removes the spring animation.",scope:"client",config:true,type:Boolean,default:true,onChange:value=>{swayEnabled=!!value;resetMotions();if(hands.size)wake();}});
 game.settings.register(ID,"gmGestureTrail",{name:"S.I.D.E. GM gesture particle trail",hint:"Render a lightweight local particle trail for GM gestures. No additional network traffic; disabled for reduced motion.",scope:"client",config:true,type:Boolean,default:true,onChange:value=>{trailEnabled=!!value;clearTrails();}});
 game.settings.register(ID,"gmGestureStyle",{name:"S.I.D.E. GM gesture style",hint:"Choose how The System appears to everyone when a GM activates the X gesture. Changes apply immediately.",scope:"world",config:true,type:String,choices:GM_GESTURE_STYLES,default:"avatar",onChange:refreshGestureStyles});
 game.settings.register(ID,"gesturePlayerPull",{name:"Allow players to pull cameras with S.I.D.E. gestures",hint:"When disabled, player right-click gestures become ordinary pings. GMs can always pull cameras.",scope:"world",config:true,type:Boolean,default:true});
 game.keybindings.register(ID,"sideGesture",{name:"Toggle S.I.D.E. gesture hand",hint:"Left-click to ping; right-click to pull the view. Press again to dismiss.",editable:[{key:"KeyX"}],repeat:false,onDown:()=>toggle()});
 // Replace the native chevron texture without replacing the native ping class.
 const chevron=CONFIG.Canvas?.pings?.styles?.chevron?.class;
 if(chevron&&"CHEVRON_PATH" in chevron){try{chevron.CHEVRON_PATH="modules/the-system/assets/side-ping.svg";}catch(e){console.warn(ID,"Native chevron texture could not be replaced",e);}}
});
Hooks.once("ready",()=>{
 game.socket.on(CHANNEL,receive);
 trailEnabled=!!game.settings.get(ID,"gmGestureTrail");swayEnabled=!!game.settings.get(ID,"gestureSway");
 motionPreference=window.matchMedia?.("(prefers-reduced-motion: reduce)");motionPreference?.addEventListener?.("change",()=>{clearTrails();resetMotions();if(hands.size)wake();});
 window.addEventListener("resize",()=>{clearTrails();resetMotions();if(hands.size||markers.size)wake();});
 const trackPointer=e=>{lastClient??={};lastClient.clientX=e.clientX;lastClient.clientY=e.clientY;if(active){syncHeld(e);updateLocal(lastClient);}};
 window.addEventListener("pointermove",trackPointer,{capture:true,passive:true});
 window.addEventListener("pointerover",trackPointer,{capture:true,passive:true});
 for(const type of ["pointerdown","pointerup","mousedown","mouseup","click","auxclick","dblclick","contextmenu"])window.addEventListener(type,capture,true);
 window.addEventListener("pointercancel",()=>{if(active){heldButtons=0;if(point){updateHand(game.user,point,true,0);flush(false,true);}}},true);
 window.addEventListener("blur",stop);window.addEventListener("pagehide",stop);
 document.addEventListener("visibilitychange",()=>{if(document.hidden)stop();});
 window.addEventListener("pointerout",e=>{if(!e.relatedTarget){lastClient=null;if(active)hideLocal();}},true);
 window.addEventListener("keydown",e=>{if(active&&e.code==="Escape"){e.preventDefault();e.stopImmediatePropagation();stop();}},true);
 board=document.getElementById("board");
});
Hooks.on("canvasReady",()=>{clearScene();board=document.getElementById("board");lastClient=null;});
Hooks.on("canvasTearDown",clearScene);
Hooks.on("canvasPan",()=>{clearTrails();rebaseMotions();if(active&&lastClient)updateLocal(lastClient);if(hands.size||markers.size)wake();});
Hooks.on("userConnected",(user,connected)=>{if(!connected)removeHand(user.id);});

Hooks.on("updateUser",user=>{const color=userColor(user),hand=hands.get(user.id);if(hand)paintHand(hand.node,user);for(const marker of markers)if(marker.userId===user.id)marker.node.style.color=color;});
