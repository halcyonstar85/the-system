import {installScaleGrip} from "./hud-scale.mjs";
const ID="the-system";
const records=new Map(), nativeRecords=new Map();
const isNativePanel=key=>key==="players"||key==="navigation";
let layout={},timer,ready=false,refreshQueued=false;
const targets={controls:{selector:"#scene-controls, #controls",name:"Scene Controls"},hotbar:{selector:"#hotbar",name:"Hotbar"},players:{selector:"#players, #player-list",name:"Player List"},navigation:{selector:"#navigation, #scene-navigation",name:"Scene / Layer Navigation"}};
function save(){clearTimeout(timer);timer=setTimeout(()=>game.settings.set(ID,"hudLayout",foundry.utils.deepClone(layout)).catch(console.error),200);}
function button(title,ico,fn){const b=document.createElement("button");b.type="button";b.title=title;b.setAttribute("aria-label",title);b.innerHTML='<i class="fas fa-'+ico+'"></i>';b.addEventListener("click",fn);return b;}
export function connectedHUDControl(element,selector,doc=document){
 if(element?.isConnected){if(element.matches?.(selector))return element;const nested=element.querySelector?.(selector);if(nested?.isConnected)return nested;}
 const fallback=doc.querySelector(selector);return fallback?.isConnected?fallback:null;
}
function locate(key){const app=ui[key]??(key==="players"?ui.playerList:key==="navigation"?(ui.sceneNavigation??ui.nav):null);return connectedHUDControl(app?.element,targets[key].selector);}
function applyHUDSkin(){document.body.dataset.ccsSkin="holographic";}
function syncHUDPreferences(){document.body.classList.toggle("ccs-controls-enabled",!!game.settings.get(ID,"floatingControls"));document.body.classList.toggle("ccs-hotbar-enabled",!!game.settings.get(ID,"themedHotbar"));}
function scheduleRefresh(){if(!ready||refreshQueued)return;refreshQueued=true;requestAnimationFrame(()=>{refreshQueued=false;for(const key of Object.keys(targets)){try{refresh(key);}catch(e){console.warn(ID,"HUD refresh",key,e);}}});}
function clamp(r){const {root}=r,box=root.getBoundingClientRect();const left=Math.max(0,Math.min(Math.max(0,innerWidth-box.width),box.left));const top=Math.max(0,Math.min(Math.max(0,innerHeight-box.height),box.top));root.style.left=left/(Number(root.style.zoom)||1)+"px";root.style.top=top/(Number(root.style.zoom)||1)+"px";return {left,top};}
function remember(r){layout[r.key]={...layout[r.key],...clamp(r),scale:Number(r.root.style.zoom)||1,locked:r.root.classList.contains("ccs-locked"),vertical:r.root.classList.contains("vertical"),collapsed:r.root.classList.contains("collapsed")};save();}
function detach(r){if(!r.el)return;r.el.classList.remove("ccs-hud-native","ccs-hud-vertical","ccs-hud-hidden");for(const node of r.el.querySelectorAll(".ccs-macro-list,.ccs-hotbar-grid,.ccs-hotbar-utility-group,.ccs-hotbar-utility-button,.ccs-macro-wrapper"))node.classList.remove("ccs-macro-list","ccs-hotbar-grid","ccs-hotbar-utility-group","ccs-hotbar-utility-button","ccs-macro-wrapper");if(r.el.parentNode===r.root){if(r.marker?.isConnected)r.marker.replaceWith(r.el);else if(r.originalParent?.isConnected)r.originalParent.append(r.el);}r.marker?.remove();}
function attach(r,el){r.el=el;r.originalParent=el.parentElement;r.marker=document.createComment("ccs-hud-original-position");el.before(r.marker);r.root.append(el);el.classList.add("ccs-hud-native");}
// Keep native scene actions and their context menus. Use the public v14
// Scene.view({level}) API for the inline floor shortcuts; never alter levels.
const compactNav=new WeakMap();
export function compactLevelRows(scene){
 const all=Array.from(scene?.levels??[]).sort((a,b)=>Number(a.elevation?.bottom??0)-Number(b.elevation?.bottom??0));
 const ids=new Set(Array.from(scene?.availableLevels??[]).map(l=>l.id)),numbers=new Map(),used=new Set();
 for(const l of all){const m=String(l.name??"").match(/(?:layer|level|floor)[_\s-]*(\d+)$/i);if(m&&!used.has(String(Number(m[1])))){const n=String(Number(m[1]));numbers.set(l.id,n);used.add(n);}}
 for(const [i,l] of all.entries()){if(numbers.has(l.id))continue;let n=i;while(used.has(String(n)))n++;numbers.set(l.id,String(n));used.add(String(n));}
 return all.filter(l=>ids.has(l.id)).map(l=>({id:l.id,label:numbers.get(l.id),name:l.name??"Level "+numbers.get(l.id),elevation:l.elevation?.bottom}));
}
function clearCompactNav(el){
 const state=compactNav.get(el);if(!state)return;
 state.strip?.remove();
 for(const [node,classes] of state.classes)node.classList.remove(...classes);
 for(const [node,attrs] of state.attrs)for(const [key,value] of attrs){if(value===null)node.removeAttribute(key);else node.setAttribute(key,value);}
 compactNav.delete(el);
}
function sceneIdFor(node){return node.dataset.sceneId??node.closest("[data-scene-id]")?.dataset.sceneId??node.dataset.documentId??node.closest("[data-document-id]")?.dataset.documentId;}
function syncNavigation(el){
 el.classList.remove("ccs-levels-expanded");el.classList.add("ccs-compact-navigation");
 const scene=canvas?.scene,rows=compactLevelRows(scene),viewed=canvas?.level?.id??game.user.viewedLevel;
 const actions=[...el.querySelectorAll('[data-action="viewScene"]')];
 const current=actions.find(n=>sceneIdFor(n)===scene?.id)??actions.find(n=>scene&&(n.textContent.trim()===scene.name||n.textContent.trim()===scene.navName))??actions.find(n=>n.matches(".view,.active,[aria-current=true]")||n.closest(".scene.view,.scene.active"));
 const levelActions=[...el.querySelectorAll('[data-action="viewLevel"],[data-level-id]')].filter(n=>!n.closest(".ccs-inline-levels"));
 const key=JSON.stringify([scene?.id,viewed,rows,actions.map(n=>[sceneIdFor(n),n.textContent.trim()])]);
 const previous=compactNav.get(el);
 if(previous?.key===key&&previous.actions.length===actions.length&&previous.actions.every((n,i)=>n===actions[i])&&previous.levelActions.length===levelActions.length&&previous.levelActions.every((n,i)=>n===levelActions[i])&&(!previous.strip||previous.strip.isConnected))return;
 clearCompactNav(el);
 const state={key,actions,levelActions,classes:new Map(),attrs:new Map(),strip:null};compactNav.set(el,state);
 const mark=(n,...classes)=>{if(!n)return;const added=classes.filter(k=>!n.classList.contains(k));if(!added.length)return;n.classList.add(...added);state.classes.set(n,[...(state.classes.get(n)??[]),...added]);};
 const attr=(n,k,v)=>{if(!n)return;state.attrs.set(n,[...(state.attrs.get(n)??[]),[k,n.getAttribute(k)]]);n.setAttribute(k,v);};
 for(const action of actions){
  const doc=game.scenes.get(sceneIdFor(action));const full=doc?.name??(action===current?scene?.name:null)??action.textContent.trim();
  mark(action,"ccs-nav-short-title");if(full){attr(action,"title",full);attr(action,"data-tooltip",full);}
  // If the clickable label lives in a scene row, shrink its wrapper too.
  const row=action.closest(".scene,.scene-nav,[data-scene-id]");if(row&&row!==action&&!row.querySelector('[data-action="viewLevel"]')&&row.querySelectorAll('[data-action="viewScene"]').length===1)mark(row,"ccs-nav-short-row");
 }
 if(!current||!scene||rows.length<2||!current.parentElement)return;
 const doc=el.ownerDocument,strip=doc.createElement(current.parentElement.matches("ul,ol")?"li":"span");strip.className="ccs-inline-levels";strip.setAttribute("role","group");strip.setAttribute("aria-label","Scene levels");
 for(const row of rows){
  const b=doc.createElement("button");b.type="button";b.textContent=row.label;b.title=row.name+(Number.isFinite(row.elevation)?" · "+row.elevation+" ft":"");b.dataset.tooltip=b.title;b.setAttribute("aria-label",b.title);b.setAttribute("aria-pressed",String(row.id===viewed));b.classList.toggle("selected",row.id===viewed);
  b.addEventListener("click",async e=>{e.preventDefault();e.stopPropagation();if(canvas?.scene?.id!==scene.id||!Array.from(scene.availableLevels??[]).some(l=>l.id===row.id))return;try{await scene.view({level:row.id});}catch(err){console.warn(ID,"Level navigation",err);ui.notifications?.error(err.message??String(err));}});
  // Forward level context menus to the existing native row when present.
  b.addEventListener("contextmenu",e=>{const native=levelActions.find(n=>n.dataset.levelId===row.id||n.closest("[data-level-id]")?.dataset.levelId===row.id);if(!native)return;e.preventDefault();e.stopPropagation();native.dispatchEvent(new MouseEvent("contextmenu",{bubbles:true,cancelable:true,button:2,clientX:e.clientX,clientY:e.clientY}));});
  strip.append(b);
 }
 current.after(strip);state.strip=strip;
 const host=current.parentElement;mark(host,"ccs-inline-nav-host");
 if(host.querySelectorAll('[data-action="viewScene"]').length>1)mark(host,"ccs-inline-nav-multi");
 // Only suppress the old rows after the replacement controls exist. Keep
 // native nodes available for right-click actions and restore on disable.
 const protectedNode=n=>n===host||n===el||n.contains(current)||n.contains(strip)||n.querySelector('[data-action="viewScene"]');
 for(const node of levelActions){
  let target=node;
  while(target.parentElement&&target.parentElement!==el&&!protectedNode(target.parentElement)){
   const p=target.parentElement;
   if(p.matches("ul,ol,.levels,.level-list,.scene-levels")||p.matches("[data-level-id],.level,.level-row"))target=p;else break;
  }
  if(!protectedNode(target))mark(target,"ccs-native-level-suppressed");
 }
 for(const node of el.querySelectorAll('[data-action="cycleLevel"]'))if(!node.contains(current)&&!node.contains(strip))mark(node,"ccs-native-level-suppressed");
 // Shrink the active scene wrapper even if it also contained the old list.
 const currentRow=current.closest(".scene,.scene-nav,[data-scene-id]");
 if(currentRow&&currentRow!==current&&!currentRow.contains(el)&&currentRow.querySelectorAll('[data-action="viewScene"]').length===1)mark(currentRow,"ccs-nav-inline-row");
}

function restoreNative(key){
 const r=nativeRecords.get(key);if(!r)return;
 r.abort.abort();r.grip?.remove();r.observer?.disconnect();if(key==="navigation")clearCompactNav(r.el);
 r.el.classList.remove("ccs-native-panel-positioned","ccs-compact-navigation","ccs-levels-expanded");
 r.el.style.removeProperty("--ccs-panel-left");r.el.style.removeProperty("--ccs-panel-top");
 nativeRecords.delete(key);
}
export function clampNativePanel(left,top,width,height,vw,vh){
 return {left:Math.max(0,Math.min(Math.max(0,vw-width),left)),top:Math.max(0,Math.min(Math.max(0,vh-height),top))};
}
function alignNativeGrip(r){
 if(!r.grip||!r.el.isConnected)return;
 const b=r.el.getBoundingClientRect();
 r.grip.hidden=!b.width||!b.height||getComputedStyle(r.el).visibility==="hidden";
 const left=b.left>=22?b.left-21:Math.min(innerWidth-20,b.right+3);
 r.grip.style.left=Math.max(0,left)+"px";
 r.grip.style.top=Math.max(0,Math.min(innerHeight-22,b.top))+"px";
}
function positionNative(r,left,top){
 if(!Number.isFinite(left)||!Number.isFinite(top))return;
 const el=r.el;
 el.classList.add("ccs-native-panel-positioned");
 el.style.setProperty("--ccs-panel-left",left+"px");el.style.setProperty("--ccs-panel-top",top+"px");
 const b=el.getBoundingClientRect(),clamped=clampNativePanel(b.left,b.top,b.width,b.height,innerWidth,innerHeight);
 left+=clamped.left-b.left;top+=clamped.top-b.top;
 el.style.setProperty("--ccs-panel-left",left+"px");el.style.setProperty("--ccs-panel-top",top+"px");
 alignNativeGrip(r);
}
function refreshNative(key,el){
 let r=nativeRecords.get(key);
 if(r?.el===el){
  if(key==="navigation")syncNavigation(el);
  if(r.grip&&!r.grip.isConnected)document.body.append(r.grip);
  alignNativeGrip(r);return;
 }
 restoreNative(key);
 const abort=new AbortController();r={el,abort,key};nativeRecords.set(key,r);
 if(key==="navigation")syncNavigation(el);
 const stored=layout[key];
 if(Number.isFinite(stored?.left)&&Number.isFinite(stored?.top))positionNative(r,stored.left,stored.top+(stored.nativePosition?0:28));
 if(key==="navigation"&&game.user.isGM){
  const grip=document.createElement("button");grip.type="button";grip.className="ccs-navigation-grip";grip.title="Move scene navigation (drag; or Alt-drag a scene entry)";grip.setAttribute("aria-label","Move scene navigation");grip.innerHTML='<i class="fas fa-grip-vertical" aria-hidden="true"></i>';r.grip=grip;document.body.append(grip);alignNativeGrip(r);
 }
 if(typeof ResizeObserver==="function"&&key==="navigation"){
  r.observer=new ResizeObserver(()=>{if(nativeRecords.get(key)!==r)return;if(el.classList.contains("ccs-native-panel-positioned")&&!r.dragging){const b=el.getBoundingClientRect();positionNative(r,b.left,b.top);}else alignNativeGrip(r);});
  r.observer.observe(el);
 }
 if(!game.user.isGM)return;
 let drag=null,suppressClick=false;
 const opts={capture:true,signal:abort.signal};
 function start(e){
  if(e.button!==0||e.currentTarget===el&&!e.altKey||drag)return;
  e.preventDefault();e.stopImmediatePropagation();
  const b=el.getBoundingClientRect(),capture=e.currentTarget;drag={id:e.pointerId,dx:e.clientX-b.left,dy:e.clientY-b.top,capture};r.dragging=true;suppressClick=true;
  try{capture.setPointerCapture(e.pointerId);}catch(error){console.warn(ID,"HUD drag capture",error);}
 }
 function move(e){
  if(drag?.id!==e.pointerId)return;
  e.preventDefault();e.stopImmediatePropagation();positionNative(r,e.clientX-drag.dx,e.clientY-drag.dy);
 }
 function finish(e){
  if(drag?.id!==e.pointerId)return;
  const capture=drag.capture;drag=null;r.dragging=false;
  if(el.classList.contains("ccs-native-panel-positioned")){
   const b=el.getBoundingClientRect();layout[key]={left:b.left,top:b.top,width:b.width,height:b.height,nativePosition:true};save();
  }
  if(capture.hasPointerCapture(e.pointerId))capture.releasePointerCapture(e.pointerId);
  alignNativeGrip(r);
 }
 for(const target of [el,r.grip].filter(Boolean)){
  target.addEventListener("pointerdown",start,opts);
  target.addEventListener("pointermove",move,opts);
  target.addEventListener("pointerup",e=>{if(drag?.id!==e.pointerId)return;e.preventDefault();e.stopImmediatePropagation();finish(e);},opts);
  target.addEventListener("pointercancel",finish,opts);target.addEventListener("lostpointercapture",finish,opts);
  target.addEventListener("click",e=>{if(suppressClick){e.preventDefault();e.stopImmediatePropagation();suppressClick=false;}},opts);
 }
 // Clear stale drag suppression on the next normal click sequence, so native
 // level/scene switching never requires an extra click after dragging.
 el.addEventListener("pointerdown",e=>{if(!e.altKey&&!drag)suppressClick=false;},opts);
}
function restore(key){if(isNativePanel(key)){restoreNative(key);return;}const r=records.get(key);if(!r)return;detach(r);r.root.remove();records.delete(key);}
function markMacroList(el){
 const candidates=[...el.querySelectorAll("#macro-list,.macro-list,.macro-slots,[data-slot],.macro,.macro-slot,[data-macro-id]")];
 const counts=new Map();
 for(const n of candidates){
 if(n.matches("#macro-list,.macro-list,.macro-slots")){counts.set(n,Math.max(10,counts.get(n)??0));continue;}
 const p=n.parentElement;if(p&&p!==el)counts.set(p,(counts.get(p)??0)+1);
 }
 const list=[...counts].filter(([n,count])=>count>=5&&n.children.length>=5).sort((a,b)=>b[1]-a[1])[0]?.[0];
 for(const n of el.querySelectorAll(".ccs-macro-list"))if(n!==list)n.classList.remove("ccs-macro-list");
 for(const n of el.querySelectorAll(".ccs-hotbar-grid,.ccs-hotbar-utility-group,.ccs-hotbar-utility-button,.ccs-macro-wrapper"))n.classList.remove("ccs-hotbar-grid","ccs-hotbar-utility-group","ccs-hotbar-utility-button","ccs-macro-wrapper");
 if(list){
 list.classList.add("ccs-macro-list");
 // Mark the original DOM branches rather than moving or cloning native controls.
 const controlSelector="button,a,[role='button'],[data-action]";
 function markUtilities(node){
 if(node.matches(controlSelector)&&!node.querySelector("button,a,[role='button']")){node.classList.add("ccs-hotbar-utility-button");return true;}
 let found=false;
 for(const child of node.children)if(markUtilities(child))found=true;
 if(found)node.classList.add("ccs-hotbar-utility-group");
 return found;
 }
 for(let child=list,parent=list.parentElement;parent&&el.contains(parent);child=parent,parent=parent.parentElement){
 if(parent!==el)parent.classList.add("ccs-macro-wrapper","ccs-hotbar-grid");
 for(const sibling of parent.children)if(sibling!==child)markUtilities(sibling);
 if(parent===el)break;
 }
 }
}
function align(r){const {root,el}=r;if(!el?.isConnected||!root.isConnected)return;el.classList.toggle("ccs-hud-vertical",(r.key==="controls"||r.key==="hotbar")&&root.classList.contains("vertical"));el.classList.toggle("ccs-hud-hidden",root.classList.contains("collapsed"));if(r.key==="hotbar")markMacroList(el);}

function refresh(key){
 if(!ready)return;
 syncHUDPreferences();
 if(!game.settings.get(ID,({hotbar:"themedHotbar",controls:"floatingControls",players:"floatingPlayers",navigation:"floatingNavigation"})[key])){restore(key);return;}
 const el=locate(key);if(!el?.isConnected)return;
 if(isNativePanel(key)){refreshNative(key,el);return;}
 let r=records.get(key);
 if(r){if(!r.root.isConnected)document.body.append(r.root);if(r.el!==el){detach(r);attach(r,el);}else if(el.parentNode!==r.root){r.marker?.remove();attach(r,el);}else el.classList.add("ccs-hud-native");align(r);clamp(r);return;}
 const p=el.getBoundingClientRect(),stored=layout[key]??{};
 const root=document.createElement("div");root.className="ccs-hud-frame ccs-hud-"+key;root.style.left=(stored.left??Math.max(0,p.left))+"px";root.style.top=(stored.top??Math.max(0,p.top-25))+"px";
 root.style.zoom=String(Math.max(.55,Math.min(2.2,Number(stored.scale)||1)));root.style.left=(stored.left??Math.max(0,p.left))/Number(root.style.zoom)+"px";root.style.top=(stored.top??Math.max(0,p.top-25))/Number(root.style.zoom)+"px";
 root.classList.toggle("vertical",stored.vertical??key==="controls");root.classList.toggle("collapsed",!!stored.collapsed);
 r={key,root,el};records.set(key,r);
 const grip=document.createElement("span");grip.className="ccs-hud-grip";grip.title="Move "+targets[key].name;grip.innerHTML='<i class="fas fa-grip"></i>';
 const minimize=button("Minimize / restore",root.classList.contains("collapsed")?"window-maximize":"minus",()=>{root.classList.toggle("collapsed");minimize.innerHTML='<i class="fas fa-'+(root.classList.contains("collapsed")?"window-maximize":"minus")+'"></i>';align(r);remember(r);});
 const handle=document.createElement("div");handle.className="ccs-hud-handle";handle.append(grip);if(key==="controls"||key==="hotbar")handle.append(button("Change orientation","arrows-rotate",()=>{root.classList.toggle("vertical");align(r);remember(r);}));handle.append(minimize);
 const resize=document.createElement("span");resize.className="ccs-toolbar-scale-grip";resize.title="Resize icons";const lock=button("Lock toolbar","lock-open",()=>{root.classList.toggle("ccs-locked");lock.innerHTML='<i class="fas fa-'+(root.classList.contains("ccs-locked")?"lock":"lock-open")+'"></i>';remember(r);});root.classList.toggle("ccs-locked",!!stored.locked);lock.innerHTML='<i class="fas fa-'+(stored.locked?"lock":"lock-open")+'"></i>';lock.classList.add("ccs-lock");handle.insertBefore(lock,minimize);if(key==="controls"){const led=document.createElement("span");led.className="ccs-projector-led";led.setAttribute("aria-hidden","true");handle.append(led);}root.append(handle,resize);installScaleGrip(root,resize,()=>remember(r));document.body.append(root);attach(r,el);align(r);clamp(r);
 grip.addEventListener("pointerdown",e=>{if(e.button!==0||root.classList.contains("ccs-locked"))return;e.preventDefault();const b=root.getBoundingClientRect(),dx=e.clientX-b.left,dy=e.clientY-b.top;grip.setPointerCapture(e.pointerId);const move=e=>{root.style.left=(e.clientX-dx)/(Number(root.style.zoom)||1)+"px";root.style.top=(e.clientY-dy)/(Number(root.style.zoom)||1)+"px";clamp(r);};grip.addEventListener("pointermove",move);grip.addEventListener("lostpointercapture",()=>{grip.removeEventListener("pointermove",move);align(r);remember(r);},{once:true});});
}
Hooks.once("init",()=>{
 game.settings.register(ID,"hudLayout",{scope:"client",config:false,type:Object,default:{}});
 for(const [key,name] of [["floatingControls","System scene controls / toolbar"],["themedHotbar","System hotbar"],["floatingPlayers","Floating player list"],["floatingNavigation","Floating scene / layer navigation"]])game.settings.register(ID,key,{name,hint:"Uncheck to restore the original Foundry interface.",scope:"client",config:true,type:Boolean,default:true,onChange:()=>{if(ready){syncHUDPreferences();scheduleRefresh();}}});
});
Hooks.once("init",applyHUDSkin);
Hooks.once("ready",()=>{
 applyHUDSkin();ready=true;syncHUDPreferences();layout=game.settings.get(ID,"hudLayout")??{};scheduleRefresh();
 // Core can replace the native controls when changing scenes or tools without
 // preserving the custom wrapper class. Repair only when a control is detached.
 const nativeSelector=Object.values(targets).map(t=>t.selector).join(",");
 const hudSelector=nativeSelector+",.ccs-hud-frame";
 const containsHUD=node=>node instanceof Element&&(node.matches(hudSelector)||!!node.querySelector(hudSelector));
 const observer=new MutationObserver(mutations=>{
  if(!ready)return;
  // Chat messages, combat tracker rows, sheets and unrelated DOM writes do
  // not require re-discovering or re-marking the native HUD.
  for(const mutation of mutations){
   const target=mutation.target;
   if(target instanceof Element&&target.closest(hudSelector)){scheduleRefresh();return;}
   for(const node of mutation.addedNodes)if(containsHUD(node)){scheduleRefresh();return;}
   for(const node of mutation.removedNodes)if(containsHUD(node)){scheduleRefresh();return;}
  }
 });
 observer.observe(document.body,{childList:true,subtree:true});
 window.addEventListener("resize",()=>{for(const r of records.values()){clamp(r);align(r);}for(const r of nativeRecords.values()){if(r.el.classList.contains("ccs-native-panel-positioned")){const b=r.el.getBoundingClientRect();positionNative(r,b.left,b.top);}else alignNativeGrip(r);}});
});

for(const event of ["renderSceneControls","renderHotbar","renderPlayers","renderPlayerList","renderSceneNavigation","renderNavigation","canvasReady"])Hooks.on(event,scheduleRefresh);
Hooks.on("renderApplicationV2",app=>{
 if(Object.entries(targets).some(([key,target])=>app===ui[key]||(key==="navigation"&&app===(ui.sceneNavigation??ui.nav))||app?.element?.matches?.(target.selector)))scheduleRefresh();
});

Hooks.on("ccsCaptureLayout",snapshot=>{
 for(const r of records.values()){const b=r.root.getBoundingClientRect();layout[r.key]={...layout[r.key],left:b.left,top:b.top,width:b.width,height:b.height,scale:Number(r.root.style.zoom)||1,locked:r.root.classList.contains("ccs-locked"),vertical:r.root.classList.contains("vertical"),collapsed:r.root.classList.contains("collapsed")};}
 for(const [key,r] of nativeRecords){if(!r.el.isConnected)continue;const b=r.el.getBoundingClientRect();if(b.width&&b.height)layout[key]={left:b.left,top:b.top,width:b.width,height:b.height,nativePosition:true};}
 snapshot.hud=foundry.utils.deepClone(layout);
});
Hooks.on("ccsApplyLayout",snapshot=>{
 if(!snapshot.hud)return;
 clearTimeout(timer);for(const key of [...records.keys(),...nativeRecords.keys()])restore(key);
 layout=foundry.utils.deepClone(snapshot.hud);for(const key of Object.keys(targets))refresh(key);save();
});
