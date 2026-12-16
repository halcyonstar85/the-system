// NPC disposition/facing marker. A separate, non-interactive canvas graphic;
// never modify the native combat turn marker or the token's texture/ring.
const ID="the-system",SETTING="npcFacingRings";
const entries=new Map();
export const TRAINER_RING_COLOR=0x43b9ff;
// Use the same world actor designation as trainerConfig, including unlinked tokens.
export function isTrainerToken(token,actors=globalThis.game?.actors){
 const actor=token?.actor;if(actor?.type!=="npc")return false;
 const base=actors?.get(token.document?.actorId??actor.id)??actor.baseActor??actor;
 return (base.getFlag?.(ID,"professionTrainer")??base.flags?.[ID]?.professionTrainer)?.enabled===true;
}
export const DISPOSITION_COLORS=Object.freeze({"-1":0xf05252,"0":0xf2d34f,"1":0x52d983});
export const npcRingColor=(disposition,gm=false)=>Number(disposition)===-2?(gm?DISPOSITION_COLORS[0]:null):DISPOSITION_COLORS[Number(disposition)]??null;
export const facingAngle=degrees=>Math.PI/2+(Number(degrees)||0)*Math.PI/180;
export function facingQuarters(gap=.075){
 // Foundry's zero rotation faces south. Left/right are the creature's own.
 return ["front","left","rear","right"].map((side,i)=>{const middle=Math.PI/2+i*Math.PI/2;return {side,middle,start:middle-Math.PI/4+gap,end:middle+Math.PI/4-gap};});
}
export function facingRingDimensions(w,h){
 const size=Math.max(Number(w)||0,Number(h)||0);
 // Keep the outer halo inside the previous ring envelope; build the brighter detail inward.
 return {radius:size*.615,width:size*.036,glow:size*.082,innerRadius:size*.573,innerWidth:size*.009,markerDepth:size*.023,markerHalfWidth:size*.034};
}
export function activeRingCombatant(token,combat){
 if(!combat?.started||combat.active===false||!token?.document?.id)return null;
 const sceneId=token.document.parent?.id??token.scene?.id;
 const combatScene=typeof combat.scene==="string"?combat.scene:combat.scene?.id??combat.sceneId;
 if(combatScene&&sceneId&&combatScene!==sceneId)return null;
 const list=combat.combatants;
 if(!list)return null;
 for(const c of typeof list.values==="function"?list.values():list){
  const id=c.tokenId??c.token?.id;
  const scene=c.sceneId??c.scene?.id??c.token?.parent?.id??combatScene;
  if(id===token.document.id&&(!scene||!sceneId||scene===sceneId))return c;
 }
 return null;
}
export function ringPresentation(token,gm=false,combat=globalThis.game?.combat,dispositionEnabled=true){
 if(token?.actor?.type!=="npc"||token.isPreview||token.destroyed||token.document?.hidden&&!gm||Number(token.actor.system?.attributes?.hp?.value??1)<=0)return null;
 if(Number(token.document?.disposition)===-2&&!gm)return null;
 const combatant=activeRingCombatant(token,combat);
 if(combatant?.isDefeated||combatant?.defeated||token.combatant?.isDefeated||token.combatant?.defeated)return null;
 if(isTrainerToken(token))return {color:TRAINER_RING_COLOR,facing:true};
 const color=npcRingColor(token.document?.disposition,gm);
 return dispositionEnabled&&combatant&&color!==null?{color,facing:true}:null;
}
export function ringEligible(token,gm=false,combat=globalThis.game?.combat){return !!ringPresentation(token,gm,combat);}
function dispose(token){
 const row=entries.get(token);if(!row)return;
 entries.delete(token);
 if(!row.graphic.destroyed){row.graphic.parent?.removeChild(row.graphic);row.graphic.destroy();}
}
function clear(){for(const t of [...entries.keys()])dispose(t);}
function arc(g,r,start,end,color,width,alpha){
 // Foundry v14 uses PIXI Graphics; accommodate either supported graphics API.
 if(typeof g.lineStyle==="function"){g.lineStyle(width,color,alpha);g.moveTo(Math.cos(start)*r,Math.sin(start)*r);g.arc(0,0,r,start,end);}
 else{g.moveTo(Math.cos(start)*r,Math.sin(start)*r);g.arc(0,0,r,start,end);g.stroke({width,color,alpha,cap:"round"});}
}
function line(g,points,color,width,alpha){
 if(typeof g.lineStyle==="function")g.lineStyle(width,color,alpha);
 g.moveTo(points[0][0],points[0][1]);for(const [x,y] of points.slice(1))g.lineTo(x,y);
 if(typeof g.lineStyle!=="function")g.stroke({width,color,alpha,cap:"round",join:"round"});
}
function paint(g,w,h,color){
 g.clear();
 const {radius:r,width,glow,innerRadius,innerWidth,markerDepth,markerHalfWidth}=facingRingDimensions(w,h);
 const segments=facingQuarters(.09);
 // Layered additive-looking strokes, without expensive blur filters or a ticker.
 const highlight=((color&0xff0000)+Math.round((255-(color>>16))*.48)*65536)|((color&0x00ff00)+Math.round((255-((color>>8)&255))*.48)*256)|((color&255)+Math.round((255-(color&255))*.48));
 for(const q of segments)arc(g,r,q.start,q.end,color,glow,.10);
 for(const q of segments)arc(g,r,q.start,q.end,color,glow*.77,.17);
 for(const q of segments)arc(g,r,q.start,q.end,color,glow*.58,.23);
 for(const q of segments){
  const front=q.side==="front";
  arc(g,r,q.start,q.end,color,width,front?.98:.88);
  arc(g,r-width*.16,q.start+.012,q.end-.012,highlight,width*.32,front?.94:.75);
  arc(g,innerRadius,q.start+.045,q.end-.045,color,innerWidth,front?.67:.42);
  // Short radial end caps tie the inner projection to the main arc.
  for(const a of [q.start+.045,q.end-.045])line(g,[[Math.cos(a)*innerRadius,Math.sin(a)*innerRadius],[Math.cos(a)*(r-width*.5),Math.sin(a)*(r-width*.5)]],color,innerWidth,.50);
 }
 // Keep the directional chevron inside the old outer clearance.
 const y=r-width*.18,d=markerHalfWidth;
 const points=[[-d,y],[0,y+markerDepth],[d,y]];
 line(g,points,color,glow*.58,.17);
 line(g,points,color,width*.80,.98);
 line(g,points,highlight,width*.27,.92);
}
function sync(token){
 if(!token||!globalThis.canvas?.scene)return;
 if(token.actor?.type!=="npc"){dispose(token);return;}
 const presentation=ringPresentation(token,game.user.isGM,game.combat,game.settings.get(ID,SETTING));
 if(!presentation){dispose(token);return;}
 const w=Number(token.w),h=Number(token.h);
 if(!(w>0&&h>0)||!token.mesh)return;
 let row=entries.get(token);
 if(!row||row.graphic.destroyed){
  const graphic=new PIXI.Graphics();
  graphic.name="the-system.npc-facing-ring";
  graphic.eventMode="none";graphic.interactiveChildren=false;
  row={graphic,signature:null};entries.set(token,row);
 }
 const g=row.graphic;
 // Attach to the token canvas container, behind its bars/borders/target UI.
 // The transparent centre leaves the portrait untouched. Foundry manages
 // the parent visibility and movement; no DOM overlay or per-frame timer.
 if(g.parent!==token){token.addChildAt(g,0);}
 const color=presentation.color,signature=w+":"+h+":"+color;
 if(row.signature!==signature){paint(g,w,h,color);row.signature=signature;}
 if(g.x!==w/2||g.y!==h/2)g.position.set(w/2,h/2);
 // The mesh may rotate independently of the token container. Track the
 // document's facing even for locked-rotation portrait art.
 const rotation=facingAngle(token.document.rotation)-Math.PI/2-(Number(token.rotation)||0);
 if(g.rotation!==rotation)g.rotation=rotation;
 const visible=token.visible!==false&&token.isVisible!==false&&token.renderable!==false&&token.mesh.visible!==false&&token.mesh.renderable!==false;
 if(g.visible!==visible)g.visible=visible;
}
function refreshAll(){
 if(!globalThis.canvas?.ready)return;
 const live=new Set(canvas.tokens?.placeables??[]);
 for(const t of entries.keys())if(!live.has(t))dispose(t);
 for(const t of live)sync(t);
}
function refreshVisible(){
 // Sight changes affect visibility, not disposition, size or facing geometry.
 for(const [token,row] of entries){
  if(token.destroyed||row.graphic.destroyed){dispose(token);continue;}
  const visible=token.visible!==false&&token.isVisible!==false&&token.renderable!==false&&token.mesh?.visible!==false&&token.mesh?.renderable!==false;
  if(row.graphic.visible!==visible)row.graphic.visible=visible;
 }
}
Hooks.on("sightRefresh",refreshVisible);
let queued=false;
function queueAll(){if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;refreshAll();});}
Hooks.once("init",()=>game.settings.register(ID,SETTING,{name:"NPC disposition and facing rings",hint:"Show disposition rings for NPC combatants during a started encounter. Blue trainer rings remain active independently. The chevron indicates the front.",scope:"world",config:true,type:Boolean,default:true,onChange:queueAll}));
Hooks.on("drawToken",sync);
Hooks.on("refreshToken",sync);
Hooks.on("destroyToken",dispose);
Hooks.on("deleteToken",doc=>{for(const t of entries.keys())if(t.document?.uuid===doc.uuid)dispose(t);});
Hooks.on("updateToken",doc=>{if(doc.object)sync(doc.object);});
Hooks.on("updateActor",actor=>{for(const t of canvas?.tokens?.placeables??[])if(t.actor?.uuid===actor.uuid||t.document?.actorId===actor.id)sync(t);});
for(const hook of ["canvasReady","createCombat","combatStart","combatEnd","updateCombat","createCombatant","updateCombatant","deleteCombatant","deleteCombat"])Hooks.on(hook,queueAll);
Hooks.on("canvasTearDown",clear);
