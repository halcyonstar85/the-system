import {gatheringRewardAnchor,gatheringSound,unlockGatheringAudio} from "./gathering-ui.mjs";
const ID="the-system",CHANNEL="module."+ID;
export const RUNE_FX_DURATION=2400;
const colors={clarity:"#c3edff",resolve:"#ffe8a7",vigor:"#a8f7e0",fortitude:"#e1b8ff"};
const active=new Map(),seen=new Set();
let frame=0,installed=false;
export function runeParticleLayout(count=22,rng=Math.random){
 return Array.from({length:count},(_,i)=>{
  const angle=i/count*2*Math.PI+(rng()-.5)*.24,r=.68+rng()*.25;
  return {x:Math.cos(angle)*r,y:Math.sin(angle)*r,dx:Math.cos(angle)*(.12+rng()*.27),dy:Math.sin(angle)*.12-.35-rng()*.24,delay:Math.round(rng()*420),size:2.4+rng()*4.2,rotation:Math.round(rng()*90)};
 });
}
function viewPoint(world,view){
 try{if(typeof canvas.clientCoordinatesFromCanvas==="function"){const p=canvas.clientCoordinatesFromCanvas(world);if(Number.isFinite(p?.x)&&Number.isFinite(p?.y))return p;}}catch{}
 const transform=canvas.stage?.worldTransform;if(!transform||!view)return null;
 const screen=transform.apply(world),rect=view.getBoundingClientRect(),renderer=canvas.app?.renderer?.screen;
 return {x:rect.left+screen.x*rect.width/(renderer?.width||rect.width),y:rect.top+screen.y*rect.height/(renderer?.height||rect.height)};
}
function visibleToken(sceneId,tokenId){
 if(!canvas?.ready||canvas.scene?.id!==sceneId)return null;
 const token=canvas.tokens?.get(tokenId);
 if(!token||token.document?.hidden||token.visible===false||token.renderable===false)return null;
 const point=token.center;
 if(!game.user.isGM&&canvas.visibility?.tokenVision&&typeof canvas.visibility.testVisibility==="function"&&!canvas.visibility.testVisibility(point,{tolerance:2}))return null;
 return token;
}
function position(entry){
 const token=visibleToken(entry.sceneId,entry.tokenId);
 if(!token||token.actor?.uuid!==entry.actorUuid)return false;
 const view=document.getElementById("board")??canvas.app?.canvas??canvas.app?.view;
 const g=Number(canvas.scene.grid?.size)||100,w=Number(token.w??token.document.width*g),h=Number(token.h??token.document.height*g);
 const center=token.center??{x:token.document.x+w/2,y:token.document.y+h/2};
 const p=viewPoint(center,view),edge=viewPoint({x:center.x+w/2,y:center.y+h/2},view);
 if(!p||!edge||![p.x,p.y,edge.x,edge.y].every(Number.isFinite))return false;
 const r=view?.getBoundingClientRect()??{left:0,top:0,right:innerWidth,bottom:innerHeight};
 if(p.x<r.left||p.x>r.right||p.y<r.top||p.y>r.bottom)return false;
 entry.el.style.left=p.x+"px";entry.el.style.top=p.y+"px";
 entry.el.style.width=Math.max(20,Math.abs(edge.x-p.x)*2.15)+"px";
 entry.el.style.height=Math.max(20,Math.abs(edge.y-p.y)*2.15)+"px";
 return true;
}
function cleanup(key){const e=active.get(key);e?.el.remove();active.delete(key);}
function follow(){
 frame=0;const now=performance.now();
 for(const [key,e] of active){try{if(now>=e.until||!position(e))cleanup(key);}catch{cleanup(key);}}
 if(active.size)frame=requestAnimationFrame(follow);
}
function clear(){for(const key of active.keys())cleanup(key);if(frame)cancelAnimationFrame(frame);frame=0;}
function remember(key){if(seen.has(key))return false;seen.add(key);while(seen.size>256)seen.delete(seen.values().next().value);return true;}
function show(message){
 const {sceneId,tokenId,actorUuid,rune,effectId,user}=message;
 if(!Object.hasOwn(colors,rune)||typeof effectId!=="string")return;
 const token=visibleToken(sceneId,tokenId),actor=token?.actor,sender=game.users.get(user);
 if(!actor||actor.uuid!==actorUuid||!sender||!actor.testUserPermission(sender,"OWNER"))return;
 // Only an actual, currently active Shatter Rune effect can trigger this display.
 const effect=actor.effects.get(effectId);
 if(!effect||effect.disabled||effect.duration?.expired===true||effect.getFlag(ID,"shatterRune")!==rune)return;
 const key=actorUuid+":"+effectId;if(!remember(key))return;
 const el=document.createElement("div");el.className="ts-rune-fx";el.setAttribute("aria-hidden","true");el.style.setProperty("--rune-glow",colors[rune]);
 const ring=document.createElement("span");ring.className="ts-rune-fx-ring";el.append(ring);
 const reduced=globalThis.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
 for(const p of runeParticleLayout(reduced?8:22)){
  const s=document.createElement("span");s.className="ts-rune-fx-spark";
  for(const [k,v] of Object.entries({"--x":50+p.x*50+"%","--y":50+p.y*50+"%","--dx":p.dx*100+"%","--dy":p.dy*100+"%","--delay":p.delay+"ms","--size":p.size+"px","--rotation":p.rotation+"deg"}))s.style.setProperty(k,v);
  el.append(s);
 }
 document.body.append(el);const entry={el,sceneId,tokenId,actorUuid,until:performance.now()+RUNE_FX_DURATION};active.set(key,entry);
 if(!position(entry)){cleanup(key);return;}
 gatheringSound("rune");if(!frame)frame=requestAnimationFrame(follow);
}
function receive(message){
 if(message?.type!=="shatterRuneFX")return;
 // The document update and socket packet can reach the remote client in either order.
 try{
  const token=visibleToken(message.sceneId,message.tokenId);
  if(!token)return;
  if(token.actor?.effects.get(message.effectId))show(message);
  else setTimeout(()=>{try{show(message);}catch(e){console.debug(ID,"Rune FX",e);}},180);
 }catch(e){console.debug(ID,"Rune FX",e);}
}
export function installRuneFX(){
 if(installed)return;installed=true;
 game.socket?.on(CHANNEL,receive);
 Hooks.on("canvasTearDown",clear);
}
export function playShatterRuneFX(actor,effect,rune){
 const anchor=gatheringRewardAnchor(actor);
 if(!anchor||!effect?.id||!Object.hasOwn(colors,rune))return;
 unlockGatheringAudio();
 const message={type:"shatterRuneFX",...anchor,effectId:effect.id,rune,user:game.user.id};
 show(message);game.socket?.emit(CHANNEL,message);
}
