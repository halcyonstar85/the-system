// NPC disposition/facing marker. A separate, non-interactive canvas graphic;
// never modify the native combat turn marker or the token's texture/ring.
const ID="the-system",SETTING="npcFacingRings";
const entries=new Map();
export const DISPOSITION_COLORS=Object.freeze({"-1":0xf05252,"0":0xf2d34f,"1":0x52d983});
export const npcRingColor=(disposition,gm=false)=>Number(disposition)===-2?(gm?DISPOSITION_COLORS[0]:null):DISPOSITION_COLORS[Number(disposition)]??null;
export const facingAngle=degrees=>Math.PI/2+(Number(degrees)||0)*Math.PI/180;
export function facingQuarters(gap=.075){
 // Foundry's zero rotation faces south. Left/right are the creature's own.
 return ["front","left","rear","right"].map((side,i)=>{const middle=Math.PI/2+i*Math.PI/2;return {side,middle,start:middle-Math.PI/4+gap,end:middle+Math.PI/4-gap};});
}
export function facingRingDimensions(w,h){
 const size=Math.max(Number(w)||0,Number(h)||0);
 return {radius:size*.62,width:Math.max(1.6,size*.025),glow:Math.max(3.2,size*.074)};
}
export function ringEligible(token,gm=false){
 return token?.actor?.type==="npc"&&!token.isPreview&&!token.destroyed&&(!token.document?.hidden||gm)&&!token.combatant?.isDefeated&&!token.combatant?.defeated&&Number(token.actor.system?.attributes?.hp?.value??1)>0&&npcRingColor(token.document?.disposition,gm)!==null;
}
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
 const {radius:r,width,glow}=facingRingDimensions(w,h);
 const segments=facingQuarters();
 // Three inexpensive strokes simulate a soft holographic halo, no blur filter.
 for(const q of segments)arc(g,r,q.start,q.end,color,glow,.13);
 for(const q of segments)arc(g,r,q.start,q.end,color,glow*.62,.24);
 for(const q of segments)arc(g,r,q.start,q.end,color,width,q.side==="front"?1:.82);
 // The front quarter has a short, unmistakable forward chevron.
 const d=width*1.7,y=r+width*.25;
 line(g,[[-d,y],[0,y+d],[d,y]],color,glow*.5,.22);
 line(g,[[-d,y],[0,y+d],[d,y]],color,width,.98);
}
function sync(token){
 if(!token||!globalThis.canvas?.scene)return;
 if(!game.settings.get(ID,SETTING)||!ringEligible(token,game.user.isGM)){dispose(token);return;}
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
 const color=npcRingColor(token.document.disposition,game.user.isGM),signature=w+":"+h+":"+color;
 if(row.signature!==signature){paint(g,w,h,color);row.signature=signature;}
 g.position.set(w/2,h/2);
 // The mesh may rotate independently of the token container. Track the
 // document's facing even for locked-rotation portrait art.
 g.rotation=facingAngle(token.document.rotation)-Math.PI/2-(Number(token.rotation)||0);
 g.visible=token.visible!==false&&token.isVisible!==false&&token.mesh.visible!==false;
}
function refreshAll(){
 if(!globalThis.canvas?.ready)return;
 const live=new Set(canvas.tokens?.placeables??[]);
 for(const t of entries.keys())if(!live.has(t))dispose(t);
 for(const t of live)sync(t);
}
let queued=false;
function queueAll(){if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;refreshAll();});}
Hooks.once("init",()=>game.settings.register(ID,SETTING,{name:"NPC disposition and facing rings",hint:"Show small, four-quarter disposition rings around NPCs. The chevron indicates the front.",scope:"world",config:true,type:Boolean,default:true,onChange:queueAll}));
Hooks.on("drawToken",sync);
Hooks.on("refreshToken",sync);
Hooks.on("destroyToken",dispose);
Hooks.on("deleteToken",doc=>{for(const t of entries.keys())if(t.document?.uuid===doc.uuid)dispose(t);});
Hooks.on("updateToken",doc=>{if(doc.object)sync(doc.object);});
Hooks.on("updateActor",actor=>{for(const t of canvas?.tokens?.placeables??[])if(t.actor?.uuid===actor.uuid)sync(t);});
for(const hook of ["canvasReady","sightRefresh","updateCombat","createCombatant","updateCombatant","deleteCombatant","deleteCombat"])Hooks.on(hook,queueAll);
Hooks.on("canvasTearDown",clear);
