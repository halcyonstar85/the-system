import {registerWindow,raiseWindow,clampWindowPosition} from "./window-manager.mjs";
import {installScaleGrip} from "./hud-scale.mjs";
import {partyMembers,partyPresence,partyResource,partyHealth,percent} from "./party-model.mjs";
import {hpShield} from "./hp-shield.mjs";
const ID="the-system",esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let root=null,queued=false,signature="",ready=false;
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
 const rows=actors.map(a=>{const presence=partyPresence(a,tokens,users,scene),live=presence.actor;return {id:a.id,name:a.name,img:a.img||"icons/svg/mystery-man.svg",inRange:presence.inRange,hp:presence.inRange?partyHealth(live):null,resource:presence.inRange?partyResource(live):null};});
 return {name:folder?.name??"Party",rows,missing:!folder};
}
function bar(label,value,max,kind,temp=0){
 const fill=percent(value,max),shield=kind==="hp"?hpShield(value,max,temp):null;
 return '<div class="ts-party-bar '+kind+'" role="img" aria-label="'+esc(label+" "+value+" / "+max+(temp?" plus "+temp+" temporary HP":""))+'" title="'+esc(label+" "+value+" / "+max+(temp?" (+"+temp+" temporary HP)":""))+'"><i class="ts-party-fill" style="width:'+fill+'%"></i>'+(shield?.width?'<i class="ts-party-shield" style="left:'+shield.left+'%;width:'+shield.width+'%"></i>':"")+'<span>'+esc(label)+'</span><strong>'+esc(value)+' / '+esc(max)+(temp?' <em>+'+esc(temp)+'</em>':"")+'</strong></div>';
}
function paint(){
 if(!root?.isConnected)return;
 const data=model(),next=JSON.stringify(data);if(next===signature)return;signature=next;
 root.querySelector("[data-party-title]").textContent=data.name.toUpperCase();
 const body=root.querySelector("[data-party-list]");
 body.innerHTML=data.rows.map(row=>'<article class="ts-party-member'+(row.inRange?"":" out-of-range")+'"><img class="ts-party-portrait" src="'+esc(row.img)+'" alt=""><div class="ts-party-vitals"><b class="ts-party-name">'+esc(row.name)+'</b>'+(row.inRange?bar("HP",row.hp.value,row.hp.max,"hp",row.hp.temp)+(row.resource?bar(row.resource.label,row.resource.value,row.resource.max,row.resource.kind):""):'<div class="ts-party-absent">OUT-OF-RANGE</div><div class="ts-party-bar ts-party-empty"></div>')+'</div></article>').join("")||(data.missing?"<small>Party folder unavailable.</small>":"<small>No characters in this folder.</small>");
}
function closeFrame(){root?.remove();root=null;signature="";}
function clamp(el){const z=Number(el.style.zoom)||1,b=el.getBoundingClientRect(),pos=clampWindowPosition({left:b.left,top:b.top},b.width,b.height,innerWidth,innerHeight);if(pos){el.style.left=pos.left/z+"px";el.style.top=pos.top/z+"px";}}
function persist(){if(!root?.isConnected)return;clamp(root);const b=root.getBoundingClientRect();game.settings.set(ID,"partyFrameLayout",{left:b.left,top:b.top,scale:Number(root.style.zoom)||1,locked:root.classList.contains("ccs-locked"),collapsed:root.classList.contains("collapsed")}).catch(console.error);}
function refresh(){
 if(!ready)return;
 if(!folderSetting()||!game.settings.get(ID,"showPartyFrame")){closeFrame();return;}
 if(root?.isConnected){paint();return;}
 const layout=settings(),el=document.createElement("section");root=el;signature="";el.className="ccs-cs ts-party-frame";el.style.zoom=String(Math.min(2.2,Math.max(.55,Number(layout.scale)||1)));
 const z=Number(el.style.zoom)||1;el.style.left=(layout.left??90)/z+"px";el.style.top=(layout.top??130)/z+"px";el.classList.toggle("ccs-locked",!!layout.locked);el.classList.toggle("collapsed",!!layout.collapsed);
 el.innerHTML='<header><span><i class="fas fa-users"></i> <span data-party-title>PARTY</span></span><div>'+(game.user.isGM?button("configure","gear","Select Party Folder"):"")+button("lock",layout.locked?"lock":"lock-open","Lock / unlock")+button("minimize",layout.collapsed?"window-maximize":"minus","Minimize / restore")+button("close","xmark","Hide Party Frame")+'</div></header><div class="ccs-cs-main ts-party-list" data-party-list></div><span class="ccs-toolbar-scale-grip ts-party-scale" title="Resize Party Frame"></span>';
 document.body.append(el);paint();registerWindow(el,null,{restore:false});clamp(el);
 installScaleGrip(el,el.querySelector(".ts-party-scale"),persist);
 el.addEventListener("click",async event=>{const b=event.target.closest("[data-party-action]");if(!b)return;try{switch(b.dataset.partyAction){case "configure":await configurePartyFrame();break;case "lock":el.classList.toggle("ccs-locked");b.innerHTML='<i class="fas fa-'+(el.classList.contains("ccs-locked")?"lock":"lock-open")+'"></i>';persist();break;case "minimize":el.classList.toggle("collapsed");b.innerHTML='<i class="fas fa-'+(el.classList.contains("collapsed")?"window-maximize":"minus")+'"></i>';persist();break;case "close":await game.settings.set(ID,"showPartyFrame",false);break;}}catch(error){ui.notifications.error(error.message);}});
 const header=el.querySelector("header");header.addEventListener("pointerdown",event=>{if(event.button!==0||event.target.closest("button")||el.classList.contains("ccs-locked"))return;event.preventDefault();const b=el.getBoundingClientRect(),dx=event.clientX-b.left,dy=event.clientY-b.top;header.setPointerCapture(event.pointerId);const move=e=>{const z=Number(el.style.zoom)||1;el.style.left=(e.clientX-dx)/z+"px";el.style.top=(e.clientY-dy)/z+"px";clamp(el);};header.addEventListener("pointermove",move);header.addEventListener("lostpointercapture",()=>{header.removeEventListener("pointermove",move);persist();},{once:true});});
}
function schedule(){if(!ready||queued||!root?.isConnected)return;queued=true;requestAnimationFrame(()=>{queued=false;paint();});}
export async function togglePartyFrame(){
 if(!folderSetting()){if(game.user.isGM)return configurePartyFrame();ui.notifications.info("The GM has not selected a party folder.");return;}
 await game.settings.set(ID,"showPartyFrame",!game.settings.get(ID,"showPartyFrame"));
 if(root?.isConnected)raiseWindow(root);
}
Hooks.once("init",()=>{
 game.settings.register(ID,"partyFolder",{scope:"world",config:false,type:String,default:"",onChange:refresh});
 game.settings.register(ID,"showPartyFrame",{name:"Show party frame",hint:"Show the GM-selected party roster on your HUD.",scope:"client",config:true,type:Boolean,default:true,onChange:refresh});
 game.settings.register(ID,"partyFrameLayout",{scope:"client",config:false,type:Object,default:{}});
 game.keybindings.register(ID,"partyFrame",{name:"Toggle party frame",editable:[{key:"KeyP",modifiers:["Alt"]}],onDown:()=>{togglePartyFrame().catch(e=>ui.notifications.error(e.message));return true;}});
});
Hooks.once("ready",()=>{ready=true;Object.assign(game.modules.get(ID).api??={},{configurePartyFrame,togglePartyFrame});refresh();window.addEventListener("resize",()=>{if(root?.isConnected)clamp(root);});});
for(const event of ["canvasReady","canvasTearDown","createActor","updateActor","deleteActor","createFolder","updateFolder","deleteFolder","createToken","updateToken","deleteToken","updateUser","userConnected","createItem","updateItem","deleteItem","createActiveEffect","updateActiveEffect","deleteActiveEffect"])Hooks.on(event,schedule);
// Actor Directory folder context entry. Accept both native HTMLElement and legacy jQuery input.
Hooks.on("getActorDirectoryFolderContext",(_html,entries)=>{
 if(!game.user.isGM||!Array.isArray(entries))return;
 entries.push({name:"Set as Party Folder",icon:'<i class="fas fa-users"></i>',condition:()=>game.user.isGM,callback:entry=>{const el=entry instanceof HTMLElement?entry:entry?.[0];const id=el?.dataset?.folderId??el?.dataset?.entryId??el?.closest("[data-folder-id]")?.dataset?.folderId;if(!id){configurePartyFrame().catch(e=>ui.notifications.error(e.message));return;}setPartyFolder(id).catch(e=>ui.notifications.error(e.message));}});
});
