import {resourceDetectionRange} from "./harvesting-talents.mjs";
import {canvasView,clientToMap,tileContains} from "./map-geometry.mjs";
const ID="the-system",REVEALS="resourceDiscoveryReveals";
export const discoveryLimited=node=>node?.profession==="harvesting"||node?.profession==="mining";
export const globallyRevealed=(node,scene)=>Array.isArray(scene?.getFlag(ID,REVEALS))&&scene.getFlag(ID,REVEALS).includes(node.id);
// 15–30 feet is independent of the node's interaction radius.
// Scene distance units represent feet in the D&D 5e campaign.
export function nodeDiscovered(node,observers,scene,{gm=false}={}){
 if(!discoveryLimited(node))return true;
 if(node.hidden)return gm;
 if(gm||globallyRevealed(node,scene))return true;
 if(!Number.isFinite(node.x)||!Number.isFinite(node.y))return false;
 const size=Number(scene?.grid?.size)||100,distance=Number(scene?.grid?.distance)||5;
 return (observers??[]).some(o=>Number.isFinite(o.x)&&Number.isFinite(o.y)&&Math.hypot(o.x-node.x,o.y-node.y)*distance/size<=resourceDetectionRange(o.talents)+(o.bonus??0)+1e-8);
}
export function discoveryObservers(centers,talents,bonus=0){return (centers??[]).map(c=>({x:c.x,y:c.y,talents,bonus}));}
export function gmDiscoveryInspection(canvas,user){return !!user?.isGM&&!(canvas?.tokens?.controlled??[]).length;}
export function discoveryViewers(canvas,user,stateFor){
 const valid=t=>t.actor?.isOwner&&!t.document.hidden&&Number.isFinite(t.center?.x)&&Number.isFinite(t.center?.y);
 const selected=canvas?.tokens?.controlled??[];
 // With any selection the GM previews only those tokens. Never fall back
 // to all GM-owned characters; the GM technically owns every actor.
 const tokens=(canvas?.tokens?.placeables??[]).filter(t=>valid(t)&&t.actor.type==="character");
 const assigned=tokens.filter(t=>t.actor.uuid===user.character?.uuid);
 const chosen=selected.length?selected.filter(t=>valid(t)&&(user.isGM||t.actor.type==="character")):user.isGM?[]:assigned.length?assigned:tokens;
 const states=new Map();
 return chosen.map(t=>{if(!states.has(t.actor.uuid))states.set(t.actor.uuid,t.actor.type==="character"?stateFor(t.actor)?.learned?.harvesting?.talents??{}:{});return {x:t.center.x,y:t.center.y,talents:states.get(t.actor.uuid),bonus:t.actor.type==="character"&&stateFor(t.actor)?.backgroundTraining?.id==="royal-scout"?5:0};});
}
export function hitDiscoveryNode(point,nodes,scene){
 const hits=[];const size=Number(scene.grid?.size)||100;
 for(const n of nodes){if(!discoveryLimited(n)||n.hidden||!Number.isFinite(n.x)||!Number.isFinite(n.y))continue;
 const tile=n.tileId?scene.tiles.get(n.tileId):null;
 if(n.tileId&&(!tile||tile.hidden))continue;
 if(tile?!tileContains(tile,point):Math.abs(n.x-point.x)>size/2||Math.abs(n.y-point.y)>size/2)continue;
 hits.push(n);}
 return hits.sort((a,b)=>Math.hypot(a.x-point.x,a.y-point.y)-Math.hypot(b.x-point.x,b.y-point.y))[0]??null;
}
export async function setResourceReveal(scene,id,revealed){
 if(!game.user.isGM)throw Error("GM only.");
 const ids=new Set(scene.getFlag(ID,REVEALS)??[]);
 if(revealed)ids.add(id);else ids.delete(id);
 await scene.setFlag(ID,REVEALS,[...ids]);
}
export function installDiscoveryGMClicks(api){
 let pressed=null,busy=false;
 function candidate(e){
  if(!game.user.isGM||!canvas?.ready||!canvas.scene||!canvas.tokens?.active||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return null;
  const view=canvasView(canvas);if(!view||e.target!==view)return null;
  // Left click with no controlled token; right click while controlling one.
  if(e.button!==2&&(e.button!==0||(canvas.tokens.controlled??[]).length))return null;
  const point=clientToMap(canvas,{x:e.clientX,y:e.clientY},view);if(!point)return null;
  // Never intercept clicks on top of a visible token.
  const size=Number(canvas.scene.grid?.size)||100;
  if((canvas.tokens.placeables??[]).some(t=>t.visible!==false&&!t.document.hidden&&point.x>=t.document.x&&point.x<=t.document.x+Number(t.w??t.document.width*size)&&point.y>=t.document.y&&point.y<=t.document.y+Number(t.h??t.document.height*size)))return null;
  const n=hitDiscoveryNode(point,api.nodes(),canvas.scene);
  if(!n||Number(api.used(n)??0)>=Number(n.uses??1))return null;
  const inspect=gmDiscoveryInspection(canvas,game.user);
  if(!nodeDiscovered(n,inspect?[]:discoveryViewers(canvas,game.user,api.state),canvas.scene,{gm:inspect}))return null;
  return {node:n,scene:canvas.scene};
 }
 async function revealMenu({node,scene}){
  const revealed=globallyRevealed(node,scene);
  const choice=await foundry.applications.api.DialogV2.wait({window:{title:"Resource Discovery"},content:"<p>"+(revealed?"This node is revealed to all players. Restore normal discovery range?":"Reveal this node to every player, regardless of discovery range?")+"</p><p>Normal fog of war and gathering range still apply.</p>",buttons:[{action:"apply",label:revealed?"Restore Discovery Range":"Reveal to Everyone",callback:()=>true},{action:"cancel",label:"Cancel",callback:()=>false}],close:()=>false});
  if(choice){await setResourceReveal(scene,node.id,!revealed);ui.notifications.info(revealed?"Normal resource discovery restored.":"Resource revealed to all players.");}
 }
 document.addEventListener("pointerdown",e=>{if(busy)return;let c;try{c=candidate(e);}catch{return;}if(!c)return;pressed={...c,pointer:e.pointerId,button:e.button,x:e.clientX,y:e.clientY};e.preventDefault();e.stopImmediatePropagation();},true);
 document.addEventListener("pointerup",e=>{if(!pressed||pressed.pointer!==e.pointerId||pressed.button!==e.button)return;const start=pressed;pressed=null;e.preventDefault();e.stopImmediatePropagation();if(Math.hypot(e.clientX-start.x,e.clientY-start.y)>6)return;let c;try{c=candidate(e);}catch{return;}if(!c||c.node.id!==start.node.id||c.scene.id!==start.scene.id)return;busy=true;revealMenu(c).catch(err=>ui.notifications.error(err.message)).finally(()=>busy=false);},true);
 document.addEventListener("contextmenu",e=>{try{if(game.user.isGM&&(pressed?.button===2||candidate(e))){e.preventDefault();e.stopImmediatePropagation();}}catch{}},true);
 document.addEventListener("pointercancel",()=>pressed=null,true);
 window.addEventListener("blur",()=>pressed=null);
}
