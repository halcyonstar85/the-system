import {enchantedFishingCue} from "./enchanted-fishing-audio.mjs";
import {enchantedVisual,ENCHANTED_CAST,ENCHANTED_REEL} from "./enchanted-fishing-style.mjs";
import {createEnchantedFX,paintEnchantedFX} from "./enchanted-fishing-fx.mjs";
import {tinkerVisual,tinkerMotion,TINKER_REEL} from "./tinker-fishing-motion.mjs";
import {canvasView,mapToClient} from "./map-geometry.mjs";
import {bobberLanding} from "./fishing-concurrency.mjs";
import {flyFlight,flyLanding,flySearching,validFlyLanding,flySmooth,flyRipple,flyLinePath} from "./fly-fishing-motion.mjs";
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
let raf=0,installed=false,lastFrame=0;
function remove(id){const e=active.get(id);if(!e)return;e.svg.remove();active.delete(id);markDone(id,e.seq);}
function clear(){for(const id of [...active.keys()])remove(id);local.clear();if(raf)cancelAnimationFrame(raf);raf=0;lastFrame=0;}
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
 const gadget=tinkerVisual(m.ability,m.tinkerBait),device=shape(group,"g",{}),burst=shape(group,"g",{});
 const gadgetArt=shape(device,"image",{x:-32,y:-32,width:64,height:64});
 if(gadget)gadgetArt.setAttribute("href","modules/the-system/assets/professions/tinker-bait/"+gadget+"-world.svg");
 const fuse=shape(device,"g",{}),spark=shape(fuse,"circle",{cx:18,cy:-17,r:3,fill:"#fff2a0"}),sparkHalo=shape(fuse,"circle",{cx:18,cy:-17,r:7,fill:"#ffb44d",opacity:.5});
 const claws=shape(device,"g",{stroke:"#d7e5ed","stroke-width":3,fill:"none","stroke-linecap":"round","stroke-linejoin":"round"}),clawLeft=shape(claws,"path",{}),clawRight=shape(claws,"path",{});
 const flash=shape(burst,"circle",{fill:"#fff2bd"}),shock=shape(burst,"circle",{fill:"none",stroke:"#ffcf77","stroke-width":3}),water=shape(burst,"circle",{fill:"none",stroke:"#bbecff","stroke-width":2});
 const motes=Array.from({length:10},()=>shape(burst,"circle",{fill:"#a9dfef"}));
 device.style.display=burst.style.display="none";
 const magic=enchantedVisual(m.ability,m.enchantedStyle),magicFX=createEnchantedFX(group,magic);
 document.body.append(svg);
 return {...m,svg,group,lineGroup,lineShadow,line,float,ripple,splash,drops,rod,rodKey,gadget,magic,magicFX,device,gadgetArt,fuse,spark,sparkHalo,claws,clawLeft,clawRight,burst,flash,shock,water,motes,mode:"ready",start:performance.now(),updated:performance.now(),endAfter:false};
}
function sceneBounds(){
 const d=canvas.scene?.dimensions??{},left=Number(d.sceneX??0),top=Number(d.sceneY??0);
 return {left,top,right:left+Number(d.sceneWidth??canvas.scene?.width??0),bottom:top+Number(d.sceneHeight??canvas.scene?.height??0)};
}
function flyHeading(e,center){return center?{x:e.x-center.x,y:e.y-center.y}:{x:1,y:0};}
function flightPoint(e,now){return flyLanding(e,now-e.start,Number(canvas.scene?.grid?.size)||100,sceneBounds(),flyHeading(e,tokenFor(e)?.center));}
function circle(el,p,r){el.setAttribute("cx",p.x);el.setAttribute("cy",p.y);if(r!==undefined)el.setAttribute("r",r);}
function reelDuration(e){return e.ability==="cha"?ENCHANTED_REEL:e.gadget||tinkerVisual(e.ability,e.tinkerBait)?TINKER_REEL:REEL;}
function paintTinker(e,now,elapsed,hand,q,size){
 const drone=e.gadget==="drone",motion=tinkerMotion(e.gadget,e.mode,elapsed,CAST),t=motion.progress,retrieving=e.mode==="retrieve",searching=e.mode==="line",casting=e.mode==="cast";
 const at=add(lerp(hand,q,motion.travel),0,-size*motion.lift),scale=Math.max(.28,size/(drone?108:125));
 const tug=e.reelAt&&now-e.reelAt<350?Math.sin((now-e.reelAt)/350*Math.PI):0;
 const bite=e.biteAt!=null&&now-e.biteAt<BITE?Math.sin((now-e.biteAt)/BITE*Math.PI):0;
 const grip=add(hand,-size*.1*tug,0);
 if(drone&&searching){at.x+=Math.sin(now/190)*size*.035;at.y+=Math.cos(now/210)*size*.025+bite*size*.1;}
 e.rod.style.display="none";e.float.style.display="none";e.lineGroup.style.display=e.mode==="ready"?"none":"";
 e.device.style.display=e.retrieved||(!drone&&retrieving&&t>=.13)?"none":"";
 e.device.setAttribute("transform","translate("+xy(at)+") scale("+scale+") rotate("+(!drone&&casting?Math.sin(Math.PI*t)*120:drone?Math.sin(now/160)*4:0)+")");
 e.fuse.style.display=!drone&&e.mode!=="ready"?"":"none";
 e.sparkHalo.setAttribute("r",6+2*Math.sin(now/45));e.spark.setAttribute("r",2.5+Math.abs(Math.sin(now/53)));
 e.claws.style.display=drone?"":"none";
 const closed=drone&&(bite>.2||tug>.1||retrieving&&e.retrieveAction==="splash"),spread=closed?5:13;
 path(e.clawLeft,"M -12 10 L -14 20 L "+(-spread)+" 28 L -2 23");path(e.clawRight,"M 12 10 L 14 20 L "+spread+" 28 L 2 23");
 const tether=!drone&&!e.retrieved&&(casting||searching||retrieving&&t<.13);
 e.line.style.display=e.lineShadow.style.display=tether?"":"none";
 if(tether){const mid=add(lerp(grip,at,.5),0,searching?Math.max(0,size*.09*(1-tug)):0),d="M "+xy(grip)+" Q "+xy(mid)+" "+xy(at);path(e.line,d);path(e.lineShadow,d);e.line.setAttribute("stroke","#e1d4a9");e.line.setAttribute("stroke-dasharray","none");}
 circle(e.ripple,q,size*(.05+.13*((now/650)%1)));e.ripple.setAttribute("opacity",searching?(.18+bite*.45):0);
 e.burst.style.display="none";e.splash.style.display="none";
 if(!drone&&retrieving&&t>=.13&&t<1){
  const u=(t-.13)/.87;e.burst.style.display="";
  circle(e.flash,q,Math.max(1,size*(.12+.35*Math.sin(Math.PI*Math.min(1,u*2)))));e.flash.setAttribute("opacity",Math.max(0,1-u*3.4));
  circle(e.shock,q,size*(.08+.7*u));e.shock.setAttribute("opacity",1-u);
  circle(e.water,q,size*(.15+.9*u));e.water.setAttribute("opacity",.85*(1-u));
  for(let i=0;i<e.motes.length;i++){const angle=i/e.motes.length*Math.PI*2,r=size*(.12+.66*u),pt=add(q,Math.cos(angle)*r,Math.sin(angle)*r-Math.sin(Math.PI*u)*size*.38);circle(e.motes[i],pt,Math.max(1,size*.035*(1-u)));e.motes[i].setAttribute("opacity",1-u);}
 }
 if(drone&&retrieving&&e.retrieveAction==="splash"&&t<.95){
  e.splash.style.display="";e.splash.setAttribute("opacity",Math.min(1,(1-t)*2));
  for(let i=0;i<e.drops.length;i++){const u=(t*3+i/e.drops.length)%1,angle=i/e.drops.length*Math.PI*2,r=size*(.08+.23*u),pt=add(at,Math.cos(angle)*r,Math.sin(angle)*r+size*.17-Math.sin(Math.PI*u)*size*.15);path(e.drops[i],"M "+xy(pt)+" l "+(Math.cos(angle)*4)+" "+(Math.sin(angle)*4));}
 }
 if(e.retrieved){e.device.style.display="none";e.lineGroup.style.display="none";}
}
// Capture canvas geometry before SVG writes, once for the shared animation frame.
function fishingFrame(){
 const view=canvasView(canvas),rect=view?.getBoundingClientRect(),matrix=canvas?.stage?.worldTransform,screen=canvas?.app?.renderer?.screen;
 const width=Number(screen?.width??rect?.width),height=Number(screen?.height??rect?.height);
 const project=point=>{
  try{if(matrix&&rect?.width>0&&rect?.height>0&&width>0&&height>0){const p=matrix.apply(point);if(finite(p))return {x:rect.left+p.x*rect.width/width,y:rect.top+p.y*rect.height/height};}}catch{}
  return mapToClient(canvas,point,view);
 };
 return {rect,project};
}
function paint(e,now,frame){
 if(now-e.updated>TTL){remove(e.id);return;}
 const elapsed=now-e.start;
 if(e.mode==="retrieve"&&elapsed>=reelDuration(e)){if(e.endAfter){remove(e.id);return;}e.mode="ready";e.retrieved=true;}
 const token=tokenFor(e);if(!token||token.document.hidden){remove(e.id);return;}
 if(e.mode==="cast"&&elapsed>=(e.magic?ENCHANTED_CAST:CAST))e.mode="line";
 const grid=Number(canvas.scene.grid?.size)||100,searching=flySearching(e),center=token.center,heading=searching?flyHeading(e,center):null,flight=searching?flyFlight(elapsed,grid,heading):null;
 const {project,rect}=frame,anchor={x:e.x,y:e.y},target=e.hookPoint??(searching?flyLanding(anchor,elapsed,grid,sceneBounds(),heading,flight):anchor),p=project(center),q=project(target),aim=e.ability==="dex"?project(anchor):q;
 if(!finite(p)||!finite(q)||!finite(aim)||token.visible===false||!visible(center)||!visible(target)){e.svg.style.visibility="hidden";return;}
 if(rect){e.svg.style.clipPath="inset("+Math.max(0,rect.top)+"px "+Math.max(0,innerWidth-rect.right)+"px "+Math.max(0,innerHeight-rect.bottom)+"px "+Math.max(0,rect.left)+"px)";}
 e.svg.style.visibility="visible";
 const edge=project({x:center.x+grid,y:center.y});
 const gridPixels=finite(edge)?Math.hypot(edge.x-p.x,edge.y-p.y):50,size=Math.max(12,Math.min(220,gridPixels));
 const dx=aim.x-p.x,dy=aim.y-p.y,dist=Math.max(1,Math.hypot(dx,dy)),ux=dist>1?dx/dist:1,uy=dy/dist,nx=-uy,ny=ux;
 const hand=add(p,ux*size*.18+nx*size*.12,uy*size*.18+ny*size*.12);
 if(e.magicFX){
  e.rod.style.display=e.lineGroup.style.display=e.splash.style.display="none";
  const bite=e.biteAt!=null&&now-e.biteAt<BITE?Math.sin(Math.PI*(now-e.biteAt)/BITE):0,reel=e.reelAt&&now-e.reelAt<350?Math.sin(Math.PI*(now-e.reelAt)/350):0;
  paintEnchantedFX(e.magicFX,{mode:e.mode,elapsed,action:e.retrieveAction,now,hand,target:q,size,bite,reel});return;
 }
 if(e.gadget){paintTinker(e,now,elapsed,hand,q,size);return;}
 const fly=e.ability==="dex",noodle=e.ability==="str",tinker=e.ability==="int",enchanted=e.ability==="cha";
 const flex=e.mode==="cast"?Math.sin(Math.PI*clamp(elapsed/CAST))*size*.13:e.mode==="line"&&e.reelAt&&now-e.reelAt<350?Math.sin((now-e.reelAt)/350*Math.PI)*size*.10:0;
 const settle=e.flyStop?flySmooth((now-e.flyStop.at)/240):1,stopped=fly&&!searching?e.flyStop?.flight:null;
 const sweep=flight?.sweep??(stopped?stopped.sweep*(1-settle):0);
 const reach=size*1.12,bend=fly?0:flex;
 const tip=add(hand,ux*reach*Math.cos(sweep)+nx*(bend+reach*Math.sin(sweep)),uy*reach*Math.cos(sweep)+ny*(bend+reach*Math.sin(sweep)));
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
 let bob,d,ripplePoint=q,flyContact=0,flyRippleRadius=0;
 if(fly){
  // Initial deployment blends once; false casts never use the generic bobber arc.
  const deploy=searching?flySmooth(elapsed/CAST):1;
  const previous=e.flyStop&&settle<1?project(e.flyStop.point):null;
  const surface=finite(previous)?lerp(previous,q,settle):q;
  const remain=e.mode==="retrieve"?t:deploy,ground=lerp(tip,surface,remain);
  const altitude=(flight?.lift??((stopped?.lift??0)*(1-settle)))/grid*gridPixels;
  const visualAltitude=altitude*remain;
  bob=add(ground,nx*wiggle,ny*wiggle-visualAltitude+(searching?0:dip));
  const loop=(flight?.loop??((stopped?.loop??0)*(1-settle)))*remain;
  d=flyLinePath(tip,bob,Math.atan2(tip.y-hand.y,tip.x-hand.x),loop,size);
  ripplePoint=surface;
  flyContact=deploy>=.999?flyRipple(visualAltitude/Math.max(1e-6,gridPixels)):0;
  flyRippleRadius=Math.max(2,size*(.035+flyContact*.09));
 }else{
  bob=add(end,nx*wiggle,ny*wiggle-arc+(e.mode==="line"?Math.sin(now/210)*1.4+dip:0));
  const mid=add(lerp(tip,bob,.5),0,e.mode==="line"?Math.min(8,dist*.025):0);
  d="M "+xy(tip)+" Q "+xy(mid)+" "+xy(bob);
 }
 path(e.line,d);path(e.lineShadow,d);circle(e.float,bob,Math.max(2,size*(fly?.022:tinker?.045:enchanted?.05:.035)));e.float.setAttribute("fill",fly?"#b9d6b2":enchanted?"#c39dff":tinker?"#d3a85b":"#d45d45");e.line.setAttribute("stroke",enchanted?"#d0a5ff":tinker?"#b5c7d4":"#d6e8dc");e.line.setAttribute("stroke-dasharray",enchanted?"4 3":tinker?"2 2":"none");
 if(fly){circle(e.ripple,ripplePoint,flyRippleRadius+tug*3);e.ripple.setAttribute("opacity",deployed&&e.mode!=="retrieve"?flyContact*(.65+.25*tug):0);}
 else{circle(e.ripple,tug>0?bob:q,4+((now/(noodle?22:38))%14)+tug*5);e.ripple.setAttribute("stroke",enchanted?"#d0a5ff":"#b4eaff");e.ripple.setAttribute("opacity",e.mode==="line"?Math.min(1,(1-((now/38)%14)/14)*.45+tug*.45):0);}
 const burst=e.splashAt?clamp((now-e.splashAt)/480):1;e.splash.style.display=burst<1?"":"none";
 if(burst<1){e.splash.setAttribute("opacity",1-burst);for(let i=0;i<e.drops.length;i++){const angle=i/e.drops.length*2*Math.PI;const r=4+burst*size*.45,pt=add(q,Math.cos(angle)*r,Math.sin(angle)*r-burst*(1-burst)*size*.75);path(e.drops[i],"M "+xy(pt)+" l "+(Math.cos(angle)*4)+" "+(Math.sin(angle)*4));}}
}
function tick(){raf=0;const now=performance.now();if(now-lastFrame<32){if(active.size)raf=requestAnimationFrame(tick);return;}lastFrame=now;const frame=fishingFrame();for(const e of active.values())try{paint(e,now,frame);}catch(err){console.debug(ID,"Fishing overlay",err);remove(e.id);}if(active.size)raf=requestAnimationFrame(tick);}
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
 const sound=k=>{if(!audible())return;const cue=e.magic?enchantedFishingCue(e.magic,m.action):k;if(cue)gatheringSound(cue);};
 if(m.action==="cast"){e.mode="cast";e.start=e.updated;e.hookPoint=null;e.flyStop=null;e.retrieved=false;sound("fish-cast");}
 // The caster broadcasts one map-space landing point. Keep it for every
 // subsequent check and reel action; never resume false casts after a bite.
 if(["bite","empty","miss","splash"].includes(m.action)&&flySearching(e)){
  const grid=Number(canvas.scene?.grid?.size)||100;
  const point=flightPoint(e,e.updated);
  e.flyStop={at:e.updated,point,flight:flyFlight(e.updated-e.start,grid,flyHeading(e,tokenFor(e)?.center))};
  e.hookPoint=validFlyLanding(e,m.hookPoint,grid)?{x:m.hookPoint.x,y:m.hookPoint.y}:point;
 }
 if(m.action==="bite"&&["cast","line"].includes(e.mode)){e.mode="line";e.biteAt=e.updated;sound("fish-bite");}
 if(m.action==="reel"&&["cast","line"].includes(e.mode)){e.reelAt=e.updated;sound("fish-reel");}
 if(["empty","miss","splash"].includes(m.action)&&["cast","line"].includes(e.mode)){e.mode="retrieve";e.start=e.updated;e.retrieveAction=m.action;if(m.action==="splash")e.splashAt=e.updated;sound(e.gadget==="blast"?"fish-splash":m.action==="splash"?"fish-splash":m.action==="miss"?"fish-miss":"fish-empty");}
 if(m.action==="end"){if(e.mode==="retrieve"&&e.updated-e.start<reelDuration(e))e.endAfter=true;else remove(m.id);}
 if(active.size&&!raf)raf=requestAnimationFrame(tick);
}
export function installFishingFX(){if(installed)return;installed=true;game.socket?.on(CHANNEL,receive);Hooks.on("canvasTearDown",clear);}
export function beginFishingFX(anchor,spot,rodKey="standard-0",ability="wis",tinkerBait="",enchantedStyle="sorcerer"){
 if(!anchor||!finite(spot))return null;
 unlockGatheringAudio();const id=foundry.utils.randomID(24);
 const grid=Number(canvas.scene?.grid?.size)||100,d=canvas.scene?.dimensions??{},left=Number(d.sceneX??0),top=Number(d.sceneY??0),width=Number(d.sceneWidth??canvas.scene?.width??0),height=Number(d.sceneHeight??canvas.scene?.height??0);
 const point=bobberLanding(spot,grid,[...active.values()].filter(e=>e.sceneId===anchor.sceneId&&["line","cast","ready"].includes(e.mode)),{left,top,right:left+width,bottom:top+height});
 local.set(id,{...anchor,id,user:game.user.id,x:point.x,y:point.y,rodKey:validRodKey(rodKey),ability:["wis","dex","str","int","cha"].includes(ability)?ability:"wis",tinkerBait:tinkerVisual(ability,tinkerBait),enchantedStyle:enchantedVisual(ability,enchantedStyle),seq:0,mode:"ready"});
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
 await new Promise(resolve=>setTimeout(resolve,reelDuration(e)+60));
}
