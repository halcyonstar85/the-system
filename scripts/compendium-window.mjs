import {registerWindow,clampWindowPosition} from "./window-manager.mjs";
import {installNativeLock,orderWindowHeader} from "./window-lock.mjs";
const states=new WeakMap();
const keyFor=pack=>"compendium:"+pack.collection;
function storage(key){return "the-system:pack-size:"+game.world.id+":"+game.user.id+":"+key;}
function loadSize(key){try{return JSON.parse(localStorage.getItem(storage(key))??"null");}catch{return null;}}
function persist(key,root){const b=root.getBoundingClientRect();if(b.width<200||b.height<100)return;try{localStorage.setItem(storage(key),JSON.stringify({width:b.width,height:b.height}));}catch{}}
function fit(pos){const width=Math.min(innerWidth,Math.max(240,Number(pos.width)||340)),height=Math.min(innerHeight,Math.max(180,Number(pos.height)||480));return {...clampWindowPosition({left:Number(pos.left)||0,top:Number(pos.top)||0},width,height,innerWidth,innerHeight),width,height};}
export function prepareCompendiumScroll(root,list){
 // Reserve space for the headers and toolbar; only the outer directory list scrolls.
 const content=root.querySelector(":scope > .window-content")??root.querySelector(".window-content");
 if(!content?.contains(list))return;
 const chain=new Set();for(let el=list.parentElement;el&&content.contains(el);el=el.parentElement){chain.add(el);if(el===content)break;}
 for(const el of root.querySelectorAll(".ts-compendium-flow"))if(!chain.has(el))el.classList.remove("ts-compendium-flow");
 for(const el of chain)el.classList.add("ts-compendium-flow");
 list.classList.add("ts-compendium-list");
}
export function styleCompendiumWindow(app,pack){
 const root=app.element,header=root?.querySelector(":scope > .window-header");if(!header)return;
 const key=keyFor(pack);root.classList.add("ccs-sidebar-panel","ts-compendium-window");
 let state=states.get(app);const fresh=!state||state.root!==root;
 if(fresh){state={root,collapsed:false};states.set(app,state);}
 installNativeLock(app,key);
 if(!header.querySelector(".ccs-panel-minimize")){
  const b=document.createElement("button");b.type="button";b.className="ccs-panel-minimize header-control";
  const paint=()=>{b.title=state.collapsed?"Restore":"Minimize";b.setAttribute("aria-label",b.title);b.innerHTML='<i class="fas fa-'+(state.collapsed?"window-maximize":"minus")+'"></i>';};paint();
  b.addEventListener("pointerdown",e=>e.stopPropagation());
  b.addEventListener("click",e=>{e.preventDefault();e.stopPropagation();if(root.classList.contains("ccs-locked"))return;
   if(!state.collapsed){const r=root.getBoundingClientRect();state.size={width:r.width,height:r.height};persist(key,root);state.collapsed=true;root.classList.add("ccs-panel-collapsed");}
   else{state.collapsed=false;root.classList.remove("ccs-panel-collapsed");const r=root.getBoundingClientRect();app.setPosition(fit({...state.size,left:r.left,top:r.top}));}paint();});
  header.append(b);orderWindowHeader(header);
 }
 if(!root.querySelector(":scope > .ts-compendium-resize")){
  const grip=document.createElement("div");grip.className="ccs-panel-resize ts-compendium-resize";grip.title="Resize compendium";root.append(grip);
  grip.addEventListener("pointerdown",e=>{if(e.button!==0||state.collapsed||root.classList.contains("ccs-locked"))return;e.preventDefault();e.stopPropagation();
   const b=root.getBoundingClientRect(),x=e.clientX,y=e.clientY;grip.setPointerCapture(e.pointerId);
   const move=e=>app.setPosition(fit({left:b.left,top:b.top,width:Math.min(innerWidth-b.left,b.width+e.clientX-x),height:Math.min(innerHeight-b.top,b.height+e.clientY-y)}));
   grip.addEventListener("pointermove",move);grip.addEventListener("lostpointercapture",()=>{grip.removeEventListener("pointermove",move);persist(key,root);},{once:true});});
 }
 if(fresh){
  const saved=loadSize(key),b=root.getBoundingClientRect();
  if(saved&&Number.isFinite(saved.width)&&Number.isFinite(saved.height))app.setPosition(fit({left:b.left,top:b.top,...saved}));
  registerWindow(root,key,{app,raise:true});
 }
}
