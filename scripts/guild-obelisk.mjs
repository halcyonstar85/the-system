import {OBELISK_FLAG,nearbyObelisk} from "./inventory-storage.mjs";
import {sideAttunementOptions,synchronizationStatus,grantObeliskAttunement} from "./progression.mjs";
import {tileContains} from "./map-geometry.mjs";
import {placeNewTile} from "./map-placement.mjs";
import {registerWindow,raiseWindow,windowViewport} from "./window-manager.mjs";
import {interactTravelObelisk} from "./quick-travel.mjs";
import {openGuildBank} from "./guild-bank.mjs";
const ID="the-system",ART="modules/the-system/assets/guild-obelisk.svg";
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const windows=new Map();
let placement=null;
const button=(action,label,icon="",disabled=false,extra="")=>'<button type="button" data-ob-action="'+esc(action)+'" '+(disabled?"disabled":"")+' '+extra+'>'+(icon?'<i class="fas fa-'+esc(icon)+'" aria-hidden="true"></i> ':"")+esc(label)+'</button>';
function createWindow(title,key,{modal=false,close}={}){
 const root=document.createElement("section");
 root.className="ccs-cs ts-obelisk-window"+(modal?" ts-obelisk-placement":"");
 root.setAttribute("role","dialog");root.setAttribute("aria-label",title);
 if(modal)root.setAttribute("aria-modal","true");
 root.style.left=Math.max(0,(innerWidth-460)/2)+"px";root.style.top=Math.max(0,(innerHeight-420)/2)+"px";
 root.innerHTML='<header><span><i class="fas fa-gem" aria-hidden="true"></i> '+esc(title)+'</span><div>'+button("minimize","", "minus",false,'title="Minimize" aria-label="Minimize"')+button("close","","xmark",false,'title="Close" aria-label="Close"')+'</div></header><div class="ccs-cs-main ts-obelisk-body"></div>';
 document.body.append(root);registerWindow(root,key);
 const header=root.querySelector("header");
 header.addEventListener("pointerdown",e=>{
  if(e.button!==0||e.target.closest("button")||root.classList.contains("ccs-locked")||root.classList.contains("ccs-external-window"))return;
  const r=root.getBoundingClientRect(),dx=e.clientX-r.left,dy=e.clientY-r.top;
  header.setPointerCapture(e.pointerId);
  const move=e=>{const view=windowViewport(root);root.style.left=Math.max(0,Math.min(view.innerWidth-80,e.clientX-dx))+"px";root.style.top=Math.max(0,Math.min(view.innerHeight-35,e.clientY-dy))+"px";};
  header.addEventListener("pointermove",move);header.addEventListener("lostpointercapture",()=>header.removeEventListener("pointermove",move),{once:true});
 });
 root.addEventListener("click",e=>{
  const action=e.target.closest("button[data-ob-action]")?.dataset.obAction;
  if(action==="close")close?.();
  else if(action==="minimize")root.classList.toggle("collapsed");
 });
 root.addEventListener("keydown",e=>{if(e.key==="Escape"){e.preventDefault();e.stopPropagation();close?.();}});
 return root;
}
export async function placeGuildObelisk(){
 if(!game.user.isGM||!canvas.ready||!canvas.scene||!canvas.level)throw Error("Open the guild hall scene and floor as GM.");
 if(placement?.root.isConnected){raiseWindow(placement.root);return;}
 const scene=canvas.scene,level=canvas.level;
 const options=await new Promise(resolve=>{
  const done=value=>{const w=placement;if(!w||w.root!==root)return;placement=null;root.remove();resolve(value);};
  const root=createWindow("SYSTEM // PLACE OBELISK","guild-obelisk-placement",{modal:true,close:()=>done(null)});
  placement={root,done};
  const body=root.querySelector(".ts-obelisk-body");
  body.innerHTML='<div class="ts-obelisk-identity"><img src="'+ART+'" alt=""><div><b>Obelisk</b><small>Guild access &amp; travel terminal</small></div></div><label class="ts-obelisk-field">Artwork path<input name="art" value="'+ART+'"></label><label class="ts-obelisk-field">Interaction range (ft)<input name="range" type="number" min="5" max="100" value="15"></label><div class="ts-obelisk-actions">'+button("place","Place Obelisk","location-dot")+button("cancel","Cancel")+'</div>';
  body.addEventListener("click",e=>{
   const op=e.target.closest("button[data-ob-action]")?.dataset.obAction;
   if(op==="cancel")done(null);
   if(op==="place")done({art:body.querySelector('[name="art"]').value.trim()||ART,range:Math.max(5,Math.min(100,Number(body.querySelector('[name="range"]').value)||15))});
  });
 });
 if(!options)return;
 if(canvas.scene?.id!==scene.id||canvas.level?.id!==level.id)throw Error("Scene or floor changed.");
 const size=Number(scene.grid?.size)||100;
 const tile=await placeNewTile(scene,{name:"Obelisk",width:size,height:size,elevation:level.elevation.bottom,levels:[level.id],hidden:false,texture:{src:options.art},flags:{[ID]:{[OBELISK_FLAG]:{range:options.range}}}},"Obelisk");
 if(tile)ui.notifications.info("Obelisk placed. Select a character and click it from within range.");
}
export function hitGuildObelisk(a,point){
 if(!canvas.ready||!a?.isOwner)return null;
 for(const tile of canvas.scene.tiles??[]){
  if(!tile.getFlag(ID,OBELISK_FLAG)||!tileContains(tile,point)||!nearbyObelisk(a,tile))continue;
  if(!game.user.isGM&&canvas.visibility?.tokenVision&&!canvas.visibility.testVisibility(point,{tolerance:2}))continue;
  return {id:"guild-obelisk:"+tile.id,profession:"guildObelisk",tileUuid:tile.uuid};
 }
 return null;
}
// All player screens use The System's own window and controls, not DialogV2.
export function obeliskPanelHTML({name,sync,options=[],page="home",selected="",busy=false,near=true}){
 const identity='<div class="ts-obelisk-identity"><img src="'+ART+'" alt=""><div><b>Obelisk</b><small>S.I.D.E. ACCESS TERMINAL</small></div></div>';
 const subject='<div class="ts-obelisk-subject"><span>'+esc(name)+'</span><span class="ts-obelisk-status">'+(near?"CONNECTED":"OUT OF RANGE")+'</span></div>';
 const locked=busy||!near;
 if(sync){
  return identity+subject+'<section class="ts-obelisk-objective"><h3><i class="fas fa-lock" aria-hidden="true"></i> Attunement Synchronization</h3><b>'+esc(sync.name)+'</b><p>'+esc(sync.requirement)+'</p></section><div class="ts-obelisk-menu">'+button("bank","Guild Bank","landmark",locked)+button("travel","Travel Network","gem",locked)+button("apply","Apply for Additional Attunement","lock",true,'title="Attunement Synchronization active"')+'</div>';
 }
 const chosen=options.find(x=>x.key===selected);
 if(page==="confirm"&&chosen){
  return identity+subject+'<section class="ts-obelisk-objective"><h3>Confirm Attunement</h3><b>'+esc(chosen.name)+'</b><p>'+esc(chosen.requirement)+'</p></section><div class="ts-obelisk-actions">'+button("confirm",busy?"Authorizing…":"Confirm","check",locked)+button("back","Back","arrow-left",busy)+'</div>';
 }
 if(page==="choose"&&options.length){
  return identity+subject+'<h3 class="ts-obelisk-heading">Additional Attunement</h3><div class="ts-obelisk-classes" role="group" aria-label="Class">'+options.map(x=>button("select",x.name,"",busy,'data-class="'+esc(x.key)+'" aria-pressed="'+(x.key===selected)+'" class="'+(x.key===selected?"selected":"")+'"')).join("")+'</div>'+(chosen?'<section class="ts-obelisk-objective"><h3>'+esc(chosen.name)+'</h3><p>'+esc(chosen.requirement)+'</p></section>':'')+'<div class="ts-obelisk-actions">'+button("review","Continue","arrow-right",locked||!chosen)+button("home","Back","arrow-left",busy)+'</div>';
 }
 return identity+subject+'<div class="ts-obelisk-menu">'+button("bank","Guild Bank","landmark",locked)+button("travel","Travel Network","gem",locked)+button("apply","Apply for Additional Attunement","sparkles",locked||!options.length)+'</div>'+(!options.length?'<p class="ts-obelisk-muted">No additional attunements available.</p>':"");
}
function paint(w){
 if(!w.root.isConnected)return;
 const sync=synchronizationStatus(w.actor),options=sideAttunementOptions(w.actor);
 if(sync||!options.length){w.page="home";w.selected="";}
 else if(w.selected&&!options.some(x=>x.key===w.selected)){w.selected="";if(w.page==="confirm")w.page="choose";}
 w.root.querySelector(".ts-obelisk-body").innerHTML=obeliskPanelHTML({name:w.actor.name,sync,options,page:w.page,selected:w.selected,busy:w.busy,near:!!nearbyObelisk(w.actor,w.tile)});
}
function closeWindow(w){
 if(w.busy)return;w.root.remove();if(windows.get(w.actor.uuid)===w)windows.delete(w.actor.uuid);
}
async function handle(w,event){
 const target=event.target.closest("button[data-ob-action]"),action=target?.dataset.obAction;
 if(!action||target.disabled||w.busy)return;
 if(action==="home"){w.page="home";w.selected="";paint(w);return;}
 if(action==="back"){w.page="choose";paint(w);return;}
 if(action==="select"){if(sideAttunementOptions(w.actor).some(x=>x.key===target.dataset.class)){w.selected=target.dataset.class;paint(w);}return;}
 if(!nearbyObelisk(w.actor,w.tile)){ui.notifications.warn("The Obelisk is out of range.");paint(w);return;}
 if(action==="apply"&&!synchronizationStatus(w.actor)&&sideAttunementOptions(w.actor).length){w.page="choose";w.selected="";paint(w);return;}
 if(action==="review"&&sideAttunementOptions(w.actor).some(x=>x.key===w.selected)){w.page="confirm";paint(w);return;}
 if(action!=="bank"&&action!=="travel"&&action!=="confirm")return;
 w.busy=true;paint(w);let openedTravel=false;
 try{
  if(action==="bank"){await openGuildBank(w.actor,w.tile);}
  else if(action==="travel"){openedTravel=await interactTravelObelisk(w.actor,{tileUuid:w.tile.uuid});}
  else{
   const choice=sideAttunementOptions(w.actor).find(x=>x.key===w.selected);
   if(!choice)throw Error("That attunement is no longer available.");
   await grantObeliskAttunement(w.actor,choice.key,w.tile);
   ui.notifications.info("S.I.D.E. authorized "+choice.name+" attunement.");
   w.page="home";w.selected="";
  }
 }catch(e){console.error(ID,"Obelisk",e);ui.notifications.error(e.message??String(e));}
 finally{w.busy=false;if(action==="bank"||openedTravel)closeWindow(w);else paint(w);}
}
export async function interactGuildObelisk(a,node){
 const tile=await fromUuid(node.tileUuid);if(!tile||!nearbyObelisk(a,tile))throw Error("Approach the Obelisk outside combat.");
 const existing=windows.get(a.uuid);
 if(existing?.root.isConnected){existing.tile=tile;existing.root.classList.remove("collapsed");raiseWindow(existing.root);if(!existing.busy)paint(existing);return;}
 const w={actor:a,tile,page:"home",selected:"",busy:false,root:null};
 w.root=createWindow("SYSTEM // OBELISK","guild-obelisk",{close:()=>closeWindow(w)});windows.set(a.uuid,w);
 w.root.querySelector(".ts-obelisk-body").addEventListener("click",e=>handle(w,e));
 paint(w);
}
function refresh(actor){
 const w=windows.get(actor?.uuid);if(w?.root.isConnected&&!w.busy)paint(w);
}
Hooks.on("updateActor",refresh);
for(const event of ["createActiveEffect","updateActiveEffect","deleteActiveEffect"])Hooks.on(event,e=>refresh(e.parent));
Hooks.on("updateToken",t=>refresh(t.actor));
for(const event of ["updateTile","deleteTile","updateCombat","deleteCombat"])Hooks.on(event,()=>{for(const w of windows.values())if(w.root.isConnected&&!w.busy)paint(w);});
Hooks.on("canvasTearDown",()=>{placement?.done(null);for(const w of windows.values()){w.root.remove();}windows.clear();});
