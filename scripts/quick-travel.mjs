import {packingEffect,OBELISK_FLAG} from "./inventory-storage.mjs";
import {tileContains,tileBounds} from "./map-geometry.mjs";
import {chooseMapPlacement,placeNewTile} from "./map-placement.mjs";
import {registerWindow,raiseWindow} from "./window-manager.mjs";
const ID="the-system",KEY="quickTravelNetwork",FLAG="travelObelisk",ART="modules/the-system/assets/travel-obelisk.svg";
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const gm=()=>{if(!game.user.isGM)throw Error("GM only.");};
const cfg=()=>game.settings.get(ID,KEY)??{image:"",points:[]};
const points=()=>Array.isArray(cfg().points)?cfg().points:[];
const error=e=>{console.error(ID,"Quick travel",e);ui.notifications.error(e.message??String(e));};
const levelId=t=>typeof t.level==="string"?t.level:t.level?.id;
const assigned=(t,l)=>!t.levels?.size&&!t.levels?.length||Array.from(t.levels).includes(l);
const activeGM=()=>game.users.activeGM??[...game.users].find(u=>u.active&&u.isGM);
const CHANNEL="module."+ID;
const pending=new Map(),locks=new Set();
let manager=null,travel=null;
const save=async data=>{gm();await game.settings.set(ID,KEY,data);};
function destination(p){
 if(!p?.scene||!p.region||!p.level)return null;
 const scene=game.scenes.get(p?.scene),region=scene?.regions.get(p?.region),level=scene?.levels.get(p?.level);
 return scene&&region&&level&&Array.from(region.levels??[]).includes(level.id)?{scene,region,level}:null;
}
export function travelNodeConfig(tile){return tile?.getFlag(ID,OBELISK_FLAG)??tile?.getFlag(ID,FLAG)??null;}
function range(t,tile){
 const b=tileBounds(tile),g=Number(tile.parent.grid.size)||100,d=Number(tile.parent.grid.distance)||5;
 if(!b)return false;
 const x=t.x,y=t.y,w=t.width*g,h=t.height*g;
 const dx=Math.max(0,x-b.x-b.width,b.x-x-w),dy=Math.max(0,y-b.y-b.height,b.y-y-h);
 return Math.hypot(dx,dy)*d/g<=Number(travelNodeConfig(tile)?.range??15);
}
function eligible(t,tile,user){
 return !!(t&&tile&&travelNodeConfig(tile)&&!tile.hidden&&!t.hidden&&t.actor?.type==="character"&&!packingEffect(t.actor)&&t.parent?.id===tile.parent?.id&&assigned(tile,levelId(t))&&t.testUserPermission(user,"OWNER")&&range(t,tile));
}
function sourceToken(a,tile){
 if(!a||!tile?.parent?.tokens)return null;
 const selected=(canvas.tokens?.controlled??[]).map(t=>t.document).filter(t=>t.actor?.uuid===a.uuid&&eligible(t,tile,game.user));
 if(selected.length===1)return selected[0];if(selected.length>1)return null;
 const found=[...tile.parent.tokens].filter(t=>t.actor?.uuid===a.uuid&&eligible(t,tile,game.user));
 return found.length===1?found[0]:null;
}
export function hitTravelObelisk(a,point){
 if(!canvas.ready||!a?.isOwner)return null;
 for(const tile of canvas.scene.tiles){
  if(!tile.getFlag(ID,FLAG)||tile.getFlag(ID,OBELISK_FLAG)||!assigned(tile,canvas.level?.id)||!tileContains(tile,point)||!sourceToken(a,tile))continue;
  if(!game.user.isGM&&canvas.visibility?.tokenVision&&!canvas.visibility.testVisibility(point,{tolerance:2}))continue;
  return {id:"travel:"+tile.id,profession:"quickTravel",tileUuid:tile.uuid};
 }return null;
}
function shell(title,onClose){
 const root=document.createElement("section");root.className="ccs-cs ts-travel-window";
 root.style.left=Math.max(0,(innerWidth-1000)/2)+"px";root.style.top=Math.max(0,(innerHeight-680)/2)+"px";
 root.innerHTML='<header><span><i class="fas fa-gem"></i> '+esc(title)+'</span><div><button type="button" data-close title="Close"><i class="fas fa-xmark"></i></button></div></header><div class="ccs-cs-main ts-travel-body"></div>';
 document.body.append(root);registerWindow(root,"quick-travel-"+(title.includes("MANAGER")?"manager":"player"));
 root.querySelector("[data-close]").onclick=()=>{root.remove();onClose();};
 const h=root.querySelector("header");h.addEventListener("pointerdown",e=>{if(e.button!==0||e.target.closest("button"))return;const r=root.getBoundingClientRect(),dx=e.clientX-r.left,dy=e.clientY-r.top;h.setPointerCapture(e.pointerId);const move=e=>{root.style.left=Math.max(0,Math.min(innerWidth-80,e.clientX-dx))+"px";root.style.top=Math.max(0,Math.min(innerHeight-35,e.clientY-dy))+"px";};h.addEventListener("pointermove",move);h.addEventListener("lostpointercapture",()=>h.removeEventListener("pointermove",move),{once:true});});
 return root;
}
function mapHTML(data,selected,editing){
 if(!data.image)return '<div class="ts-travel-empty">No city map configured. Use Set Map Image first.</div>';
 return '<div class="ts-travel-map-scroll"><div class="ts-travel-map"><img draggable="false" src="'+esc(data.image)+'" alt="Lavstead city map">'+(data.points??[]).filter(p=>editing||p.enabled!==false).map(p=>'<button type="button" class="ts-travel-pin '+(p.id===selected?"selected":"")+'" style="left:'+Math.max(0,Math.min(100,Number(p.x)||0))+'%;top:'+Math.max(0,Math.min(100,Number(p.y)||0))+'%" data-pin="'+esc(p.id)+'" title="'+esc(p.name)+'" aria-label="'+esc(p.name)+'"><i class="fas fa-gem"></i><span>'+esc(p.name)+'</span></button>').join("")+'</div></div>';
}
function coordinates(event,root){
 const img=root.querySelector(".ts-travel-map img");if(!img)return null;
 const r=img.getBoundingClientRect();if(!r.width||!r.height||event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)return null;
 return {x:Math.round((event.clientX-r.left)/r.width*10000)/100,y:Math.round((event.clientY-r.top)/r.height*10000)/100};
}
const options=(rows,value)=>rows.map(([id,name])=>'<option value="'+esc(id)+'" '+(id===value?"selected":"")+'>'+esc(name)+'</option>').join("");
async function editPoint(p){
 gm();const scenes=[...game.scenes].sort((a,b)=>a.name.localeCompare(b.name));
 const content=document.createElement("div");
 const fields=document.createElement("div");fields.className="ts-travel-editor";content.append(fields);
 fields.innerHTML='<label>Location name<input name="name" required value="'+esc(p.name??"")+'"></label><label>Area information<textarea name="description" rows="5">'+esc(p.description??"")+'</textarea></label><label>Area artwork (optional path)<input name="art" value="'+esc(p.art??"")+'"></label><label>Destination scene<select name="scene">'+options([["","Choose a scene"],...scenes.map(s=>[s.id,s.name])],p.scene)+'</select></label><label>Arrival region<select name="region"></select></label><label><input type="checkbox" name="enabled" '+(p.enabled===false?"":"checked")+'> Available to players</label><p>Use a single-level landing region. Create one with Place Arrival on the destination scene if needed.</p>';
 function bindRegions(root){const sceneInput=root.querySelector('[name="scene"]'),regionInput=root.querySelector('[name="region"]');if(!sceneInput||!regionInput)return;
  function regions(preferred=""){const s=game.scenes.get(sceneInput.value);const rows=[...(s?.regions??[])].filter(r=>Array.from(r.levels??[]).length===1).sort((a,b)=>a.name.localeCompare(b.name));regionInput.innerHTML=options([["","Not configured"],...rows.map(r=>[r.id,r.name])],preferred);}
  sceneInput.onchange=()=>regions();regions(sceneInput.value===p.scene?p.region:"");
 }
 const v=await foundry.applications.api.DialogV2.wait({window:{title:"Travel Destination"},position:{width:480},content,render:(_e,dialog)=>bindRegions(dialog.element),buttons:[{action:"save",label:"Save Destination",callback:(_e,b)=>{const f=b.form.elements,get=k=>f.namedItem(k);return {name:get("name").value.trim(),description:get("description").value,art:get("art").value.trim(),scene:get("scene").value,region:get("region").value,enabled:get("enabled").checked};}},{action:"cancel",label:"Cancel",callback:()=>null}],close:()=>null});
 if(!v)return null;if(!v.name)throw Error("Enter a location name.");
 const r=game.scenes.get(v.scene)?.regions.get(v.region);
 return {...p,...v,level:Array.from(r?.levels??[])[0]??""};
}
async function editMap(){
 gm();const content=document.createElement("div");
 const fields=document.createElement("div");fields.className="ts-travel-editor";content.append(fields);
 fields.innerHTML='<label>Lavstead map image<input name="image" value="'+esc(cfg().image)+'" placeholder="worlds/.../lavstead.webp"></label><button type="button" data-browse>Browse files</button>';
 const image=await foundry.applications.api.DialogV2.wait({window:{title:"Configure Lavstead Map"},content,render:(_e,dialog)=>{
  const input=dialog.element.querySelector('[name="image"]'),browse=dialog.element.querySelector("[data-browse]");if(!input||!browse)return;
  browse.onclick=()=>{try{new foundry.applications.apps.FilePicker.implementation({type:"image",current:input.value,callback:path=>{input.value=path;}}).render(true);}catch(err){error(err);}};
 },buttons:[{action:"save",label:"Save Map",callback:(_e,b)=>b.form.elements.namedItem("image").value.trim()},{action:"cancel",label:"Cancel",callback:()=>null}],close:()=>null});
 if(typeof image==="string"&&image.trim()){await save({...cfg(),image:image.trim()});ui.notifications.info("Lavstead map saved. Click Add Location to place a crystal.");}
}
async function placeArrival(){
 gm();const s=canvas.scene,l=canvas.level;if(!s||!l)throw Error("Open the destination scene and floor.");
 const size=(Number(s.grid.size)||100)*2;
 const p=await chooseMapPlacement(s,{width:size,height:size,name:"travel arrival (2 × 2 squares)"});
 if(!p)return null;if(canvas.scene!==s||canvas.level?.id!==l.id)throw Error("Scene or level changed.");
 const [r]=await s.createEmbeddedDocuments("Region",[{name:"Travel Arrival — "+s.name,color:"#38bde8",levels:[l.id],elevation:{bottom:l.elevation.bottom,top:l.elevation.top,topInclusive:false},shapes:[{type:"rectangle",...p,width:size,height:size,rotation:0,anchorX:0,anchorY:0,hole:false,gridBased:false}],behaviors:[]}]);
 return {scene:s.id,region:r.id,level:l.id};
}
export async function placeTravelObelisk(){
 gm();const s=canvas.scene,l=canvas.level;if(!s||!l)throw Error("Open a scene and floor first.");
 const result=await foundry.applications.api.DialogV2.wait({window:{title:"Place Travel Crystal"},content:'<div class="form-group"><label>Artwork path</label><input name="art" value="'+ART+'"></div><div class="form-group"><label>Interaction range (ft)</label><input name="range" type="number" min="0" max="100" value="15"></div>',buttons:[{action:"place",label:"Place Crystal",callback:(_e,b)=>({art:b.form.elements.art.value.trim()||ART,range:Math.max(0,Math.min(100,Number(b.form.elements.range.value)||0))})},{action:"cancel",label:"Cancel",callback:()=>null}],close:()=>null});
 if(!result)return;
 const size=Number(s.grid.size)||100;
 const tile=await placeNewTile(s,{name:"Travel Crystal",width:size,height:size,elevation:l.elevation.bottom,levels:[l.id],hidden:false,texture:{src:result.art},flags:{[ID]:{[FLAG]:{range:result.range}}}},"Travel Crystal");
 if(tile)ui.notifications.info("Travel Crystal placed. Switch to Token Controls, select a character within range, then click the crystal.");
}
function paintManager(){
 if(!manager?.root.isConnected)return;const w=manager,d=cfg(),p=points().find(x=>x.id===w.selected),dest=destination(p);
 w.root.querySelector(".ts-travel-body").innerHTML='<div class="ts-travel-toolbar"><button data-act="map">Set Map Image</button><button data-act="add" title="'+(!d.image?"Set the city map image first":"Click a location on the map to place a crystal")+'" '+(!d.image?"disabled":"")+'>Add Location</button><button data-act="obelisk">Place Travel Crystal</button></div><div class="ts-travel-layout">'+mapHTML(d,w.selected,true)+'<aside><small>DESTINATION MANAGEMENT</small><select data-locations>'+options([["","Select a location"],...points().map(x=>[x.id,x.name])],w.selected)+'</select>'+(p?'<h2>'+esc(p.name)+'</h2><p class="ts-travel-description">'+esc(p.description)+'</p><p>'+esc(dest?dest.scene.name+" · "+dest.level.name:"No arrival configured")+'</p><button data-act="edit">Edit Details</button><button data-act="move">Move Crystal</button><button data-act="arrival">Place Arrival on Current Scene</button><button data-act="delete">Delete Location</button>':'<p>Choose a crystal or add a location.</p>')+'<div class="ts-travel-hint">'+esc(w.mode==="add"?"Click the city map to add a crystal.":w.mode==="move"?"Click the new crystal position.":"Map points are shared with all players.")+'</div></aside></div>';
}
export function openTravelManager(){
 gm();if(manager?.root.isConnected){raiseWindow(manager.root);paintManager();return;}
 const root=shell("THE SYSTEM // TRAVEL NETWORK MANAGER",()=>manager=null),w=manager={root,selected:"",mode:"",busy:false};
 root.addEventListener("change",e=>{if(e.target.matches("[data-locations]")){w.selected=e.target.value;w.mode="";paintManager();}});
 root.addEventListener("click",async e=>{
  if(w.busy||!game.user.isGM)return;
  const pin=e.target.closest("[data-pin]"),b=e.target.closest("[data-act]"),pos=coordinates(e,root);
  if(pin&&!w.mode){w.selected=pin.dataset.pin;paintManager();return;}
  if(!b&&(!w.mode||!pos))return;
  w.busy=true;const p=points().find(x=>x.id===w.selected);
  try{
   if(b)switch(b.dataset.act){
    case "map":await editMap();break;
    case "add":if(!cfg().image)throw Error("Set the city map image first.");w.mode=w.mode==="add"?"":"add";ui.notifications.info(w.mode?"Click a location on the city map to place a crystal.":"Crystal placement cancelled.");break;
    case "move":if(p)w.mode="move";break;
    case "edit":if(p){const v=await editPoint(p);if(v)await save({...cfg(),points:points().map(x=>x.id===v.id?v:x)});}break;
    case "delete":if(p&&await foundry.applications.api.DialogV2.confirm({window:{title:"Delete Travel Location"},content:"Remove "+esc(p.name)+" from the network? Its arrival region and travel nodes are retained."})){await save({...cfg(),points:points().filter(x=>x.id!==p.id)});w.selected="";}break;
    case "obelisk":{root.style.visibility="hidden";try{await placeTravelObelisk();}finally{root.style.visibility="";}break;}
    case "arrival":if(p){root.style.visibility="hidden";let v;try{v=await placeArrival();}finally{root.style.visibility="";}if(v)await save({...cfg(),points:points().map(x=>x.id===p.id?{...x,...v}:x)});}break;
   }else if(w.mode==="add"){
    w.mode="";const v=await editPoint({id:foundry.utils.randomID(),...pos,enabled:true});if(v){await save({...cfg(),points:[...points(),v]});w.selected=v.id;}w.mode="";
   }else if(w.mode==="move"&&p){await save({...cfg(),points:points().map(x=>x.id===p.id?{...x,...pos}:x)});w.mode="";}
  }catch(err){error(err);}finally{w.busy=false;paintManager();}
 });
 paintManager();
}
function paintTravel(){
 if(!travel?.root.isConnected)return;const w=travel,d=cfg(),p=points().find(x=>x.id===w.selected&&x.enabled!==false),dest=destination(p);
 w.root.querySelector(".ts-travel-body").innerHTML='<div class="ts-travel-kicker">LAVSTEAD // TRAVEL NETWORK <span>'+esc(w.actor.name)+'</span></div><div class="ts-travel-layout">'+mapHTML(d,w.selected,false)+'<aside><small>DESTINATION</small>'+(p?(p.art?'<img class="ts-travel-art" src="'+esc(p.art)+'" alt="">':'')+'<h2>'+esc(p.name)+'</h2><p class="ts-travel-description">'+esc(p.description||"No area information available.")+'</p>':'<h2>Select a destination</h2><p>Choose a location on the map to view information about the area.</p>')+'<footer><button data-confirm '+(!dest||w.busy?"disabled":"")+'><i class="fas fa-gem"></i> '+(w.busy?"Traveling…":p&&!dest?"Location Unavailable":"Confirm Travel")+'</button>'+(p&&!dest?'<small>Destination unavailable</small>':'')+'</footer></aside></div>';
}
async function nativeTravel(t,d,pan){
 const result=await d.region.teleportTokens([t],{level:d.level.id,placement:"random",avoidOccupied:true,snap:true,pan,updateData:new Map([[t,{elevation:d.level.elevation.bottom}]])});
 const moved=result.get(t);if(!moved)throw Error("Foundry did not return the traveling token.");
 // Fix the native descending-teleport elevation clamp if it did not honor updateData.
 if(moved.elevation!==d.level.elevation.bottom)await moved.update({elevation:d.level.elevation.bottom});
 return moved;
}
async function requestGM(t,tile,p){
 const g=activeGM();if(!g)throw Error("No GM is connected. Cross-scene travel requires token create/delete permission or an online GM.");
 const id=foundry.utils.randomID();
 // Chat document creation supplies an authenticated initiating user ID to the GM hook.
 // No privileged mutations are authorized by a user ID supplied in an arbitrary socket packet.
 const wait=new Promise((resolve,reject)=>{const timer=setTimeout(()=>{pending.delete(id);reject(Error("Travel request timed out. Check your destination before retrying."));},25000);pending.set(id,{resolve,reject,timer});});
 wait.catch(()=>{});
 try{await foundry.documents.ChatMessage.create({content:"Quick travel request",whisper:[g.id],flags:{[ID]:{travelRequest:{id,token:t.uuid,tile:tile.uuid,point:p.id}}}});}catch(e){const q=pending.get(id);if(q){clearTimeout(q.timer);pending.delete(id);q.reject(e);}throw e;}
 return wait;
}
async function confirmTravel(w){
 const p=points().find(x=>x.id===w.selected&&x.enabled!==false),d=destination(p),tile=await fromUuid(w.tile),t=sourceToken(w.actor,tile);
 if(!d||!t||!eligible(t,tile,game.user))throw Error("The destination is unavailable or your character is no longer near the travel node.");
 if(t.parent.id===d.scene.id||game.user.isGM||(game.user.can("TOKEN_CREATE")&&game.user.can("TOKEN_DELETE"))){
  await nativeTravel(t,d,true);
  if(canvas.scene?.id!==d.scene.id||canvas.level?.id!==d.level.id)await d.scene.view({level:d.level.id});
 }else await requestGM(t,tile,p);
}
export async function interactTravelObelisk(a,node){
 const tile=await fromUuid(node.tileUuid);if(!tile||!sourceToken(a,tile))throw Error("Select one character within reach of the travel node.");
 if(!cfg().image){ui.notifications.warn("The Lavstead travel network has no map yet. A GM must configure it first.");return false;}
 if(travel?.root.isConnected){travel.root.remove();travel=null;}
 const root=shell("THE SYSTEM // QUICK TRAVEL",()=>travel=null),w=travel={root,actor:a,tile:tile.uuid,selected:"",busy:false};
 root.addEventListener("click",async e=>{
  if(w.busy)return;const pin=e.target.closest("[data-pin]");if(pin){w.selected=pin.dataset.pin;paintTravel();return;}
  if(!e.target.closest("[data-confirm]"))return;w.busy=true;paintTravel();
  try{await confirmTravel(w);root.remove();if(travel===w)travel=null;}catch(err){error(err);}finally{w.busy=false;paintTravel();}
 });paintTravel();return true;
}
Hooks.once("init",()=>game.settings.register(ID,KEY,{scope:"world",config:false,type:Object,default:{image:"",points:[]},onChange:()=>{paintManager();paintTravel();}}));
Hooks.once("ready",()=>{Object.assign(game.modules.get(ID).api??={},{openTravelManager,placeTravelObelisk});
 game.socket.on(CHANNEL,msg=>{if(msg?.type!=="quickTravelResult"||msg.user!==game.user.id)return;const p=pending.get(msg.id);if(!p)return;clearTimeout(p.timer);pending.delete(msg.id);if(msg.error)p.reject(Error(msg.error));else p.resolve(true);});
});
Hooks.on("createChatMessage",async(message,_options,userId)=>{
 const req=message.getFlag(ID,"travelRequest");if(!req||game.user.id!==activeGM()?.id)return;
 let lock=null,err=null;
 try{
  const u=game.users.get(userId),t=await fromUuid(req.token),tile=await fromUuid(req.tile),p=points().find(x=>x.id===req.point&&x.enabled!==false),d=destination(p);
  if(!u?.active||!d||!t||t.documentName!=="Token"||tile?.documentName!=="Tile"||!eligible(t,tile,u))throw Error("Travel request is no longer valid.");
  if(locks.has(t.uuid))throw Error("Character already traveling.");lock=t.uuid;locks.add(lock);
  await nativeTravel(t,d,false);d.scene.pullUsers([u],{level:d.level.id});
 }catch(e){err=e.message??String(e);console.error(ID,"Travel request",e);}
 finally{if(lock)locks.delete(lock);game.socket.emit(CHANNEL,{type:"quickTravelResult",user:userId,id:req.id,error:err});try{await message.delete();}catch(e){console.warn(ID,"Travel request cleanup",e);}}
});
Hooks.on("canvasTearDown",()=>{if(travel&&!travel.busy){travel.root.remove();travel=null;}});
