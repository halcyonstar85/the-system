import {installNativeLock,orderWindowHeader} from "./window-lock.mjs";
import {installScaleGrip} from "./hud-scale.mjs";
const ID="compact-character-sheet";
let toolbar,layout={},timer,active=false;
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
let buttonFrame=false;
function paintButtons(){
 if(!toolbar)return;
 const body=toolbar.querySelector(".ccs-launcher-buttons"),tabs=available();
 const signature=JSON.stringify(tabs);
 if(body.dataset.ccsTabs!==signature){
  body.replaceChildren();body.dataset.ccsTabs=signature;
  for(const {k,name,ico} of tabs){const b=button(name,ico,()=>toggle(k));b.dataset.tabKey=k;body.append(b);}
 }
 for(const b of body.children)b.classList.toggle("selected",!!ui.sidebar.popouts[b.dataset.tabKey]?.rendered);
}
function scheduleButtons(){if(buttonFrame||!active)return;buttonFrame=true;requestAnimationFrame(()=>{buttonFrame=false;paintButtons();});}
function updatePosition(){if(!toolbar)return;const r=rect(toolbar);const left=Math.max(0,Math.min(innerWidth-r.width,r.left)),top=Math.max(0,Math.min(innerHeight-r.height,r.top)),scale=Number(toolbar.style.zoom)||1;toolbar.style.left=left/scale+"px";toolbar.style.top=top/scale+"px";layout.toolbar={...layout.toolbar,left,top,scale,locked:toolbar.classList.contains("ccs-locked")};save();}
function build(){
 if(toolbar?.isConnected)return;
 toolbar=document.createElement("section");toolbar.className="ccs-launcher";toolbar.classList.toggle("vertical",!!layout.toolbar?.vertical);
 toolbar.style.zoom=String(Math.max(.55,Math.min(2.2,Number(layout.toolbar?.scale)||1)));toolbar.style.left=(layout.toolbar?.left??Math.max(8,innerWidth-520))/Number(toolbar.style.zoom)+"px";toolbar.style.top=(layout.toolbar?.top??75)/Number(toolbar.style.zoom)+"px";
 const grip=document.createElement("div");grip.className="ccs-launcher-grip";grip.title="Move toolbar";grip.innerHTML='<i class="fas fa-grip"></i>';
 const body=document.createElement("div");body.className="ccs-launcher-buttons";
 toolbar.append(grip,body,button("Change orientation","arrows-rotate",()=>{toolbar.classList.toggle("vertical");layout.toolbar={...layout.toolbar,vertical:toolbar.classList.contains("vertical")};updatePosition();}));
 const lock=button("Lock toolbar","lock-open",()=>{toolbar.classList.toggle("ccs-locked");lock.innerHTML='<i class="fas fa-'+(toolbar.classList.contains("ccs-locked")?"lock":"lock-open")+'"></i>';updatePosition();});lock.classList.add("ccs-lock");toolbar.classList.toggle("ccs-locked",!!layout.toolbar?.locked);lock.innerHTML='<i class="fas fa-'+(layout.toolbar?.locked?"lock":"lock-open")+'"></i>';toolbar.prepend(lock);const resize=document.createElement("span");resize.className="ccs-toolbar-scale-grip";resize.title="Resize icons";toolbar.append(resize);installScaleGrip(toolbar,resize,updatePosition);document.body.append(toolbar);paintButtons();updatePosition();
 grip.addEventListener("pointerdown",e=>{if(e.button!==0)return;e.preventDefault();const r=rect(toolbar),x=e.clientX-r.left,y=e.clientY-r.top;grip.setPointerCapture(e.pointerId);const move=e=>{toolbar.style.left=(e.clientX-x)/(Number(toolbar.style.zoom)||1)+"px";toolbar.style.top=(e.clientY-y)/(Number(toolbar.style.zoom)||1)+"px";};grip.addEventListener("pointermove",move);grip.addEventListener("lostpointercapture",()=>{grip.removeEventListener("pointermove",move);updatePosition();},{once:true});});
}
function track(k,app){
 const el=app.element;if(!el?.isConnected)return;
 let s=panels.get(k);
 if(s?.app===app){if(k!=="chat")el.classList.add("ccs-sidebar-panel");return;}
 s={app,collapsed:false,ready:false};panels.set(k,s);
 if(k==="chat"){paintButtons();return;}
 el.classList.add("ccs-sidebar-panel");
 const header=el.querySelector(".window-header");
 const remember=()=>{if(!s.ready||s.collapsed||!el.isConnected)return;const p=rect(el);if(p.height>60){layout[k]=p;save();}};
 const minimize=()=>{if(!s.collapsed){remember();s.collapsed=true;el.classList.add("ccs-panel-collapsed");}else{s.collapsed=false;el.classList.remove("ccs-panel-collapsed");app.setPosition(fit({...layout[k],left:rect(el).left,top:rect(el).top}));}b.innerHTML='<i class="fas fa-'+(s.collapsed?"window-maximize":"minus")+'"></i>';b.title=s.collapsed?"Restore":"Minimize";};
 const b=button("Minimize","minus",minimize);b.className="ccs-panel-minimize header-control";b.addEventListener("pointerdown",e=>e.stopPropagation());
 if(header){installNativeLock(app,"sidebar:"+k);header.append(b);orderWindowHeader(header);header.addEventListener("dblclick",e=>{if(e.target.closest("button"))return;e.stopImmediatePropagation();e.preventDefault();minimize();},true);}
 const grip=document.createElement("div");grip.className="ccs-panel-resize";el.append(grip);
 grip.addEventListener("pointerdown",e=>{if(e.button!==0||s.collapsed)return;e.preventDefault();e.stopPropagation();const p=rect(el),x=e.clientX,y=e.clientY;grip.setPointerCapture(e.pointerId);const move=e=>{app.setPosition(fit({...p,width:Math.min(innerWidth-p.left,p.width+e.clientX-x),height:Math.min(innerHeight-p.top,p.height+e.clientY-y)}));remember();};grip.addEventListener("pointermove",move);grip.addEventListener("lostpointercapture",()=>{grip.removeEventListener("pointermove",move);remember();},{once:true});});
 app.setPosition(fit(layout[k]??{width:340,height:480,left:Math.max(8,innerWidth-370),top:120}));s.ready=true;app.addEventListener("position",remember);
 app.addEventListener("close",()=>{panels.delete(k);paintButtons();},{once:true});paintButtons();
}
async function toggle(k){
 if(pending.has(k))return;pending.add(k);
 try{const existing=ui.sidebar.popouts[k];if(existing?.rendered){await existing.close();panels.delete(k);}
 else{const app=k==="chat"&&game.modules.get(ID).api?.openChat?await game.modules.get(ID).api.openChat():await ui[k].renderPopout();if(app)track(k,app);}
 }catch(e){console.error(ID,e);ui.notifications.error("Could not open sidebar window.");}finally{pending.delete(k);paintButtons();}
}
async function apply(){
 active=game.settings.get(ID,"floatingSidebar");
 document.body.classList.toggle("ccs-sidebar-replaced",active);
 if(active){layout=game.settings.get(ID,"sidebarLayout")??{};ui.sidebar.collapse();build();if(!toolbar.querySelector(".ccs-launcher-buttons").children.length){document.body.classList.remove("ccs-sidebar-replaced");toolbar.remove();toolbar=null;active=false;ui.sidebar.expand();ui.notifications.warn("Floating sidebar tabs unavailable.");return;}for(const [k,app] of Object.entries(ui.sidebar.popouts))if(app?.rendered)track(k,app);}
 else{toolbar?.remove();toolbar=null;for(const [k,s] of [...panels]){if(k==="chat")continue;try{await s.app.close();}catch(e){console.error(ID,e);}}panels.clear();if(!game.settings.get(ID,"floatingChat"))ui.sidebar.expand();}
}
Hooks.once("init",()=>{
 game.settings.register(ID,"sidebarLayout",{scope:"client",config:false,type:Object,default:{}});
 game.settings.register(ID,"floatingSidebar",{name:"Floating sidebar toolbar",hint:"Replace the sidebar with independent floating windows.",scope:"client",config:true,type:Boolean,default:true,onChange:apply});
 game.keybindings.register(ID,"sidebar",{name:"Toggle floating sidebar toolbar",editable:[{key:"KeyJ",modifiers:["Alt"]}],onDown:()=>{game.settings.set(ID,"floatingSidebar",!game.settings.get(ID,"floatingSidebar"));return true;}});
});
Hooks.once("ready",()=>{apply();window.addEventListener("resize",updatePosition);});
Hooks.on("renderApplicationV2",app=>{if(!active)return;for(const [k,p] of Object.entries(ui.sidebar.popouts))if(p===app){track(k,p);break;}});
Hooks.on("closeApplicationV2",app=>{if(!active)return;for(const [k,s] of panels)if(s.app===app)panels.delete(k);scheduleButtons();});
Hooks.on("renderSidebar",scheduleButtons);

Hooks.on("ccsCaptureLayout",snapshot=>{
 if(toolbar?.isConnected)layout.toolbar={...layout.toolbar,...rect(toolbar),scale:Number(toolbar.style.zoom)||1,vertical:toolbar.classList.contains("vertical")};
 for(const [k,s] of panels)if(k!=="chat"&&s.app.element?.isConnected&&!s.collapsed)layout[k]=rect(s.app.element);
 snapshot.sidebar=foundry.utils.deepClone(layout);
});
Hooks.on("ccsApplyLayout",snapshot=>{
 if(!snapshot.sidebar)return;
 clearTimeout(timer);layout=foundry.utils.deepClone(snapshot.sidebar);
 if(toolbar?.isConnected){toolbar.remove();toolbar=null;}
 if(active)build();
 for(const [k,s] of panels)if(k!=="chat"&&layout[k]&&s.app.element?.isConnected){s.collapsed=false;s.app.element.classList.remove("ccs-panel-collapsed");const b=s.app.element.querySelector(".ccs-panel-minimize");if(b){b.innerHTML='<i class="fas fa-minus"></i>';b.title="Minimize";}s.app.setPosition(fit(layout[k]));}
 save();
});
