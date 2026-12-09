import {canvasView,mapToClient} from "./map-geometry.mjs";
import {bobberLanding} from "./fishing-concurrency.mjs";
import {gatheringSound,unlockGatheringAudio} from "./gathering-ui.mjs";
const ID="the-system",CHANNEL="module."+ID,NS="http://www.w3.org/2000/svg";
const local=new Map(),active=new Map(),finished=new Map();
const CAST=480,REEL=600,BITE=780,TTL=16*60*1000;
const finite=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y);
const clamp=v=>Math.min(1,Math.max(0,v));
const lerp=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
const add=(p,u,v)=>({x:p.x+u,y:p.y+v});
const xy=p=>p.x.toFixed(2)+" "+p.y.toFixed(2);
function path(el,d){el.setAttribute("d",d);}
function shape(parent,tag,attrs){const el=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));parent.append(el);return el;}
function markDone(id,seq){finished.set(id,seq);while(finished.size>256)finished.delete(finished.keys().next().value);}
let raf=0,installed=false;
function remove(id){const e=active.get(id);if(!e)return;e.svg.remove();active.delete(id);markDone(id,e.seq);}
function clear(){for(const id of [...active.keys()])remove(id);if(raf)cancelAnimationFrame(raf);raf=0;}
function visible(point){try{return game.user.isGM||!canvas.visibility?.tokenVision||canvas.visibility.testVisibility(point,{tolerance:2});}catch{return false;}}
function tokenFor(m){if(!canvas?.ready||canvas.scene?.id!==m.sceneId)return null;const token=canvas.tokens?.get(m.tokenId);return token?.actor?.uuid===m.actorUuid?token:null;}
function newEntry(m){
 const svg=document.createElementNS(NS,"svg");svg.classList.add("ts-fishing-world-fx");svg.setAttribute("aria-hidden","true");
 Object.assign(svg.style,{position:"fixed",inset:"0",width:"100%",height:"100%",pointerEvents:"none",zIndex:"85",overflow:"hidden"});
 const group=shape(svg,"g",{}),lineGroup=shape(group,"g",{});
 const lineShadow=shape(lineGroup,"path",{fill:"none",stroke:"#13242c","stroke-width":2.3,"stroke-linecap":"round",opacity:.8});
 const line=shape(lineGroup,"path",{fill:"none",stroke:"#d6e8dc","stroke-width":1.05,"stroke-linecap":"round"});
 const float=shape(lineGroup,"circle",{r:3.5,fill:"#d45d45",stroke:"#fff5d6","stroke-width":1});
 const ripple=shape(lineGroup,"circle",{fill:"none",stroke:"#b4eaff","stroke-width":1.4});
 const splash=shape(group,"g",{}),drops=Array.from({length:7},()=>shape(splash,"path",{stroke:"#d7f7ff","stroke-width":1.8,"stroke-linecap":"round",fill:"none"}));
 const rod=shape(group,"g",{}),rodShadow=shape(rod,"path",{stroke:"#201b16",fill:"none","stroke-width":5,"stroke-linecap":"round"});
 const rodBody=shape(rod,"path",{stroke:"#c89855",fill:"none","stroke-width":2.8,"stroke-linecap":"round"});
 const grip=shape(rod,"path",{stroke:"#55382b","stroke-width":5,"stroke-linecap":"round"});
 const reel=shape(rod,"circle",{r:4.5,fill:"#78858a",stroke:"#232b2f","stroke-width":1.4});
 const eye=shape(rod,"circle",{r:2,fill:"none",stroke:"#e0d9be","stroke-width":1.2});
 document.body.append(svg);
 return {...m,svg,group,lineGroup,lineShadow,line,float,ripple,splash,drops,rodShadow,rodBody,grip,reel,eye,mode:"ready",start:performance.now(),updated:performance.now(),endAfter:false};
}
function circle(el,p,r){el.setAttribute("cx",p.x);el.setAttribute("cy",p.y);if(r!==undefined)el.setAttribute("r",r);}
function paint(e,now){
 if(now-e.updated>TTL){remove(e.id);return;}
 const elapsed=now-e.start;
 if(e.mode==="retrieve"&&elapsed>=REEL){if(e.endAfter){remove(e.id);return;}e.mode="ready";}
 const token=tokenFor(e);if(!token||token.document.hidden){remove(e.id);return;}
 const center=token.center,view=canvasView(canvas),target={x:e.x,y:e.y},p=mapToClient(canvas,center,view),q=mapToClient(canvas,target,view);
 if(!finite(p)||!finite(q)||token.visible===false||!visible(center)||!visible(target)){e.svg.style.visibility="hidden";return;}
 const rect=view?.getBoundingClientRect();if(rect){e.svg.style.clipPath="inset("+Math.max(0,rect.top)+"px "+Math.max(0,innerWidth-rect.right)+"px "+Math.max(0,innerHeight-rect.bottom)+"px "+Math.max(0,rect.left)+"px)";}
 e.svg.style.visibility="visible";
 const grid=Number(canvas.scene.grid?.size)||100,edge=mapToClient(canvas,{x:center.x+grid,y:center.y},view);
 const size=finite(edge)?Math.max(12,Math.min(220,Math.hypot(edge.x-p.x,edge.y-p.y))):50;
 const dx=q.x-p.x,dy=q.y-p.y,dist=Math.max(1,Math.hypot(dx,dy)),ux=dist>1?dx/dist:1,uy=dy/dist,nx=-uy,ny=ux;
 const hand=add(p,ux*size*.18+nx*size*.12,uy*size*.18+ny*size*.12);
 const flex=e.mode==="cast"?Math.sin(Math.PI*clamp(elapsed/CAST))*size*.13:e.mode==="line"&&e.reelAt&&now-e.reelAt<350?Math.sin((now-e.reelAt)/350*Math.PI)*size*.10:0;
 const tip=add(hand,ux*size*.68+nx*flex,uy*size*.68+ny*flex);
 const bend=add(hand,ux*size*.43+nx*(flex*.3-size*.045),uy*size*.43+ny*(flex*.3-size*.045));
 const rodPath="M "+xy(hand)+" Q "+xy(bend)+" "+xy(tip);
 path(e.rodShadow,rodPath);path(e.rodBody,rodPath);path(e.grip,"M "+xy(hand)+" L "+xy(lerp(hand,bend,.29)));
 circle(e.reel,add(lerp(hand,bend,.2),nx*size*.045,ny*size*.045),Math.max(2,size*.055));circle(e.eye,tip,Math.max(1.1,size*.022));
 if(e.mode==="cast"&&elapsed>=CAST)e.mode="line";
 const deployed=e.mode==="line"||e.mode==="cast"||e.mode==="retrieve";
 e.lineGroup.style.display=deployed?"":"none";
 const t=e.mode==="cast"?clamp(elapsed/CAST):e.mode==="retrieve"?1-clamp(elapsed/REEL):1;
 const end=lerp(tip,q,t),arc=e.mode==="cast"?Math.sin(Math.PI*t)*Math.min(38,dist*.15):0;
 const bite=e.mode==="line"&&e.biteAt!=null?clamp((now-e.biteAt)/BITE):1;
 const tug=bite<1?Math.sin(Math.PI*bite):0;
 const wiggle=tug*Math.sin(bite*Math.PI*8)*Math.max(4,Math.min(10,size*.13));
 const dip=tug*(.5+.5*Math.sin(bite*Math.PI*6))*Math.max(5,Math.min(12,size*.15));
 const bob=add(end,nx*wiggle,ny*wiggle-arc+(e.mode==="line"?Math.sin(now/210)*1.4+dip:0));
 const mid=add(lerp(tip,bob,.5),0,e.mode==="line"?Math.min(8,dist*.025):0);
 const d="M "+xy(tip)+" Q "+xy(mid)+" "+xy(bob);path(e.line,d);path(e.lineShadow,d);circle(e.float,bob,Math.max(2,size*.035));
 circle(e.ripple,tug>0?bob:q,4+((now/38)%14)+tug*5);e.ripple.setAttribute("opacity",e.mode==="line"?Math.min(1,(1-((now/38)%14)/14)*.45+tug*.45):0);
 const burst=e.splashAt?clamp((now-e.splashAt)/480):1;e.splash.style.display=burst<1?"":"none";
 if(burst<1){e.splash.setAttribute("opacity",1-burst);for(let i=0;i<e.drops.length;i++){const angle=i/e.drops.length*2*Math.PI;const r=4+burst*size*.45,pt=add(q,Math.cos(angle)*r,Math.sin(angle)*r-burst*(1-burst)*size*.75);path(e.drops[i],"M "+xy(pt)+" l "+(Math.cos(angle)*4)+" "+(Math.sin(angle)*4));}}
}
function tick(){raf=0;const now=performance.now();for(const e of active.values())try{paint(e,now);}catch(err){console.debug(ID,"Fishing overlay",err);remove(e.id);}if(active.size)raf=requestAnimationFrame(tick);}
function receive(m){
 if(m?.type!=="fishingWorldFX"||typeof m.id!=="string"||!Number.isInteger(m.seq)||!["ready","cast","bite","reel","empty","miss","splash","end"].includes(m.action))return;
 let e=active.get(m.id);
 if(e&&(e.user!==m.user||m.seq<=e.seq))return;
 if(!e&&finished.has(m.id))return;
 if(!e){if(m.action!=="ready"||!finite(m))return;const token=tokenFor(m),user=game.users.get(m.user);if(!token||!user||!token.actor.testUserPermission(user,"OWNER"))return;
  // Only one fishing effect per token. Never change its document or movement.
  for(const old of [...active.values()])if(old.sceneId===m.sceneId&&old.tokenId===m.tokenId)remove(old.id);
  e=newEntry(m);active.set(m.id,e);
 }
 e.seq=m.seq;e.updated=performance.now();
 const audible=()=>{const token=tokenFor(e);return token&&!token.document.hidden&&token.visible!==false&&visible(token.center)&&visible({x:e.x,y:e.y});};
 const sound=k=>{if(audible())gatheringSound(k);};
 if(m.action==="cast"){e.mode="cast";e.start=e.updated;sound("fish-cast");}
 if(m.action==="bite"&&e.mode==="line"){e.biteAt=e.updated;sound("fish-bite");}
 if(m.action==="reel"&&["cast","line"].includes(e.mode)){e.reelAt=e.updated;sound("fish-reel");}
 if(["empty","miss","splash"].includes(m.action)&&["cast","line"].includes(e.mode)){e.mode="retrieve";e.start=e.updated;if(m.action==="splash")e.splashAt=e.updated;sound(m.action==="splash"?"fish-splash":m.action==="miss"?"fish-miss":"fish-empty");}
 if(m.action==="end"){if(e.mode==="retrieve"&&e.updated-e.start<REEL)e.endAfter=true;else remove(m.id);}
 if(active.size&&!raf)raf=requestAnimationFrame(tick);
}
export function installFishingFX(){if(installed)return;installed=true;game.socket?.on(CHANNEL,receive);Hooks.on("canvasTearDown",clear);}
export function beginFishingFX(anchor,spot){
 if(!anchor||!finite(spot))return null;
 unlockGatheringAudio();const id=foundry.utils.randomID(24);
 const grid=Number(canvas.scene?.grid?.size)||100,d=canvas.scene?.dimensions??{},left=Number(d.sceneX??0),top=Number(d.sceneY??0),width=Number(d.sceneWidth??canvas.scene?.width??0),height=Number(d.sceneHeight??canvas.scene?.height??0);
 const point=bobberLanding(spot,grid,[...active.values()].filter(e=>e.sceneId===anchor.sceneId&&["line","cast","ready"].includes(e.mode)),{left,top,right:left+width,bottom:top+height});
 local.set(id,{...anchor,id,user:game.user.id,x:point.x,y:point.y,seq:0,mode:"ready"});
 fishingFX(id,"ready");return id;
}
export function fishingFX(id,action){
 const e=local.get(id);if(!e)return;
 if(action==="cast"){if(e.mode!=="ready")return;e.mode="line";}
 if((action==="reel"||action==="bite")&&e.mode!=="line")return;
 if(["empty","miss","splash"].includes(action)){if(e.mode!=="line")return;e.mode="retrieve";}
 if(action!=="ready")unlockGatheringAudio();
 const packet={...e,type:"fishingWorldFX",seq:++e.seq,action};receive(packet);game.socket?.emit(CHANNEL,packet);
 if(action==="end")local.delete(id);
}

 // Show a single bite cue per cast, before opening the first encounter prompt.
 export async function fishingBiteCue(id){
  const e=local.get(id);if(!e||e.mode!=="line"||e.biteShown)return;
  e.biteShown=true;fishingFX(id,"bite");
  await new Promise(resolve=>setTimeout(resolve,BITE+60));
 }

export async function finishFishingRetrieval(id,action){
 const e=local.get(id);if(!e||e.mode!=="line")return;
 fishingFX(id,action);
 await new Promise(resolve=>setTimeout(resolve,REEL+60));
}
