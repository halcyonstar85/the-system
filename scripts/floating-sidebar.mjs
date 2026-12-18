import {syncMuncher} from "./ddb-compat.mjs";
import {raiseWindow,installNorthwestResize} from "./window-manager.mjs";
import {installNativeLock,orderWindowHeader} from "./window-lock.mjs";
import {installScaleGrip} from "./hud-scale.mjs";
const ID="compact-character-sheet";
let toolbar,layout={},timer,active=false,draggingToolbar=false;
const panels=new Map(),pending=new Set();
const definitions={chat:["Chat","comments"],combat:["Combat","swords"],scenes:["Scenes","map"],actors:["Actors","users"],items:["Items","suitcase"],journal:["Journals","book-open"],tables:["Roll Tables","dice-d20"],playlists:["Playlists","music"],compendium:["Compendiums","books"],settings:["Settings","gear"],cards:["Cards","cards"],macros:["Macros","code"]};
const save=()=>{clearTimeout(timer);timer=setTimeout(()=>game.settings.set(ID,"sidebarLayout",foundry.utils.deepClone(layout)).catch(console.error),200);};
const rect=e=>{const r=e.getBoundingClientRect();return {left:r.left,top:r.top,width:r.width,height:r.height};};
function fit(p){const width=Math.min(innerWidth-8,Math.max(240,p.width||340)),height=Math.min(innerHeight-8,Math.max(180,p.height||480));return {width,height,left:Math.max(0,Math.min(innerWidth-width,p.left??30)),top:Math.max(0,Math.min(innerHeight-height,p.top??90))};}
function available(){
 const nav=ui.sidebar?.element;
 const tabs=[...nav?.querySelectorAll("[data-tab]")??[]].filter(e=>e.closest("nav")||e.getAttribute("role")==="tab");
 const keys=[...new Set(tabs.map(e=>e.dataset.tab))];
 return (keys.length?keys:Object.keys(definitions)).filter(k=>typeof ui[k]?.renderPopout==="function").map(k=>{
 const node=tabs.find(e=>e.dataset.tab===k);
 const [name,ico]=definitions[k]??[node?.title||k,"folder"];
 return {k,name,ico};
 });
}
function button(name,ico,action){const b=document.createElement("button");b.type="button";b.title=name;b.setAttribute("aria-label",name);b.innerHTML='<i class="fas fa-'+ico+'"></i>';b.addEventListener("click",action);return b;}
function paintButtons(){if(!toolbar)return;const body=toolbar.querySelector(".ccs-launcher-buttons");body.replaceChildren();for(const {k,name,ico} of available()){const b=button(name,ico,()=>toggle(k));b.dataset.tabKey=k;b.classList.toggle("selected",!!ui.sidebar.popouts[k]?.rendered);body.append(b);}}
// Fitting the current viewport must never overwrite the user's preferred coordinates.
function placeToolbar(){
 if(!toolbar?.isConnected||draggingToolbar||toolbar.classList.contains("ccs-hud-scaling"))return;
 const {left,top,scale}=layout.toolbar;
 toolbar.style.zoom=String(scale);
 const {width,height}=rect(toolbar);
 toolbar.style.left=Math.max(0,Math.min(innerWidth-width,left))/scale+"px";
 toolbar.style.top=Math.max(0,Math.min(innerHeight-height,top))/scale+"px";
}
function saveToolbar(changes){
 layout.toolbar={...layout.toolbar,...changes};
 placeToolbar();
 save();
}
function build(){
 if(toolbar?.isConnected)return;
 toolbar=document.createElement("section");toolbar.className="ccs-launcher";toolbar.classList.toggle("vertical",!!layout.toolbar?.vertical);
 const stored=layout.toolbar??{};
 layout.toolbar={...stored,left:stored.left??Math.max(8,innerWidth-520),top:stored.top??75,scale:Math.max(.55,Math.min(2.2,Number(stored.scale)||1))};
 const grip=document.createElement("div");grip.className="ccs-launcher-grip";grip.title="Move toolbar";grip.innerHTML='<i class="fas fa-grip"></i>';
 const body=document.createElement("div");body.className="ccs-launcher-buttons";
 toolbar.append(grip,body,button("Change orientation","arrows-rotate",()=>{toolbar.classList.toggle("vertical");saveToolbar({vertical:toolbar.classList.contains("vertical")});}));
 const lock=button("Lock toolbar","lock-open",()=>{toolbar.classList.toggle("ccs-locked");lock.innerHTML='<i class="fas fa-'+(toolbar.classList.contains("ccs-locked")?"lock":"lock-open")+'"></i>';saveToolbar({locked:toolbar.classList.contains("ccs-locked")});});lock.classList.add("ccs-lock");toolbar.classList.toggle("ccs-locked",!!layout.toolbar?.locked);lock.innerHTML='<i class="fas fa-'+(layout.toolbar?.locked?"lock":"lock-open")+'"></i>';toolbar.prepend(lock);const resize=document.createElement("span");resize.className="ccs-toolbar-scale-grip";resize.title="Resize icons";toolbar.append(resize);installScaleGrip(toolbar,resize,()=>saveToolbar({scale:Number(toolbar.style.zoom)||1}));document.body.append(toolbar);paintButtons();placeToolbar();
 grip.addEventListener("pointerdown",e=>{if(e.button!==0||toolbar.classList.contains("ccs-locked"))return;e.preventDefault();const r=rect(toolbar),x=e.clientX-r.left,y=e.clientY-r.top;draggingToolbar=true;grip.setPointerCapture(e.pointerId);const move=e=>{toolbar.style.left=(e.clientX-x)/(Number(toolbar.style.zoom)||1)+"px";toolbar.style.top=(e.clientY-y)/(Number(toolbar.style.zoom)||1)+"px";};grip.addEventListener("pointermove",move);grip.addEventListener("lostpointercapture",()=>{grip.removeEventListener("pointermove",move);
 draggingToolbar=false;
 const {left,top,width,height}=rect(toolbar);
 if(left!==r.left||top!==r.top)saveToolbar({left:Math.max(0,Math.min(innerWidth-width,left)),top:Math.max(0,Math.min(innerHeight-height,top))});
 else placeToolbar();},{once:true});});
}
function track(k,app){
 const el=app.element;if(!el?.isConnected)return;
 if(k==="compendium")syncMuncher(app);
 let s=panels.get(k);
 if(s?.app===app){if(k!=="chat")el.classList.add("ccs-sidebar-panel");return;}
 s={app,collapsed:false,ready:false};panels.set(k,s);
 if(k==="chat"){paintButtons();return;}
 el.classList.add("ccs-sidebar-panel");
 const header=el.querySelector(".window-header");
 const remember=()=>{if(!s.ready||!el.isConnected)return;const p=rect(el);if(s.collapsed){layout[k]={...layout[k],left:p.left,top:p.top};save();}else if(p.height>60){layout[k]=p;save();}};
 const minimize=()=>{if(!s.collapsed){remember();s.collapsed=true;el.classList.add("ccs-panel-collapsed");}else{s.collapsed=false;el.classList.remove("ccs-panel-collapsed");app.setPosition(fit({...layout[k],left:rect(el).left,top:rect(el).top}));}b.innerHTML='<i class="fas fa-'+(s.collapsed?"window-maximize":"minus")+'"></i>';b.title=s.collapsed?"Restore":"Minimize";};
 const b=button("Minimize","minus",minimize);b.className="ccs-panel-minimize header-control";b.addEventListener("pointerdown",e=>e.stopPropagation());
 if(header){installNativeLock(app,"sidebar:"+k);header.append(b);orderWindowHeader(header);header.addEventListener("dblclick",e=>{if(e.target.closest("button"))return;e.stopImmediatePropagation();e.preventDefault();minimize();},true);}
 const grip=document.createElement("div");grip.className="ccs-panel-resize";el.append(grip);
 grip.addEventListener("pointerdown",e=>{if(e.button!==0||s.collapsed)return;e.preventDefault();e.stopPropagation();const p=rect(el),x=e.clientX,y=e.clientY;grip.setPointerCapture(e.pointerId);const move=e=>{app.setPosition(fit({...p,width:Math.min(innerWidth-p.left,p.width+e.clientX-x),height:Math.min(innerHeight-p.top,p.height+e.clientY-y)}));remember();};grip.addEventListener("pointermove",move);grip.addEventListener("lostpointercapture",()=>{grip.removeEventListener("pointermove",move);remember();},{once:true});});
 app.setPosition(fit(layout[k]??{width:340,height:480,left:Math.max(8,innerWidth-370),top:120}));s.ready=true;app.addEventListener("position",remember);
 installNorthwestResize(el,{minWidth:240,minHeight:180,apply:p=>{if(!s.collapsed&&!el.classList.contains("ccs-locked"))app.setPosition(fit(p));},finish:remember});
 app.addEventListener("close",()=>{panels.delete(k);paintButtons();},{once:true});paintButtons();
}
async function toggle(k){
 if(pending.has(k))return;pending.add(k);
 try{const existing=ui.sidebar.popouts[k];if(existing?.rendered){await existing.close();panels.delete(k);}
 else{const app=k==="chat"&&game.modules.get(ID).api?.openChat?await game.modules.get(ID).api.openChat():await ui[k].renderPopout();if(app){track(k,app);raiseWindow(app.element);}}
 }catch(e){console.error(ID,e);ui.notifications.error("Could not open sidebar window.");}finally{pending.delete(k);paintButtons();}
}
async function apply(){
 active=game.settings.get(ID,"floatingSidebar");
 document.body.classList.toggle("ccs-sidebar-replaced",active);
 if(active){layout=game.settings.get(ID,"sidebarLayout")??{};ui.sidebar.collapse();build();if(!toolbar.querySelector(".ccs-launcher-buttons").children.length){document.body.classList.remove("ccs-sidebar-replaced");toolbar.remove();toolbar=null;active=false;ui.sidebar.expand();ui.notifications.warn("Floating sidebar tabs unavailable.");return;}for(const [k,app] of Object.entries(ui.sidebar.popouts))if(app?.rendered)track(k,app);}
 else{draggingToolbar=false;toolbar?.remove();toolbar=null;for(const [k,s] of [...panels]){if(k==="chat")continue;try{await s.app.close();}catch(e){console.error(ID,e);}}panels.clear();ui.sidebar.expand();}
}
Hooks.once("init",()=>{
 game.settings.register(ID,"sidebarLayout",{scope:"client",config:false,type:Object,default:{}});
 game.settings.register(ID,"floatingSidebar",{name:"Floating sidebar",hint:"Use independent holographic sidebar windows. Uncheck to restore the original Foundry sidebar.",scope:"client",config:true,type:Boolean,default:true,onChange:apply});
});
Hooks.once("ready",()=>{apply();window.addEventListener("resize",placeToolbar);});
Hooks.on("renderApplicationV2",app=>{if(!active)return;for(const [k,p] of Object.entries(ui.sidebar.popouts))if(p===app){track(k,p);break;}});
Hooks.on("closeApplicationV2",app=>{if(!active)return;for(const [k,s] of panels)if(s.app===app)panels.delete(k);queueMicrotask(paintButtons);});
Hooks.on("renderSidebar",()=>{if(active)paintButtons();});

Hooks.on("ccsCaptureLayout",snapshot=>{
 for(const [k,s] of panels)if(k!=="chat"&&s.app.element?.isConnected&&!s.collapsed)layout[k]=rect(s.app.element);
 snapshot.sidebar=foundry.utils.deepClone(layout);
 if(toolbar?.isConnected){
  const {width,height}=rect(toolbar);
  Object.assign(snapshot.sidebar.toolbar,{width,height});
 }
});
Hooks.on("ccsApplyLayout",snapshot=>{
 if(!snapshot.sidebar)return;
 clearTimeout(timer);layout=foundry.utils.deepClone(snapshot.sidebar);
 if(toolbar?.isConnected){draggingToolbar=false;toolbar.remove();toolbar=null;}
 if(active)build();
 for(const [k,s] of panels)if(k!=="chat"&&layout[k]&&s.app.element?.isConnected){s.collapsed=false;s.app.element.classList.remove("ccs-panel-collapsed");const b=s.app.element.querySelector(".ccs-panel-minimize");if(b){b.innerHTML='<i class="fas fa-minus"></i>';b.title="Minimize";}s.app.setPosition(fit(layout[k]));}
 save();
});
