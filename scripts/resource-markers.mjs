import {nodeDiscovered,discoveryLimited,gmDiscoveryInspection} from "./resource-discovery.mjs";
import {mapToClient,canvasView} from "./map-geometry.mjs";
import {visibleNpcToken} from "./npc-token-state.mjs";
import {miningRank} from "./mining-talents.mjs";
import {NODE_ART} from "./resource-node-art.mjs";
import {harvestRank} from "./harvesting-talents.mjs";
const ID="the-system",FADE=800;
export const exhausted=(node,used)=>Number(used??0)>=Number(node.uses??1);
export function nodeRankVisible(node,state,isGM=false,hasSelection=state!=null){
 // GM inspection is only for an unselected canvas. A controlled character
 // always uses its own knowledge, even when controlled by the GM.
 const inspect=isGM&&!hasSelection&&state==null;
 return node.profession==="harvesting"?(inspect||harvestRank(state?.learned?.harvesting?.talents,"2-0")>0):node.profession==="mining"&&(inspect||miningRank(state?.learned?.mining?.talents,"0-0")>0);
}
function selectedActor(){
 const actors=[...new Map((canvas.tokens?.controlled??[]).filter(t=>t.actor?.isOwner&&t.actor.type==="character"&&!t.document.hidden).map(t=>[t.actor.uuid,t.actor])).values()];
 if(actors.length===1)return actors[0];
 if(actors.length>1||game.user.isGM)return null;
 const a=game.user.character;
 return a?.isOwner&&(canvas.tokens?.placeables??[]).some(t=>t.actor?.uuid===a.uuid&&!t.document.hidden)?a:null;
}
function visible(point){return gmDiscoveryInspection(canvas,game.user)||!canvas.visibility?.tokenVision||typeof canvas.visibility.testVisibility!=="function"||canvas.visibility.testVisibility(point,{tolerance:2});}
function screenPoint(point){return mapToClient(canvas,point,canvasView(canvas));}
export function installResourceMarkers(api){
 const fades=new Map(),overlays=new Map(),concealed=new Map();
 let frame=0,queued=0,activeScene=null,fullRefresh=false;
 function restore(entry){if(entry.mesh&&!entry.mesh.destroyed)entry.mesh.alpha=entry.base;}
 function restoreDiscovery(entry){if(entry.mesh&&!entry.mesh.destroyed)entry.mesh.renderable=entry.renderable;}
 function clear(){for(const entry of concealed.values())restoreDiscovery(entry);concealed.clear();for(const entry of fades.values())restore(entry);fades.clear();for(const e of overlays.values())e.el.remove();overlays.clear();if(frame)cancelAnimationFrame(frame);if(queued)cancelAnimationFrame(queued);frame=queued=0;activeScene=null;fullRefresh=false;}
 function overlay(key,point,kind,rank,scale,token=null){
  let entry=overlays.get(key);
  if(!entry){const el=document.createElement(kind==="corpse"?"img":"div");el.className=kind==="corpse"?"ts-world-corpse-marker":kind==="leviathan"?"ts-world-leviathan-aura":"ts-world-resource-rank";el.setAttribute("aria-hidden","true");if(kind==="corpse"){el.src=NODE_ART.corpse;el.alt="";}document.body.append(el);entry={el};overlays.set(key,entry);}
  Object.assign(entry,{point,kind,scale,token});
  if(kind==="rank"&&entry.el.textContent!=="Rank "+rank)entry.el.textContent="Rank "+rank;
  return entry;
 }
 function place(entry,rect){
  const p=screenPoint(entry.point),el=entry.el;
  if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.y)||!(entry.token?visibleNpcToken(entry.token):visible(entry.point))){el.style.visibility="hidden";return;}
  const r=rect;
  if(r&&(p.x<r.left||p.x>r.right||p.y<r.top||p.y>r.bottom)){el.style.visibility="hidden";return;}
  el.style.visibility="visible";el.style.left=p.x+"px";el.style.top=p.y+"px";
  if(entry.kind==="corpse"||entry.kind==="leviathan"){
   // Match a standard one-grid-square gathering tile, at every canvas zoom.
   const edge=screenPoint({x:entry.point.x+entry.scale,y:entry.point.y});
   if(!edge||!Number.isFinite(edge.x)){el.style.visibility="hidden";return;}
   const size=Math.abs(edge.x-p.x);
   if(size<=0){el.style.visibility="hidden";return;}
   el.style.width=el.style.height=size+"px";
  }
 }
 function projectOverlays(){
  if(!overlays.size)return;
  const view=document.getElementById("board")??canvas.app?.canvas??canvas.app?.view,rect=view?.getBoundingClientRect();
  for(const entry of overlays.values())place(entry,rect);
 }
 function animate(){
  frame=0;const now=performance.now();let running=false;
  for(const [id,e] of fades){
   if(e.mesh?.destroyed){fades.delete(id);continue;}
   const q=Math.min(1,(now-e.start)/FADE);e.mesh.alpha=e.base*(e.from+(e.to-e.from)*q);
   if(q<1)running=true;else if(e.to===1)fades.delete(id);
  }
  if(running)frame=requestAnimationFrame(animate);
 }
 function refresh(){
  queued=0;if(!canvas?.ready||!canvas.scene)return;
  if(activeScene!==canvas.scene.id){clear();activeScene=canvas.scene.id;}
  const actor=selectedActor(),hasSelection=!!actor||(canvas.tokens?.controlled??[]).length>0,keep=new Set(),nodeTiles=new Set(),discoveryTiles=new Set(),inspect=gmDiscoveryInspection(canvas,game.user);
  // Discovery is based on the persisted reveal flag, not passive proximity.
  // Profession state is only needed for rank labels, and at most once.
  let state,readState=false;
  const rankVisible=node=>{if(!readState){state=actor?api.state(actor):null;readState=true;}return nodeRankVisible(node,state,game.user.isGM,hasSelection);};
  for(const node of api.nodes()){
   const discovered=nodeDiscovered(node,[],canvas.scene,{gm:inspect}),spent=exhausted(node,api.used(node));
   if(node.tileId){
    const tile=canvas.tiles?.get(node.tileId),mesh=tile?.mesh;
    if(mesh&&!mesh.destroyed){
     nodeTiles.add(node.tileId);
     if(discoveryLimited(node)){
      discoveryTiles.add(node.tileId);let saved=concealed.get(node.tileId);
      if(saved&&saved.mesh!==mesh){restoreDiscovery(saved);concealed.delete(node.tileId);saved=null;}
      if(!discovered){if(!saved){saved={mesh,renderable:mesh.renderable};concealed.set(node.tileId,saved);}mesh.renderable=false;}
      else if(saved){restoreDiscovery(saved);concealed.delete(node.tileId);}
     }
     let entry=fades.get(node.tileId);
     if(entry&&entry.mesh!==mesh){restore(entry);fades.delete(node.tileId);entry=null;}
     const hidden=spent;
     if(hidden){
      if(!entry){entry={mesh,base:Number(mesh.alpha),from:1,to:0,start:performance.now()};fades.set(node.tileId,entry);}
      else if(entry.to!==0){entry.from=entry.base?mesh.alpha/entry.base:0;entry.to=0;entry.start=performance.now();}
      else if(performance.now()-entry.start>=FADE)mesh.alpha=0;
     }else if(entry){restore(entry);fades.delete(node.tileId);}
    }
   }
   if(discovered&&node.leviathan&&!spent&&visible({x:node.x,y:node.y})){const key="leviathan:"+node.id;keep.add(key);const tile=canvas.scene.tiles.get(node.tileId);overlay(key,{x:node.x,y:node.y},"leviathan",0,Number(tile?.width??canvas.scene.grid?.size*2??200));}
   if(discovered&&!spent&&!node.locationRules&&(actor||game.user.isGM)&&rankVisible(node)&&Number.isFinite(node.x)&&Number.isFinite(node.y)&&visible({x:node.x,y:node.y})){
    const key="rank:"+node.id;keep.add(key);
    const tile=node.tileId?canvas.scene.tiles.get(node.tileId):null;
    overlay(key,{x:node.x,y:node.y-Number(tile?.height??canvas.scene.grid?.size??100)*.39},"rank",node.rank??1,0);
   }
  }
  for(const [key,entry] of concealed)if(!discoveryTiles.has(key)){restoreDiscovery(entry);concealed.delete(key);}
  for(const [key,entry] of fades)if(!nodeTiles.has(key)){restore(entry);fades.delete(key);}
  for(const token of canvas.tokens?.placeables??[]){
   const doc=token.document,center=token.center;
   if(!visibleNpcToken(token)||!center||!api.corpseAvailable(doc,actor))continue;
   const key="corpse:"+token.id;keep.add(key);
   const size=Number(canvas.scene.grid?.size)||100;
   overlay(key,{x:center.x,y:center.y},"corpse",0,size,token);
  }
  for(const [key,entry] of overlays){if(!keep.has(key)){entry.el.remove();overlays.delete(key);}}
  projectOverlays();
  if(!frame&&[...fades.values()].some(e=>performance.now()-e.start<FADE))frame=requestAnimationFrame(animate);
 }
 function queue(projectOnly=false){
  if(!projectOnly)fullRefresh=true;
  if(!queued)queued=requestAnimationFrame(()=>{queued=0;const full=fullRefresh;fullRefresh=false;try{if(full||activeScene!==canvas?.scene?.id)refresh();else if(canvas?.ready)projectOverlays();}catch(e){console.debug(ID,"Resource marker refresh",e);}});
 }
 Hooks.on("canvasPan",()=>queue(true));
 for(const hook of ["canvasReady","controlToken","updateActor","updateToken","refreshToken","createToken","deleteToken","updateTile","refreshTile","createTile","deleteTile","updateScene","updateWorldTime","updateUser","sightRefresh","visibilityRefresh","createActiveEffect","updateActiveEffect","deleteActiveEffect","updateCombatant","createCombatant","deleteCombatant","deleteCombat"])Hooks.on(hook,()=>queue());
 Hooks.on("canvasTearDown",clear);
 queue();
}
