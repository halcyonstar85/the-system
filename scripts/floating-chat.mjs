import {watchDetachedChat} from "./detached-chat.mjs";
import {raiseWindow,registerWindow,installNorthwestResize} from "./window-manager.mjs";
import {installNativeLock,orderWindowHeader} from "./window-lock.mjs";
const ID="the-system";
let current=null,opening=null,geometry=null,timer=null,reconcileQueued=false;
const states=new WeakMap();
function enabled(){return game.settings.get(ID,"floatingChat");}
export function isExternalChat(el,main=document){return !!el?.ownerDocument&&el.ownerDocument!==main;}
function syncExternalChat(el){if(!el)return false;const external=isExternalChat(el);if(el.classList.contains("ccs-chat-external")!==external)el.classList.toggle("ccs-chat-external",external);return external;}
function rect(el){const r=el.getBoundingClientRect();return {left:r.left,top:r.top,width:r.width,height:r.height};}
function fit(p){const width=Math.min(innerWidth-8,Math.max(280,Number(p.width)||380)),height=Math.min(innerHeight-8,Math.max(230,Number(p.height)||560));return {width,height,left:Math.max(0,Math.min(innerWidth-width,Number(p.left)||0)),top:Math.max(0,Math.min(innerHeight-height,Number(p.top)||0))};}
function persist(){clearTimeout(timer);if(geometry)timer=setTimeout(()=>game.settings.set(ID,"chatGeometry",{...geometry}).catch(console.error),200);}
function remember(app,s){if(!s?.ready||s.changing||app!==current||!app.element?.isConnected||app.element.ownerDocument!==document)return;if(app.element.classList.contains("ccs-locked")&&!s.collapsed){constrainChat(app,s);return;}const p=rect(app.element);if(s.collapsed)geometry={...geometry,left:p.left,top:p.top};else if(p.height>=350&&p.width>=280)geometry=p;persist();}
function restoreSidebar(){if(game.settings.get(ID,"floatingSidebar"))return;ui.chat?.activate();ui.sidebar?.expand();}
function minimize(app,s){
 const el=app.element;if(isExternalChat(el))return;s.changing=true;
 if(!s.collapsed){geometry=rect(el);s.collapsed=true;el.classList.add("ccs-chat-collapsed");}
 else{const p=rect(el);s.collapsed=false;el.classList.remove("ccs-chat-collapsed");app.setPosition(fit({...geometry,left:p.left,top:p.top}));}
 s.changing=false;updateButton(el,s);constrainChat(app,s);remember(app,s);
}
function updateButton(el,s){const b=el.querySelector(".ccs-chat-minimize");if(!b)return;b.title=s.collapsed?"Restore":"Minimize";b.setAttribute("aria-label",b.title);b.innerHTML='<i class="fas fa-'+(s.collapsed?"window-maximize":"minus")+'"></i>';}
function constrainChat(app,s){
 const el=app.element;if(!el?.isConnected||s.changing)return;
 const external=syncExternalChat(el),p=geometry;
 if(p?.width&&!s.collapsed&&!external){
  for(const k of ["width","height","left","top"]){const value=p[k]+"px",prop="--ts-chat-"+k;if(el.style.getPropertyValue(prop)!==value)el.style.setProperty(prop,value);}
 }else{for(const k of ["width","height","left","top"]){const prop="--ts-chat-"+k;if(el.style.getPropertyValue(prop))el.style.removeProperty(prop);}}
}
// Foundry may replace either the ApplicationV2 instance or its DOM after a render.
// Use the sidebar registry as authority; never reopen a deliberately closed chat.
let lastChatRender=null;
function isChatPopout(app){
 const ChatPopout=foundry.applications.sidebar?.apps?.ChatPopout;
 return !!app&&(app===ui.sidebar?.popouts?.chat||app.constructor?.name==="ChatPopout"||(typeof ChatPopout==="function"&&app instanceof ChatPopout));
}
function attachedChat(app){return !!app?.element?.isConnected&&!!app.element.querySelector(".window-header");}
function liveChat(){
 const registered=ui.sidebar?.popouts?.chat;
 for(const app of [registered,lastChatRender,current])if(attachedChat(app))return app;
 const ChatPopout=foundry.applications.sidebar?.apps?.ChatPopout;
 try{for(const app of ChatPopout?.instances?.()??[])if(isChatPopout(app)&&attachedChat(app))return app;}catch(error){console.debug(ID,"Chat instance lookup",error);}
 return null;
}
function stopObserving(s){s?.rootObserver?.disconnect();s?.headerObserver?.disconnect();if(s){s.observedRoot=null;s.observedHeader=null;}}
function needsRepair(app,s){
 const el=app.element,header=el?.querySelector(".window-header");
 if(!el?.isConnected)return false;
 return !s?.ready||s.root!==el||!el.classList.contains("ccs-floating-chat")||el.classList.contains("ccs-chat-collapsed")!==s.collapsed||
  !el.querySelector(":scope > .ccs-chat-resize")||el.classList.contains("ccs-chat-external")!==isExternalChat(el)||
  !!header&&(s.header!==header||!header.querySelector(".ccs-lock")||!header.querySelector(".ccs-chat-minimize")||
   el.classList.contains("ccs-locked")!==(header.querySelector(".ccs-lock")?.getAttribute("aria-pressed")==="true")||
   !!header.querySelector(".window-title")&&header.querySelector(".window-title").textContent!=="◆ CHAT");
}
function adoptChat(app){
 if(!app?.element?.isConnected||!enabled())return;
 if(current!==app){stopObserving(states.get(current));current=app;}
 const s=states.get(app);if(needsRepair(app,s))return decorate(app);
 // An instance can become authoritative again without needing new DOM.
 observeChat(app,s);return s;
}
function reconcileChat(){
 if(!game.ready||!enabled())return;
 const app=liveChat();if(app)adoptChat(app);
}
function queueReconcile(){
 if(reconcileQueued)return;reconcileQueued=true;
 queueMicrotask(()=>{reconcileQueued=false;try{reconcileChat();}catch(e){console.warn(ID,"Chat skin repair failed",e);}});
}
function observeChat(app,s){
 const el=app.element,header=el.querySelector(".window-header");
 if(s.observedRoot!==el){
  s.rootObserver?.disconnect();s.observedRoot=el;
  s.rootObserver=new MutationObserver(()=>{if(current!==app||!enabled())return;if(needsRepair(app,s))queueReconcile();else constrainChat(app,s);});
  s.rootObserver.observe(el,{attributes:true,attributeFilter:["class","style"],childList:true});
 }
 if(s.observedHeader!==header){
  s.headerObserver?.disconnect();s.observedHeader=header;
  if(header){s.headerObserver=new MutationObserver(()=>{if(current===app&&enabled()&&needsRepair(app,s))queueReconcile();});s.headerObserver.observe(header,{childList:true,subtree:true,characterData:true});}
 }
}
function decorate(app){
 const el=app.element;if(!el?.isConnected)return;
 let s=states.get(app);if(!s){s={ready:false,collapsed:false,changing:false};states.set(app,s);}
 const rootChanged=s.root!==el;s.root=el;
 el.classList.add("ccs-floating-chat");const external=syncExternalChat(el);if(external)s.collapsed=false;el.classList.toggle("ccs-chat-collapsed",s.collapsed);el.style.setProperty("--ts-chat-text-scale",String(game.settings.get(ID,"chatTextScale")||1));
 const header=el.querySelector(".window-header");if(header){installNativeLock(app,"chat");
 const lock=header.querySelector(".ccs-lock");if(lock)el.classList.toggle("ccs-locked",lock.getAttribute("aria-pressed")==="true");
 const title=header.querySelector(".window-title");if(title&&title.textContent!=="◆ CHAT")title.textContent="◆ CHAT";
 if(!header.querySelector(".ccs-chat-minimize")){
 const b=document.createElement("button");b.type="button";b.className="ccs-chat-minimize header-control";b.addEventListener("pointerdown",e=>e.stopPropagation());b.addEventListener("click",e=>{e.preventDefault();e.stopPropagation();minimize(app,s);});header.append(b);
 }
 updateButton(el,s);orderWindowHeader(header);
 if(s.header!==header){
 s.headerAbort?.abort();s.headerAbort=new AbortController();s.header=header;
 const options={capture:true,signal:s.headerAbort.signal};
 header.addEventListener("dblclick",e=>{if(e.target.closest("button,a")||app.element.classList.contains("ccs-locked"))return;e.preventDefault();e.stopImmediatePropagation();minimize(app,s);},options);
 // Rebuilt native headers can lose their original delegated close action.
 // Keep the intentional lock behavior, but close through the live app otherwise.
 header.addEventListener("click",e=>{
  const control=e.target.closest('button[data-action="close"],a[data-action="close"],.header-control.close,.header-button.close,button.close,button[aria-label="Close"]')??e.target.closest(".fa-xmark,.fa-times")?.closest("button,a");
  if(!control||!header.contains(control)||current!==app)return;
  e.preventDefault();e.stopImmediatePropagation();
  if(app.element.classList.contains("ccs-locked"))return;
  Promise.resolve(app.close()).catch(error=>console.warn(ID,"Chat close failed",error));
 },options);
 }
 }
 if(!el.querySelector(":scope > .ccs-chat-resize")){
 const grip=document.createElement("div");grip.className="ccs-chat-resize";grip.title="Resize window";el.append(grip);
 grip.addEventListener("pointerdown",e=>{if(e.button!==0||s.collapsed||isExternalChat(el)||el.classList.contains("ccs-locked"))return;e.preventDefault();e.stopPropagation();const p=rect(el),x=e.clientX,y=e.clientY;grip.setPointerCapture(e.pointerId);
 const move=e=>{if(el.classList.contains("ccs-locked"))return;geometry=fit({...p,width:Math.max(280,Math.min(innerWidth-p.left,p.width+e.clientX-x)),height:Math.max(350,Math.min(innerHeight-p.top,p.height+e.clientY-y))});s.changing=true;try{app.setPosition(geometry);}finally{s.changing=false;}constrainChat(app,s);persist();};
 grip.addEventListener("pointermove",move);grip.addEventListener("lostpointercapture",()=>{grip.removeEventListener("pointermove",move);remember(app,s);},{once:true});
 });
 }
 if(!s.ready){
  const stored=geometry??game.settings.get(ID,"chatGeometry");geometry=fit(stored?.width&&stored.height>=350?stored:{width:440,height:Math.min(680,innerHeight-100),left:innerWidth-500,top:80});if(!external)app.setPosition(geometry);s.ready=true;
  s.positionListener=()=>remember(app,s);app.addEventListener("position",s.positionListener);
  app.addEventListener("close",()=>{stopObserving(s);s.headerAbort?.abort();app.removeEventListener?.("position",s.positionListener);states.delete(app);if(current===app){persist();current=null;restoreSidebar();}},{once:true});
 }else if(!external&&geometry&&!s.collapsed&&(rootChanged||Math.abs(rect(el).height-geometry.height)>2)){s.changing=true;try{app.setPosition(fit(geometry));}finally{s.changing=false;}}
 observeChat(app,s);
 constrainChat(app,s);
 registerWindow(el,null,{app,restore:false,raise:false});
 installNorthwestResize(el,{minWidth:280,minHeight:350,apply:p=>{if(s.collapsed||isExternalChat(el)||el.classList.contains("ccs-locked"))return;geometry=fit(p);s.changing=true;try{app.setPosition(geometry);}finally{s.changing=false;}constrainChat(app,s);},finish:()=>{remember(app,s);persist();}});
 return s;
}
async function openChat(){
 if(!enabled())return ui.chat.renderPopout();
 if(opening)return opening;
 opening=(async()=>{const existing=liveChat(),rendered=existing??await ui.chat.renderPopout(),app=liveChat()??rendered;if(!attachedChat(app))throw Error("Native chat popout unavailable.");const s=adoptChat(app);if(s?.collapsed)minimize(app,s);if(!isExternalChat(app.element))app.bringToFront?.();raiseWindow(app.element);if(game.settings.get(ID,"floatingSidebar"))ui.sidebar.collapse();return app;})().catch(e=>{console.error(ID,e);restoreSidebar();ui.notifications.error("Floating chat could not open.");}).finally(()=>opening=null);
 return opening;
}
async function toggleChat(){reconcileChat();if(current?.rendered&&current.element?.isConnected){const s=states.get(current);if(isExternalChat(current.element)){raiseWindow(current.element);return;}if(s?.collapsed){minimize(current,s);raiseWindow(current.element);return;}remember(current,s);await current.close();return;}return openChat();}
Hooks.once("init",()=>{
 game.settings.register(ID,"chatTextScale",{name:"Chat message text scale",hint:"Scale chat message text without resizing the chat window.",scope:"client",config:true,type:Number,range:{min:.65,max:1.5,step:.05},default:1,onChange:v=>current?.element?.style.setProperty("--ts-chat-text-scale",String(v))});
 game.settings.register(ID,"chatGeometry",{scope:"client",config:false,type:Object,default:{}});
 game.settings.register(ID,"floatingChat",{name:"System chat",hint:"Use the holographic chat window. Uncheck to use native Foundry chat.",scope:"client",config:true,type:Boolean,default:true,onChange:async v=>{if(v)await openChat();else{
 const app=liveChat();stopObserving(states.get(current));
 if(app){const s=states.get(app);if(s){remember(app,s);stopObserving(s);s.headerAbort?.abort();s.header=null;}
  // Remove custom restrictions before closing even if the native render flag is stale.
  const el=app.element;el.classList.remove("ccs-floating-chat","ccs-chat-collapsed","ccs-locked","ccs-chat-external");
  for(const control of el.querySelectorAll(".ccs-chat-minimize,.ccs-chat-resize,.window-header .ccs-lock,.window-header .ccs-nw-resize"))control.remove();
  const title=el.querySelector(".window-title");if(title&&title.textContent==="◆ CHAT")title.textContent=app.title;
  for(const key of ["--ts-chat-width","--ts-chat-height","--ts-chat-left","--ts-chat-top","--ts-chat-text-scale"])el.style.removeProperty(key);
  try{await app.close({animate:false});}catch(error){console.warn(ID,"Native chat close failed",error);}
 }
 restoreSidebar();
}}});
 game.keybindings.register(ID,"chat",{name:"Toggle floating chat",editable:[{key:"KeyH",modifiers:["Alt"]}],onDown:()=>{if(!enabled())return false;toggleChat();return true;}});
});
Hooks.once("ready",()=>{
 const m=game.modules.get(ID);m.api??={};m.api.openChat=openChat;if(enabled())openChat();
 window.addEventListener("focus",queueReconcile);
 document.addEventListener("visibilitychange",()=>{if(!document.hidden)queueReconcile();});
 // Only watch direct application mount/unmount, not chat messages or editor mutations.
 const observer=new MutationObserver(queueReconcile);observer.observe(document.body,{childList:true});
});
function chatRendered(app){if(!isChatPopout(app)&&app!==current)return;lastChatRender=app;queueReconcile();}
Hooks.on("renderApplicationV2",chatRendered);
Hooks.on("renderChatPopout",chatRendered);
Hooks.on("renderSidebar",queueReconcile);
Hooks.on("ccsWindowDocumentChanged",root=>{if(root===current?.element){const s=states.get(current);if(s){if(isExternalChat(root)){s.collapsed=false;root.classList.remove("ccs-chat-collapsed");updateButton(root,s);}constrainChat(current,s);}queueReconcile();}});

Hooks.on("ccsCaptureLayout",snapshot=>{
 if(current?.element?.isConnected&&current.element.ownerDocument===document&&!current.element.classList.contains("ccs-locked")){const p=rect(current.element),s=states.get(current);geometry=s?.collapsed?{...geometry,left:p.left,top:p.top}:p;}
 snapshot.chat=foundry.utils.deepClone(geometry??game.settings.get(ID,"chatGeometry"));
});
Hooks.on("ccsApplyLayout",snapshot=>{
 if(!snapshot.chat?.width)return;
 clearTimeout(timer);geometry=fit(snapshot.chat);
 if(current?.element?.isConnected){const s=states.get(current);if(s){s.changing=true;s.collapsed=false;current.element.classList.remove("ccs-chat-collapsed");updateButton(current.element,s);}if(!isExternalChat(current.element))current.setPosition(geometry);if(s){s.changing=false;constrainChat(current,s);}}
 persist();
});

Hooks.on("ccsBeforeNativeLock",(app,key,locked)=>{
 if(key!=="chat"||!locked||app.element?.ownerDocument!==document)return;
 const state=states.get(app);if(!state?.ready)return;
 if(!state.collapsed&&rect(app.element).height>=350)geometry=rect(app.element);
 persist();
});
Hooks.on("ccsAfterNativeLock",(app,key,locked)=>{
 if(key!=="chat")return;const s=states.get(app);if(!s)return;
 if(locked){constrainChat(app,s);persist();}
 else{constrainChat(app,s);if(geometry&&app.element?.ownerDocument===document&&!s.collapsed){s.changing=true;try{app.setPosition(geometry);}finally{s.changing=false;}}}
});

const detachedChat=watchDetachedChat({
 root:()=>current?.element?.isConnected&&isExternalChat(current.element)&&enabled()?current.element:null,
 messages:()=>game.messages,
 render:message=>foundry.applications.sidebar.tabs.ChatLog.renderMessage(message)
});
Hooks.on("createChatMessage",message=>detachedChat.queue(message));
Hooks.on("updateChatMessage",message=>detachedChat.queue(message,true));
Hooks.on("deleteChatMessage",message=>detachedChat.remove(message));
Hooks.on("diceSoNiceRollComplete",id=>detachedChat.queue(game.messages.get(id),true));
