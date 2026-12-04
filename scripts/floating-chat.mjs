const ID="compact-character-sheet";
let opening=null,current=null;
const states=new WeakMap();
function enabled(){return game.settings.get(ID,"floatingChat");}
function clampPosition(p){
 const width=Math.min(Math.max(300,Number(p.width)||380),innerWidth-12);
 const height=Math.min(Math.max(240,Number(p.height)||560),innerHeight-12);
 return {width,height,left:Math.max(0,Math.min(innerWidth-width,Number(p.left)||0)),top:Math.max(0,Math.min(innerHeight-height,Number(p.top)||0))};
}
function measure(el){const r=el.getBoundingClientRect();return {left:r.left,top:r.top,width:r.width,height:r.height};}
function save(app,state){
 if(!state.initialized||!app.element?.isConnected)return;
 const rect=measure(app.element);
 if(state.collapsed){state.geometry={...state.geometry,left:rect.left,top:rect.top};}
 else if(rect.width>0&&rect.height>60)state.geometry=rect;
 clearTimeout(state.timer);
 state.timer=setTimeout(()=>game.settings.set(ID,"chatGeometry",state.geometry).catch(console.error),250);
}
function toggleMinimize(app,state){
 const el=app.element;
 if(!state.collapsed){
 state.geometry=measure(el);state.collapsed=true;
 el.classList.add("ccs-chat-collapsed");
 }else{
 const r=measure(el);state.collapsed=false;
 el.classList.remove("ccs-chat-collapsed");
 app.setPosition(clampPosition({...state.geometry,left:r.left,top:r.top}));
 }
 const b=el.querySelector(".ccs-chat-minimize");
 if(b){b.title=state.collapsed?"Restore":"Minimize";b.setAttribute("aria-label",b.title);b.innerHTML='<i class="fas fa-'+(state.collapsed?"window-maximize":"minus")+'"></i>';}
 save(app,state);
}
function styleChat(app){
 const el=app?.element;if(!el?.classList)return;
 el.classList.add("ccs-floating-chat");
 let state=states.get(app);
 if(!state){state={collapsed:false,initialized:false,geometry:null};states.set(app,state);}
 const header=el.querySelector(".window-header");
 if(header){
 const title=header.querySelector(".window-title");if(title)title.textContent="◆ CHAT";
 if(!header.querySelector(".ccs-chat-minimize")){
 const b=document.createElement("button");b.type="button";b.className="ccs-chat-minimize header-control";b.title=state.collapsed?"Restore":"Minimize";b.setAttribute("aria-label",b.title);b.innerHTML='<i class="fas fa-'+(state.collapsed?"window-maximize":"minus")+'"></i>';
 b.addEventListener("pointerdown",e=>e.stopPropagation());b.addEventListener("click",e=>{e.preventDefault();e.stopPropagation();toggleMinimize(app,state);});
 const close=header.querySelector('[data-action="close"]');if(close)header.insertBefore(b,close);else header.append(b);
 }
 }
 el.classList.toggle("ccs-chat-collapsed",state.collapsed);
 if(state.el!==el){
 state.observer?.disconnect();state.el=el;
 state.observer=new ResizeObserver(()=>{if(!state.collapsed)save(app,state);});
 state.observer.observe(el);
 el.addEventListener("pointerup",()=>save(app,state));
 el.addEventListener("lostpointercapture",()=>save(app,state),true);
 }
 return state;
}
async function openChat(){
 if(opening)return opening;
 opening=(async()=>{
 const app=ui.sidebar?.popouts?.chat??await ui.chat.renderPopout();
 if(!app?.element)throw Error("Could not open native chat popout.");
 current=app;const state=styleChat(app);
 if(!state.initialized){
 const stored=game.settings.get(ID,"chatGeometry"),width=Math.min(380,innerWidth-20),height=Math.min(560,innerHeight-100);
 state.geometry=clampPosition(stored?.width?stored:{width,height,left:innerWidth-width-75,top:innerHeight-height-100});
 app.setPosition(state.geometry);state.initialized=true;
 }
 if(state.collapsed)toggleMinimize(app,state);
 app.bringToFront?.();ui.sidebar.collapse();return app;
 })().catch(e=>{console.error(ID,e);ui.notifications.error("Floating chat could not open; native chat remains available.");ui.sidebar?.expand();}).finally(()=>opening=null);
 return opening;
}
async function toggleChat(){const app=ui.sidebar?.popouts?.chat??current;if(app?.rendered){const state=states.get(app);if(state?.collapsed){toggleMinimize(app,state);return;}if(state)save(app,state);await app.close();return;}return openChat();}
function syncSidebar(){if(!enabled())return;const app=ui.sidebar?.popouts?.chat;if(app?.rendered){styleChat(app);if(ui.sidebar.tabGroups?.primary==="chat")ui.sidebar.collapse();}}
Hooks.once("init",()=>{
 game.settings.register(ID,"chatGeometry",{scope:"client",config:false,type:Object,default:{}});
 game.settings.register(ID,"floatingChat",{name:"Floating chat window",hint:"Open chat in a movable window instead of the sidebar.",scope:"client",config:true,type:Boolean,default:true,onChange:async value=>{if(value)await openChat();else{const app=ui.sidebar?.popouts?.chat;if(app?.element?.classList.contains("ccs-floating-chat"))await app.close();ui.sidebar?.expand();}}});
 game.keybindings.register(ID,"chat",{name:"Toggle floating chat",editable:[{key:"KeyH",modifiers:["Alt"]}],onDown:()=>{if(!enabled())return false;toggleChat();return true;}});
});
Hooks.once("ready",()=>{const m=game.modules.get(ID);m.api??={};m.api.openChat=openChat;if(enabled())openChat();});
Hooks.on("renderApplicationV2",app=>{if(!game.ready||!enabled())return;if(app===ui.sidebar?.popouts?.chat||app instanceof foundry.applications.sidebar.tabs.ChatLog&&app.isPopout){const state=styleChat(app);if(state?.initialized&&!state.collapsed&&state.geometry){app.setPosition(clampPosition(state.geometry));}}});
Hooks.on("closeApplicationV2",app=>{const state=states.get(app);if(!state)return;state.observer?.disconnect();clearTimeout(state.timer);if(state.geometry)game.settings.set(ID,"chatGeometry",state.geometry).catch(console.error);states.delete(app);if(current===app)current=null;});
Hooks.on("renderSidebar",syncSidebar);
Hooks.on("changeSidebarTab",()=>{if(enabled()&&ui.sidebar.tabGroups?.primary==="chat"){if(!ui.sidebar.popouts?.chat?.rendered)openChat();else syncSidebar();}});
