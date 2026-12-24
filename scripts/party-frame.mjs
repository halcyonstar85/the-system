import {tokenPositionOnly} from "./refresh-scope.mjs";
import {clampWindowPosition} from "./window-manager.mjs";
import {partyMemberLayout,movePartyMember} from "./party-layout.mjs";
import {installScaleGrip} from "./hud-scale.mjs";
import {partyMembers,partyPresence,partyResource,partyHealth,percent} from "./party-model.mjs";
import {hpShield} from "./hp-shield.mjs";
import {syncNativePortraits,portraitOwner,watchPortraits,updatePortrait} from "./party-portraits.mjs";
const ID="the-system",esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let root=null,queued=false,ready=false,editing=false,layout={},dragging=new Set();
const frames=new Map();
let stopPortraits;
function restartPortraits(){
 stopPortraits?.();
 stopPortraits=root?.isConnected?watchPortraits(frames):null;
 schedule();
}
const folderSetting=()=>game.settings.get(ID,"partyFolder");
const settings=()=>game.settings.get(ID,"partyFrameLayout")??{};
const button=(op,ico,title)=>'<button type="button" data-party-action="'+op+'" title="'+esc(title)+'" aria-label="'+esc(title)+'"><i class="fas fa-'+ico+'"></i></button>';
function actorFolders(){return [...(game.folders??[])].filter(f=>f.type==="Actor").sort((a,b)=>String(a.name).localeCompare(String(b.name)));}
function folderPath(f){const names=[f.name],seen=new Set([f.id]);let parent=f.folder??f.parent;while(parent){const p=typeof parent==="string"?game.folders.get(parent):parent;if(!p||seen.has(p.id))break;seen.add(p.id);names.unshift(p.name);parent=p.folder??p.parent;}return names.join(" / ");}
async function setPartyFolder(id){
 if(!game.user.isGM)throw Error("GM only.");
 if(id&&!actorFolders().some(f=>f.id===id))throw Error("Choose an Actor folder.");
 await game.settings.set(ID,"partyFolder",id);if(id){await game.settings.set(ID,"showPartyFrame",true);refresh();}else closeFrame();
}
export async function configurePartyFrame(){
 if(!game.user.isGM)throw Error("GM only.");
 const folders=actorFolders(),selected=folderSetting(),options=[["","No party folder"],...folders.map(f=>[f.id,folderPath(f)])].map(([v,n])=>'<option value="'+esc(v)+'" '+(v===selected?"selected":"")+'>'+esc(n)+'</option>').join("");
 const choice=await foundry.applications.api.DialogV2.wait({window:{title:"Party Frame"},position:{width:430},content:'<div class="form-group"><label>Actor Directory folder</label><select name="folder">'+options+'</select></div><p>All characters in this folder and its subfolders form the shared party roster.</p><p>Characters are in range when on the current scene and at least one assigned player or non-GM owner is online. GM-controlled companions only need to be on the scene.</p>',buttons:[{action:"save",label:"Set Party Folder",callback:(_e,b)=>b.form.elements.folder.value},{action:"cancel",label:"Cancel",callback:()=>null}],close:()=>null});if(choice!==null&&choice!==undefined)await setPartyFolder(choice);
}
function model(){
 const id=folderSetting(),folder=game.folders.get(id),actors=partyMembers(game.actors,game.folders,id),tokens=canvas?.ready?canvas.tokens?.placeables??[]:[],users=[...game.users],scene=canvas?.ready?canvas.scene?.id:null;
 const rows=actors.map(a=>{const presence=partyPresence(a,tokens,users,scene),live=presence.actor;return {id:a.id,name:a.name,ownerId:portraitOwner(a,users)?.id,fallback:live.img||a.img,inRange:presence.inRange,hp:presence.inRange?partyHealth(live):null,resource:presence.inRange?partyResource(live):null};});
 return {name:folder?.name??"Party",rows,missing:!folder};
}
function bar(label,value,max,kind,temp=0){
 const fill=percent(value,max),shield=kind==="hp"?hpShield(value,max,temp):null;
 return '<div class="ts-party-bar '+kind+'" role="img" aria-label="'+esc(label+" "+value+" / "+max+(temp?" plus "+temp+" temporary HP":""))+'" title="'+esc(label+" "+value+" / "+max+(temp?" (+"+temp+" temporary HP)":""))+'"><i class="ts-party-fill" style="width:'+fill+'%"></i>'+(shield?.width?'<i class="ts-party-shield" style="left:'+shield.left+'%;width:'+shield.width+'%"></i>':"")+'<span>'+esc(label)+'</span><strong>'+esc(value)+' / '+esc(max)+(temp?' <em>+'+esc(temp)+'</em>':"")+'</strong></div>';
}
function rowContent(row){
 return '<div class="ts-party-vitals"><b class="ts-party-name">'+esc(row.name)+'</b>'+(row.inRange?bar("HP",row.hp.value,row.hp.max,"hp",row.hp.temp)+(row.resource?bar(row.resource.label,row.resource.value,row.resource.max,row.resource.kind):""):'<div class="ts-party-bar ts-party-empty"><span>OUT-OF-RANGE</span></div><div class="ts-party-bar ts-party-empty ts-party-empty-resource"></div>')+'</div>';
}
function place(el,pos){
 el.style.zoom=String(pos.scale);el.style.left=pos.left/pos.scale+"px";el.style.top=pos.top/pos.scale+"px";clamp(el);
}
function clamp(el){
 const z=Number(el.style.zoom)||1,b=el.getBoundingClientRect(),pos=clampWindowPosition({left:b.left,top:b.top},b.width,b.height,innerWidth,innerHeight);
 if(pos){el.style.left=pos.left/z+"px";el.style.top=pos.top/z+"px";}
}
function save(){game.settings.set(ID,"partyFrameLayout",foundry.utils.deepClone(layout)).catch(console.error);}
function remember(id,el){
 if(!el.isConnected)return;clamp(el);const b=el.getBoundingClientRect();
 layout=movePartyMember(layout,id,{left:b.left,top:b.top,scale:Number(el.style.zoom)||1});save();
}
function makeFrame(row,index){
 const el=document.createElement("article");el.className="ts-party-member";el.dataset.actorId=row.id;
 const content=document.createElement("div");content.className="ts-party-member-content";
 const grip=document.createElement("span");grip.className="ts-party-scale ccs-toolbar-scale-grip";grip.title="Scale this party member";el.append(content,grip);root.append(el);
 const slot=document.createElement("div");slot.className="ts-party-portrait";content.append(slot);
 const vitals=document.createElement("div");vitals.className="ts-party-readings";content.append(vitals);
 const frame={el,content,slot,vitals,index,signature:""};frames.set(row.id,frame);
 place(el,partyMemberLayout(layout,row.id,index));
 installScaleGrip(el,grip,()=>{
  dragging.delete(row.id);
  const position={...partyMemberLayout(layout,row.id,frame.index),scale:Number(el.style.zoom)||1};
  layout=movePartyMember(layout,row.id,position);
  place(el,position);
  save();
 });
 grip.addEventListener("pointerdown",()=>{if(editing)dragging.add(row.id);},true);
 el.addEventListener("pointerdown",event=>{
  if(!editing||event.button!==0||event.target.closest(".ts-party-scale"))return;
  event.preventDefault();event.stopPropagation();const b=el.getBoundingClientRect(),dx=event.clientX-b.left,dy=event.clientY-b.top;
  dragging.add(row.id);el.setPointerCapture(event.pointerId);
  const move=e=>{const z=Number(el.style.zoom)||1;el.style.left=(e.clientX-dx)/z+"px";el.style.top=(e.clientY-dy)/z+"px";clamp(el);};
  const end=()=>{el.removeEventListener("pointermove",move);dragging.delete(row.id);remember(row.id,el);};
  el.addEventListener("pointermove",move);el.addEventListener("lostpointercapture",end,{once:true});
 });
 return frame;
}
function paint(){
 if(!root?.isConnected)return;
 const api=game.settings.get(ID,"partyReactivePortraits")&&game.modules.get("voice-reactive-portraits-bar")?.active?game.modules.get("voice-reactive-portraits-bar").api:null;
 const data=model(),keep=new Set(data.rows.map(r=>r.id));root.querySelector("[data-party-title]").textContent=data.name+" · Arrange";
 syncNativePortraits(root,api?.inspectPortraitUser?data.rows:[]);
 for(const [id,f] of frames)if(!keep.has(id)){f.el.remove();frames.delete(id);dragging.delete(id);}
 for(const [index,row] of data.rows.entries()){
  const f=frames.get(row.id)??makeFrame(row,index),sig=JSON.stringify(row);
  f.owner=game.users.get(row.ownerId);f.fallback=row.fallback;updatePortrait(f,api);
  const moved=f.index!==index;
  f.index=index;
  if(sig===f.signature&&!moved)continue;
  f.signature=sig;
  f.el.classList.toggle("out-of-range",!row.inRange);
  f.vitals.innerHTML=rowContent(row);
  if(!dragging.has(row.id))place(f.el,partyMemberLayout(layout,row.id,index));
 }
 root.querySelector("[data-party-empty]").hidden=!!data.rows.length;
 root.querySelector("[data-party-empty]").textContent=data.missing?"Party folder unavailable.":"No characters in this folder.";
}
function closeFrame(){stopPortraits?.();stopPortraits=null;root?.remove();root=null;frames.clear();dragging.clear();}
function setEditing(value){
 editing=!!value;root?.classList.toggle("ts-party-editing",editing);
 if(!editing)dragging.clear();
}
function resetPositions(){
 layout={...layout,members:{}};for(const [i,[id,f]] of [...frames].entries())place(f.el,partyMemberLayout(layout,id,i));save();
}
function refresh(){
 if(!ready)return;
 if(!folderSetting()||!game.settings.get(ID,"showPartyFrame")){closeFrame();return;}
 if(root?.isConnected){paint();return;}
 const el=document.createElement("div");root=el;el.className="ts-party-overlay";
 el.innerHTML='<div class="ts-party-edit-tools"><span data-party-title>Party · Arrange</span>'+(game.user.isGM?button("configure","gear","Select Party Folder"):"")+button("reset","rotate-left","Reset positions")+button("done","lock","Finish arranging")+'<small data-party-empty hidden></small></div>';
 document.body.append(el);restartPortraits();setEditing(editing);paint();
 el.addEventListener("click",async event=>{const b=event.target.closest("[data-party-action]");if(!b)return;try{switch(b.dataset.partyAction){case "configure":await configurePartyFrame();break;case "reset":resetPositions();break;case "done":setEditing(false);break;}}catch(error){ui.notifications.error(error.message);}});
}
function schedule(){if(!ready||queued||!root?.isConnected)return;queued=true;requestAnimationFrame(()=>{queued=false;paint();});}
export async function togglePartyFrame(){
 if(!folderSetting()){if(game.user.isGM)return configurePartyFrame();ui.notifications.info("The GM has not selected a party folder.");return;}
 setEditing(false);await game.settings.set(ID,"showPartyFrame",!game.settings.get(ID,"showPartyFrame"));
}
export async function togglePartyLayout(){
 if(!folderSetting()){if(game.user.isGM)return configurePartyFrame();ui.notifications.info("The GM has not selected a party folder.");return;}
 if(!game.settings.get(ID,"showPartyFrame"))await game.settings.set(ID,"showPartyFrame",true);
 refresh();setEditing(!editing);
 if(editing)ui.notifications.info("Drag each party member independently. Use its corner grip to resize. Press Alt+Shift+P or the lock to finish.");
}
Hooks.once("init",()=>{
 game.settings.register(ID,"partyReactivePortraits",{name:"Use voice-reactive party portraits",hint:"Follow each player's saved Voice Reactive Portraits preset. Otherwise use actor art.",scope:"world",config:true,type:Boolean,default:true,onChange:restartPortraits});
 game.settings.register(ID,"partyFolder",{scope:"world",config:false,type:String,default:"",onChange:refresh});
 game.settings.register(ID,"showPartyFrame",{name:"Show party frame",hint:"Show the GM-selected party roster on your HUD.",scope:"client",config:true,type:Boolean,default:true,onChange:refresh});
 game.settings.register(ID,"partyFrameLayout",{scope:"client",config:false,type:Object,default:{}});
 game.keybindings.register(ID,"partyFrame",{name:"Toggle party frame",editable:[{key:"KeyP",modifiers:["Alt"]}],onDown:()=>{togglePartyFrame().catch(e=>ui.notifications.error(e.message));return true;}});
 game.keybindings.register(ID,"arrangePartyFrame",{name:"Arrange party frames",editable:[{key:"KeyP",modifiers:["Alt","Shift"]}],onDown:()=>{togglePartyLayout().catch(e=>ui.notifications.error(e.message));return true;}});
});
Hooks.once("ready",()=>{ready=true;layout=foundry.utils.deepClone(settings());Object.assign(game.modules.get(ID).api??={},{configurePartyFrame,togglePartyFrame,togglePartyLayout});refresh();window.addEventListener("resize",()=>{for(const [id,f] of frames)if(!dragging.has(id))place(f.el,partyMemberLayout(layout,id,f.index));});});
Hooks.on("ccsCaptureLayout",snapshot=>{const members={...layout.members};for(const [id,f] of frames)members[id]=partyMemberLayout(layout,id,f.index);snapshot.party={...layout,members};});
Hooks.on("ccsApplyLayout",snapshot=>{if(!snapshot.party)return;layout=foundry.utils.deepClone(snapshot.party);for(const [i,[id,f]] of [...frames].entries())place(f.el,partyMemberLayout(layout,id,i));save();});
// Only party members can change the displayed vitals; keep roster and
// presence refreshes for membership changes, scene changes, and user status.
const displayedActor=a=>!!a&&(frames.has(a.id)||frames.has(a.baseActor?.id));
const rosterChange=changes=>!changes||Object.keys(changes).some(k=>["name","sort","folder","type","flags","flags.the-system","flags.the-system.draft","flags.the-system.-=draft"].includes(k));
for(const event of ["canvasReady","canvasTearDown","createFolder","updateFolder","deleteFolder","createUser","deleteUser","updateUser","userConnected"])Hooks.on(event,schedule);
for(const event of ["createActor","deleteActor"])Hooks.on(event,a=>{if(a?.type==="character"||displayedActor(a))schedule();});
Hooks.on("updateActor",(a,changes)=>{if(displayedActor(a)||a?.type==="character"&&rosterChange(changes))schedule();});
for(const event of ["createToken","deleteToken"])Hooks.on(event,t=>{if(displayedActor(t?.actor)||frames.has(t?.actorId))schedule();});
Hooks.on("updateToken",(t,changes)=>{if(tokenPositionOnly(changes))return;if(displayedActor(t?.actor)||frames.has(t?.actorId)||!changes||Object.hasOwn(changes,"actorId")||Object.hasOwn(changes,"actorLink"))schedule();});
for(const event of ["createItem","updateItem","deleteItem","createActiveEffect","updateActiveEffect","deleteActiveEffect"])Hooks.on(event,d=>{
 const parent=d?.parent,actor=parent?.documentName==="Actor"?parent:parent?.parent;
 if(displayedActor(actor))schedule();
});
// Actor Directory folder context entry. Accept both native HTMLElement and legacy jQuery input.
Hooks.on("getActorDirectoryFolderContext",(_html,entries)=>{
 if(!game.user.isGM||!Array.isArray(entries))return;
 entries.push({label:"Set as Party Folder",icon:'<i class="fas fa-users"></i>',visible:()=>game.user.isGM,onClick:(_event,target)=>{const el=target instanceof HTMLElement?target:target?.[0];const id=el?.dataset?.folderId??el?.dataset?.entryId??el?.closest("[data-folder-id]")?.dataset?.folderId;if(!id){configurePartyFrame().catch(e=>ui.notifications.error(e.message));return;}setPartyFolder(id).catch(e=>ui.notifications.error(e.message));}});
});
