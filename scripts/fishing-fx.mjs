import {canvasView,mapToClient} from "./map-geometry.mjs";
import {bobberLanding} from "./fishing-concurrency.mjs";
import {flyFlight,flyLanding,flySearching,validFlyLanding} from "./fly-fishing-motion.mjs";
import {validRodKey,rodSpritePath,rodPose} from "./fishing-rod-art.mjs";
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
 const rodKey=validRodKey(m.rodKey),art=rodSpritePath(rodKey);
 const rod=shape(group,"image",{x:0,y:0,width:224,height:24,preserveAspectRatio:"none"});
 if(art)rod.setAttribute("href",art);else rod.style.display="none";
 document.body.append(svg);
 return {...m,svg,group,lineGroup,lineShadow,line,float,ripple,splash,drops,rod,rodKey,mode:"ready",start:performance.now(),updated:performance.now(),endAfter:false};
}
function sceneBounds(){
 const d=canvas.scene?.dimensions??{},left=Number(d.sceneX??0),top=Number(d.sceneY??0);
 return {left,top,right:left+Number(d.sceneWidth??canvas.scene?.width??0),bottom:top+Number(d.sceneHeight??canvas.scene?.height??0)};
}
function flightPoint(e,now){return flyLanding(e,now-e.start,Number(canvas.scene?.grid?.size)||100,sceneBounds());}
function circle(el,p,r){el.setAttribute("cx",p.x);el.setAttribute("cy",p.y);if(r!==undefined)el.setAttribute("r",r);}
function paint(e,now){
 if(now-e.updated>TTL){remove(e.id);return;}
 const elapsed=now-e.start;
 if(e.mode==="retrieve"&&elapsed>=REEL){if(e.endAfter){remove(e.id);return;}e.mode="ready";}
 const token=tokenFor(e);if(!token||token.document.hidden){remove(e.id);return;}
 if(e.mode==="cast"&&elapsed>=CAST)e.mode="line";
 const grid=Number(canvas.scene.grid?.size)||100,searching=flySearching(e),flight=searching?flyFlight(elapsed,grid):null;
 const center=token.center,view=canvasView(canvas),anchor={x:e.x,y:e.y},target=e.hookPoint??(searching?flightPoint(e,now):anchor),p=mapToClient(canvas,center,view),q=mapToClient(canvas,target,view),aim=mapToClient(canvas,searching?anchor:target,view);
 if(!finite(p)||!finite(q)||!finite(aim)||token.visible===false||!visible(center)||!visible(target)){e.svg.style.visibility="hidden";return;}
 const rect=view?.getBoundingClientRect();if(rect){e.svg.style.clipPath="inset("+Math.max(0,rect.top)+"px "+Math.max(0,innerWidth-rect.right)+"px "+Math.max(0,innerHeight-rect.bottom)+"px "+Math.max(0,rect.left)+"px)";}
 e.svg.style.visibility="visible";
 const edge=mapToClient(canvas,{x:center.x+grid,y:center.y},view);
 const gridPixels=finite(edge)?Math.hypot(edge.x-p.x,edge.y-p.y):50,size=Math.max(12,Math.min(220,gridPixels));
 const dx=aim.x-p.x,dy=aim.y-p.y,dist=Math.max(1,Math.hypot(dx,dy)),ux=dist>1?dx/dist:1,uy=dy/dist,nx=-uy,ny=ux;
 const hand=add(p,ux*size*.18+nx*size*.12,uy*size*.18+ny*size*.12);
 const fly=e.ability==="dex",noodle=e.ability==="str",tinker=e.ability==="int",enchanted=e.ability==="cha",surface=e.mode==="line"&&searching;
 const flex=e.mode==="cast"?Math.sin(Math.PI*clamp(elapsed/CAST))*size*.13:e.mode==="line"&&e.reelAt&&now-e.reelAt<350?Math.sin((now-e.reelAt)/350*Math.PI)*size*.10:0;
 const sweep=flight?.sweep??0;
 const reach=size*1.12;
 const tip=add(hand,ux*reach*Math.cos(sweep)+nx*(flex+reach*Math.sin(sweep)),uy*reach*Math.cos(sweep)+ny*(flex+reach*Math.sin(sweep)));
 // Keep the line joined to the rod tip throughout casting and retrieval.
 e.rod.setAttribute("transform",rodPose(hand,tip));
 const deployed=e.mode==="line"||e.mode==="cast"||e.mode==="retrieve";
 e.lineGroup.style.display=deployed?"":"none";e.line.style.display=e.lineShadow.style.display=noodle?"none":"";e.float.style.display=noodle?"none":"";
 const t=e.mode==="cast"?clamp(elapsed/CAST):e.mode==="retrieve"?1-clamp(elapsed/REEL):1;
 const end=lerp(tip,q,t),arc=e.mode==="cast"?Math.sin(Math.PI*t)*Math.min(38,dist*.15):0;
 const bite=e.mode==="line"&&e.biteAt!=null?clamp((now-e.biteAt)/BITE):1;
 const tug=bite<1?Math.sin(Math.PI*bite):0;
 const wiggle=tug*Math.sin(bite*Math.PI*8)*Math.max(4,Math.min(10,size*.13));
 const dip=tug*(.5+.5*Math.sin(bite*Math.PI*6))*Math.max(5,Math.min(12,size*.15));
 const lift=flight?flight.lift/grid*gridPixels*t:0;
 const bob=add(end,nx*wiggle,ny*wiggle-arc-lift+(e.mode==="line"&&!searching?Math.sin(now/210)*1.4+dip:0));
 const mid=add(lerp(tip,bob,.5),0,e.mode==="line"?Math.min(8,dist*.025):0);
 const stroke=flight?Math.sin(flight.phase*1.5):0;
 const c1=add(lerp(tip,bob,.3),nx*stroke*size*.75,ny*stroke*size*.75-size*.22),c2=add(lerp(tip,bob,.72),-nx*stroke*size*.45,-ny*stroke*size*.45-size*.12);
 const d=searching?"M "+xy(tip)+" C "+xy(c1)+" "+xy(c2)+" "+xy(bob):"M "+xy(tip)+" Q "+xy(mid)+" "+xy(bob);path(e.line,d);path(e.lineShadow,d);circle(e.float,bob,Math.max(2,size*(fly?.022:tinker?.045:enchanted?.05:.035)));e.float.setAttribute("fill",fly?"#b9d6b2":enchanted?"#c39dff":tinker?"#d3a85b":"#d45d45");e.line.setAttribute("stroke",enchanted?"#d0a5ff":tinker?"#b5c7d4":"#d6e8dc");e.line.setAttribute("stroke-dasharray",enchanted?"4 3":tinker?"2 2":"none");
 circle(e.ripple,tug>0?bob:q,4+((now/(noodle?22:38))%14)+tug*5);e.ripple.setAttribute("stroke",enchanted?"#d0a5ff":"#b4eaff");e.ripple.setAttribute("opacity",e.mode==="line"?(surface?Math.max(0,1-flight.lift/(grid*.18))*.45:Math.min(1,(1-((now/38)%14)/14)*.45+tug*.45)):0);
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
 if(m.action==="cast"){e.mode="cast";e.start=e.updated;e.hookPoint=null;sound("fish-cast");}
 // The caster broadcasts one map-space landing point. Keep it for every
 // subsequent check and reel action; never resume false casts after a bite.
 if(["bite","empty","miss","splash"].includes(m.action)&&flySearching(e)){
  const grid=Number(canvas.scene?.grid?.size)||100;
  e.hookPoint=validFlyLanding(e,m.hookPoint,grid)?{x:m.hookPoint.x,y:m.hookPoint.y}:flightPoint(e,e.updated);
 }
 if(m.action==="bite"&&["cast","line"].includes(e.mode)){e.mode="line";e.biteAt=e.updated;sound("fish-bite");}
 if(m.action==="reel"&&["cast","line"].includes(e.mode)){e.reelAt=e.updated;sound("fish-reel");}
 if(["empty","miss","splash"].includes(m.action)&&["cast","line"].includes(e.mode)){e.mode="retrieve";e.start=e.updated;if(m.action==="splash")e.splashAt=e.updated;sound(m.action==="splash"?"fish-splash":m.action==="miss"?"fish-miss":"fish-empty");}
 if(m.action==="end"){if(e.mode==="retrieve"&&e.updated-e.start<REEL)e.endAfter=true;else remove(m.id);}
 if(active.size&&!raf)raf=requestAnimationFrame(tick);
}
export function installFishingFX(){if(installed)return;installed=true;game.socket?.on(CHANNEL,receive);Hooks.on("canvasTearDown",clear);}
export function beginFishingFX(anchor,spot,rodKey="standard-0",ability="wis"){
 if(!anchor||!finite(spot))return null;
 unlockGatheringAudio();const id=foundry.utils.randomID(24);
 const grid=Number(canvas.scene?.grid?.size)||100,d=canvas.scene?.dimensions??{},left=Number(d.sceneX??0),top=Number(d.sceneY??0),width=Number(d.sceneWidth??canvas.scene?.width??0),height=Number(d.sceneHeight??canvas.scene?.height??0);
 const point=bobberLanding(spot,grid,[...active.values()].filter(e=>e.sceneId===anchor.sceneId&&["line","cast","ready"].includes(e.mode)),{left,top,right:left+width,bottom:top+height});
 local.set(id,{...anchor,id,user:game.user.id,x:point.x,y:point.y,rodKey:validRodKey(rodKey),ability:["wis","dex","str","int","cha"].includes(ability)?ability:"wis",seq:0,mode:"ready"});
 fishingFX(id,"ready");return id;
}
export function fishingFX(id,action){
 const e=local.get(id);if(!e)return;
 if(action==="cast"){if(e.mode!=="ready")return;e.mode="line";}
 if((action==="reel"||action==="bite")&&e.mode!=="line")return;
 if(["empty","miss","splash"].includes(action)){if(e.mode!=="line")return;e.mode="retrieve";}
 if(action!=="ready")unlockGatheringAudio();
 const visual=active.get(id);
 if(["bite","empty","miss","splash"].includes(action)&&visual&&flySearching(visual))e.hookPoint=flightPoint(visual,performance.now());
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
