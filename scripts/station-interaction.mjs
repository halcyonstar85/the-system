import {tileContains,tileCenter} from "./map-geometry.mjs";
import {stationProfessions} from "./crafting-stations.mjs";
import {anchorScenePanel} from "./party-search-position.mjs";
const ID="the-system",FLAG="craftingStation";
const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let picker=null;
export function stationFootprintHit(point,doc,{width,height,rotation=0}={}){
 if(doc.documentName==="Tile"||doc.shape)return tileContains(doc,point);
 const x=Number(doc.x),y=Number(doc.y),w=Number(width??doc.width),h=Number(height??doc.height),angle=Number(rotation)*Math.PI/180;
 if(![point.x,point.y,x,y,w,h,angle].every(Number.isFinite)||w<=0||h<=0)return false;
 const dx=point.x-x-w/2,dy=point.y-y-h/2;
 return Math.abs(dx*Math.cos(angle)+dy*Math.sin(angle))<=w/2+1e-6&&Math.abs(-dx*Math.sin(angle)+dy*Math.cos(angle))<=h/2+1e-6;
}
export function stationOptions(type,professions,learned,hasRecipes){
 return stationProfessions(type).filter(k=>professions[k]&&hasRecipes(k)).map(k=>({key:k,name:professions[k].name,icon:professions[k].icon,learned:!!learned[k]}));
}
function visibleObject(o){
 const d=o.document;
 if(!d||d.hidden&&!game.user.isGM||o.visible===false)return false;
 if(game.user.isGM||!canvas.visibility?.tokenVision||typeof canvas.visibility.testVisibility!=="function")return true;
 const b=o.bounds,grid=Number(canvas.scene?.grid?.size)||100,isToken=d.documentName==="Token",w=Number(o.w??(isToken?d.width*grid:d.width)),h=Number(o.h??(isToken?d.height*grid:d.height));
 const point=(!isToken?tileCenter(d):o.center)??{x:Number(b?.x??d.x)+Number(b?.width??w)/2,y:Number(b?.y??d.y)+Number(b?.height??h)/2};
 return canvas.visibility.testVisibility(point,{tolerance:2});
}
const validStation=d=>!!d?.getFlag(ID,FLAG)&&stationProfessions(d.getFlag(ID,FLAG).type).length>0;
export function hitCraftingStation(a,point,context){
 const scene=canvas.scene;if(!scene)return null;
 const grid=Number(scene.grid?.size)||100;
 const tokens=(canvas.tokens?.placeables??[]).filter(o=>visibleObject(o)&&stationFootprintHit(point,o.document,{width:o.w??o.document.width*grid,height:o.h??o.document.height*grid}));
 // Preserve normal token selection. A configured NPC station itself is clickable.
 if(tokens.some(t=>t.actor?.type==="character"||!validStation(t.document)))return null;
 const tiles=(canvas.tiles?.placeables??[]).filter(o=>validStation(o.document)&&visibleObject(o)&&stationFootprintHit(point,o.document,{rotation:o.document.rotation??0}));
 const hits=[...tokens.filter(t=>validStation(t.document)),...tiles.reverse()];
 if(!hits.length)return null;
 const stations=context(a).stations??[];
 for(const o of hits){const d=o.document,station=stations.find(s=>s.id===d.uuid&&s.scene===scene.id);if(station)return {id:"station-"+d.uuid,uuid:d.uuid,profession:"craftingStation"};}
 return null;
}
export function closeStationPicker(){if(picker?.open)picker.close();}
export function chooseStationProfession(doc,station,options,select){
 closeStationPicker();
 const el=document.createElement("dialog");picker=el;el.className="ts-loot-dialog ts-party-search ts-station-picker";
 el.innerHTML='<header><b>'+esc(station.name)+'</b><button type="button" data-station-close aria-label="Close">×</button></header><main><p>Choose a profession</p><div class="ts-station-options">'+options.map(o=>'<button type="button" data-station-profession="'+esc(o.key)+'"><i class="fas fa-'+esc(o.icon)+'"></i><span><b>'+esc(o.name)+(o.key==="mining"?" · Smelting":"")+'</b>'+(!o.learned?'<small>Not learned</small>':"")+'</span></button>').join("")+'</div></main>';
 document.body.append(el);el.show();const stop=anchorScenePanel(el,doc);
 const tear=Hooks.on("canvasTearDown",()=>el.close());
 const del=Hooks.on("delete"+doc.documentName,d=>{if(d.uuid===doc.uuid)el.close();});
 const outside=ev=>{if(ev.button===0&&!el.contains(ev.target))el.close();};
 document.addEventListener("pointerdown",outside,true);
 el.addEventListener("close",()=>{stop();Hooks.off("canvasTearDown",tear);Hooks.off("delete"+doc.documentName,del);document.removeEventListener("pointerdown",outside,true);if(picker===el)picker=null;el.remove();},{once:true});
 el.addEventListener("click",ev=>{
  if(ev.target.closest("[data-station-close]")){el.close();return;}
  const b=ev.target.closest("[data-station-profession]");if(!b)return;
  const key=b.dataset.stationProfession;if(!options.some(o=>o.key===key))return;el.close();
  Promise.resolve().then(()=>select(key)).catch(e=>ui.notifications.warn(e.message));
 });
 return el;
}
