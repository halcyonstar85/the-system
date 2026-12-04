const ID="compact-character-sheet";
let opening=null, current=null;
function enabled(){return game.settings.get(ID,"floatingChat");}
function styleChat(app){
 const el=app?.element;if(!el?.classList)return;
 el.classList.add("ccs-floating-chat");
 const header=el.querySelector(".window-header");
 if(header){const title=header.querySelector(".window-title");if(title)title.textContent="◆ CHAT";
 if(!header.querySelector(".ccs-chat-minimize")){const b=document.createElement("button");b.type="button";b.className="ccs-chat-minimize header-control";b.title="Minimize / restore";b.setAttribute("aria-label",b.title);b.innerHTML='<i class="fas fa-minus"></i>';b.addEventListener("click",e=>{e.stopPropagation();if(el.classList.contains("ccs-chat-collapsed")){el.classList.remove("ccs-chat-collapsed");app.maximize?.();}else{el.classList.add("ccs-chat-collapsed");app.minimize?.();}});header.append(b);}
 }
}
async function openChat(){
 if(opening)return opening;
 opening=(async()=>{
 const app=ui.sidebar?.popouts?.chat??await ui.chat.renderPopout();
 if(!app?.element)throw Error("Could not open native chat popout.");
 const first=current!==app;current=app;styleChat(app);
 if(first){const width=Math.min(380,innerWidth-20),height=Math.min(560,innerHeight-100);app.setPosition({width,height,left:Math.max(10,innerWidth-width-75),top:Math.max(10,innerHeight-height-100)});}
 app.element.classList.remove("ccs-chat-collapsed");await app.maximize?.();app.bringToFront?.();
 ui.sidebar.collapse();
 return app;
 })().catch(e=>{console.error(ID,e);ui.notifications.error("Floating chat could not open; native chat remains available.");ui.sidebar?.expand();}).finally(()=>opening=null);
 return opening;
}
async function toggleChat(){const app=ui.sidebar?.popouts?.chat;if(app?.rendered){await app.close();return;}return openChat();}
function syncSidebar(){if(!enabled())return;const app=ui.sidebar?.popouts?.chat;if(app?.rendered){styleChat(app);if(ui.sidebar.tabGroups?.primary==="chat")ui.sidebar.collapse();}}
Hooks.once("init",()=>{
 game.settings.register(ID,"floatingChat",{name:"Floating chat window",hint:"Open chat in a movable window instead of the sidebar.",scope:"client",config:true,type:Boolean,default:true,onChange:async value=>{if(value)await openChat();else{const app=ui.sidebar?.popouts?.chat;if(app?.element?.classList.contains("ccs-floating-chat"))await app.close();ui.sidebar?.expand();}}});
 game.keybindings.register(ID,"chat",{name:"Toggle floating chat",editable:[{key:"KeyH",modifiers:["Alt"]}],onDown:()=>{if(!enabled())return false;toggleChat();return true;}});
});
Hooks.once("ready",()=>{const m=game.modules.get(ID);m.api??={};m.api.openChat=openChat;if(enabled())openChat();});
Hooks.on("renderApplicationV2",app=>{if(!game.ready||!enabled())return;if(app===ui.sidebar?.popouts?.chat||app instanceof foundry.applications.sidebar.tabs.ChatLog&&app.isPopout){styleChat(app);}});
Hooks.on("renderSidebar",syncSidebar);
Hooks.on("changeSidebarTab",()=>{if(enabled()&&ui.sidebar.tabGroups?.primary==="chat"){if(!ui.sidebar.popouts?.chat?.rendered)openChat();else syncSidebar();}});
