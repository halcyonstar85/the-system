import {raiseWindow} from "./window-manager.mjs";
import {installNativeLock,orderWindowHeader} from "./window-lock.mjs";
const ID="the-system";
let current=null,opening=null,geometry=null,timer=null;
const states=new WeakMap();
function enabled(){return game.settings.get(ID,"floatingChat");}
function rect(el){const r=el.getBoundingClientRect();return {left:r.left,top:r.top,width:r.width,height:r.height};}
function fit(p){const width=Math.min(innerWidth-8,Math.max(280,Number(p.width)||380)),height=Math.min(innerHeight-8,Math.max(230,Number(p.height)||560));return {width,height,left:Math.max(0,Math.min(innerWidth-width,Number(p.left)||0)),top:Math.max(0,Math.min(innerHeight-height,Number(p.top)||0))};}
function persist(){clearTimeout(timer);if(geometry)timer=setTimeout(()=>game.settings.set(ID,"chatGeometry",{...geometry}).catch(console.error),200);}
function remember(app,s){if(!s.ready||s.changing||!app.element?.isConnected)return;if(app.element.classList.contains("ccs-locked")&&!s.collapsed){constrainChat(app,s);return;}const p=rect(app.element);if(s.collapsed)geometry={...geometry,left:p.left,top:p.top};else if(p.height>60&&p.width>0)geometry=p;persist();}
function restoreSidebar(){if(game.settings.get(ID,"floatingSidebar"))return;ui.chat?.activate();ui.sidebar?.expand();}
function minimize(app,s){
 const el=app.element;s.changing=true;
 if(!s.collapsed){geometry=rect(el);s.collapsed=true;el.classList.add("ccs-chat-collapsed");}
 else{const p=rect(el);s.collapsed=false;el.classList.remove("ccs-chat-collapsed");app.setPosition(fit({...geometry,left:p.left,top:p.top}));}
 s.changing=false;updateButton(el,s);constrainChat(app,s);remember(app,s);
}
function updateButton(el,s){const b=el.querySelector(".ccs-chat-minimize");if(!b)return;b.title=s.collapsed?"Restore":"Minimize";b.setAttribute("aria-label",b.title);b.innerHTML='<i class="fas fa-'+(s.collapsed?"window-maximize":"minus")+'"></i>';}
function constrainChat(app,s){
 const el=app.element;if(!el?.isConnected||s.changing)return;
 const locked=el.classList.contains("ccs-locked"),p=geometry;
 if(locked&&p?.width&&!s.collapsed){el.style.setProperty("--ts-chat-width",p.width+"px");el.style.setProperty("--ts-chat-height",p.height+"px");}
 else{el.style.removeProperty("--ts-chat-width");el.style.removeProperty("--ts-chat-height");}
}
function decorate(app){
 const el=app.element;if(!el?.isConnected)return;
 let s=states.get(app);if(!s){s={ready:false,collapsed:false,changing:false};states.set(app,s);}
 el.classList.add("ccs-floating-chat");el.classList.toggle("ccs-chat-collapsed",s.collapsed);el.style.setProperty("--ts-chat-text-scale",String(game.settings.get(ID,"chatTextScale")||1));
 const header=el.querySelector(".window-header");if(header){installNativeLock(app,"chat");
 const title=header.querySelector(".window-title");if(title)title.textContent="◆ CHAT";
 if(!header.querySelector(".ccs-chat-minimize")){
 const b=document.createElement("button");b.type="button";b.className="ccs-chat-minimize header-control";b.addEventListener("pointerdown",e=>e.stopPropagation());b.addEventListener("click",e=>{e.preventDefault();e.stopPropagation();minimize(app,s);});header.append(b);
 }
 updateButton(el,s);orderWindowHeader(header);
 if(s.header!==header){s.header=header;header.addEventListener("dblclick",e=>{if(e.target.closest("button"))return;e.preventDefault();e.stopImmediatePropagation();minimize(app,s);},true);}
 }
 if(!el.querySelector(":scope > .ccs-chat-resize")){
 const grip=document.createElement("div");grip.className="ccs-chat-resize";grip.title="Resize window";el.append(grip);
 grip.addEventListener("pointerdown",e=>{if(e.button!==0||s.collapsed)return;e.preventDefault();e.stopPropagation();const p=rect(el),x=e.clientX,y=e.clientY;grip.setPointerCapture(e.pointerId);
 const move=e=>{app.setPosition(fit({...p,width:Math.max(280,Math.min(innerWidth-p.left,p.width+e.clientX-x)),height:Math.max(230,Math.min(innerHeight-p.top,p.height+e.clientY-y))}));remember(app,s);};
 grip.addEventListener("pointermove",move);grip.addEventListener("lostpointercapture",()=>{grip.removeEventListener("pointermove",move);remember(app,s);},{once:true});
 });
 }
 if(!s.ready){const stored=geometry??game.settings.get(ID,"chatGeometry");geometry=fit(stored?.width?stored:{width:380,height:560,left:innerWidth-455,top:innerHeight-660});app.setPosition(geometry);s.ready=true;app.addEventListener("position",()=>remember(app,s));app.addEventListener("close",()=>{persist();s.lockObserver?.disconnect();states.delete(app);if(current===app){current=null;restoreSidebar();}},{once:true});}
 if(s.lockObserverElement!==el){s.lockObserver?.disconnect();s.lockObserverElement=el;s.lockObserver=new MutationObserver(()=>constrainChat(app,s));s.lockObserver.observe(el,{attributes:true,attributeFilter:["class"]});}
 constrainChat(app,s);
 return s;
}
async function openChat(){
 if(!enabled())return ui.chat.renderPopout();
 if(opening)return opening;
 opening=(async()=>{const app=ui.sidebar?.popouts?.chat??await ui.chat.renderPopout();if(!app?.element)throw Error("Native chat popout unavailable.");current=app;const s=decorate(app);if(s?.collapsed)minimize(app,s);app.bringToFront?.();raiseWindow(app.element);if(game.settings.get(ID,"floatingSidebar"))ui.sidebar.collapse();return app;})().catch(e=>{console.error(ID,e);restoreSidebar();ui.notifications.error("Floating chat could not open.");}).finally(()=>opening=null);
 return opening;
}
async function toggleChat(){if(current?.rendered){const s=states.get(current);if(s?.collapsed){minimize(current,s);raiseWindow(current.element);return;}remember(current,s);await current.close();return;}return openChat();}
Hooks.once("init",()=>{
 game.settings.register(ID,"chatTextScale",{name:"Chat message text scale",hint:"Scale chat message text without resizing the chat window.",scope:"client",config:true,type:Number,range:{min:.65,max:1.5,step:.05},default:1,onChange:v=>current?.element?.style.setProperty("--ts-chat-text-scale",String(v))});
 game.settings.register(ID,"chatGeometry",{scope:"client",config:false,type:Object,default:{}});
 game.settings.register(ID,"floatingChat",{name:"System chat",hint:"Use the holographic chat window. Uncheck to use native Foundry chat.",scope:"client",config:true,type:Boolean,default:true,onChange:async v=>{if(v)await openChat();else if(current?.rendered)await current.close();else restoreSidebar();}});
 game.keybindings.register(ID,"chat",{name:"Toggle floating chat",editable:[{key:"KeyH",modifiers:["Alt"]}],onDown:()=>{if(!enabled())return false;toggleChat();return true;}});
});
Hooks.once("ready",()=>{const m=game.modules.get(ID);m.api??={};m.api.openChat=openChat;if(enabled())openChat();});
Hooks.on("renderApplicationV2",app=>{if(!game.ready||!enabled())return;if(app===current)decorate(app);});

Hooks.on("ccsCaptureLayout",snapshot=>{
 if(current?.element?.isConnected){const p=rect(current.element),s=states.get(current);geometry=s?.collapsed?{...geometry,left:p.left,top:p.top}:p;}
 snapshot.chat=foundry.utils.deepClone(geometry??game.settings.get(ID,"chatGeometry"));
});
Hooks.on("ccsApplyLayout",snapshot=>{
 if(!snapshot.chat?.width)return;
 clearTimeout(timer);geometry=fit(snapshot.chat);
 if(current?.element?.isConnected){const s=states.get(current);if(s){s.changing=true;s.collapsed=false;current.element.classList.remove("ccs-chat-collapsed");updateButton(current.element,s);}current.setPosition(geometry);if(s){s.changing=false;constrainChat(current,s);}}
 persist();
});
