// Shared window stack and per-client position memory. Modal System workflows remain separate.
const ID="the-system",managed=new WeakMap();
let order=[];const dragging=new Map();

// Move the live element, not a cloned sheet. Its listeners, state and Actor references stay intact.
const detached=new Map();
let serial=0;
function copyStyles(doc){
 const base=doc.createElement("base");base.href=document.baseURI;doc.head.append(base);
 for(const node of document.head.querySelectorAll('link[rel="stylesheet"],style')){
  const clone=node.cloneNode(true);if(node.tagName==="LINK")clone.href=node.href;doc.head.append(clone);
 }
 for(const node of document.body.querySelectorAll(':scope > style'))doc.head.append(node.cloneNode(true));
 for(const [src,dst] of [[document.documentElement,doc.documentElement],[document.body,doc.body]]){
  dst.className=src.className;for(const attr of src.attributes)if(attr.name.startsWith("data-"))dst.setAttribute(attr.name,attr.value);
  const computed=getComputedStyle(src);for(const name of computed)if(name.startsWith("--"))dst.style.setProperty(name,computed.getPropertyValue(name));
 }
 const style=doc.createElement("style");style.textContent="html,body{margin:0!important;width:100%!important;height:100%!important;overflow:auto!important;background:var(--ccs-tone-28,#102638)!important}body>.ccs-cs.ccs-external-window{position:relative!important;left:0!important;top:0!important;right:auto!important;bottom:auto!important;margin:0!important;zoom:1!important;transform:none!important;width:100%!important;min-width:0!important;max-width:none!important;min-height:0!important;max-height:none!important;height:100vh!important;opacity:1!important;resize:none!important;box-sizing:border-box!important}body>.ccs-cs.ccs-external-window>header{cursor:default!important}body>.ccs-cs.ccs-external-window .ccs-sheet-scale-grip{display:none!important}body>.ccs-cs.ccs-external-window.collapsed{height:auto!important}";doc.head.append(style);
}
function headerButton(root){
 const header=root.querySelector(":scope > header,:scope > .window-header");
 if(!header||!root.matches(".ccs-cs")||header.querySelector(".ccs-window-detach"))return;
 // Keep transient modal workflows and action menus in the main workspace.
 if(root.matches("dialog,[aria-modal='true'],.ccs-action-popup"))return;
 const b=root.ownerDocument.createElement("button");b.type="button";b.className="ccs-window-detach";b.title="Pop out to another monitor";b.setAttribute("aria-label",b.title);b.innerHTML='<i class="fas fa-up-right-from-square"></i>';
 b.addEventListener("pointerdown",e=>e.stopPropagation());
 b.addEventListener("click",e=>{e.preventDefault();e.stopImmediatePropagation();if(detached.has(root))redock(root);else popout(root);});
 const close=header.querySelector('button[data-do="close"],button[data-close],button[data-action="close"],button[data-q-action="close"],button[data-shop="close"]')??header.querySelector(".fa-xmark,.fa-times")?.closest("button");
 if(close)close.before(b);else (header.querySelector(":scope > div:last-child")??header).append(b);
}
function paintDetach(root,external){const b=root.querySelector(".ccs-window-detach");if(!b)return;b.title=external?"Return to Foundry":"Pop out to another monitor";b.setAttribute("aria-label",b.title);b.innerHTML='<i class="fas fa-'+(external?"down-left-and-up-right-to-center":"up-right-from-square")+'"></i>';}
function redock(root,{close=true}={}){
 const state=detached.get(root);if(!state)return;detached.delete(root);state.observer.disconnect();state.skinObserver.disconnect();clearInterval(state.poll);
 state.popup.removeEventListener("pagehide",state.onClose);state.popup.removeEventListener("beforeunload",state.onClose);
 if(root.isConnected||root.parentNode===state.popup.document.body){
  root.classList.remove("ccs-external-window");for(const [k,v] of Object.entries(state.position))root.style[k]=v;
  document.body.append(root);paintDetach(root,false);raiseWindow(root);
 }
 if(close&&!state.popup.closed)state.popup.close();
}
function popout(root){
 if(root.ownerDocument!==document)return;
 const rect=root.getBoundingClientRect(),title=root.querySelector(":scope > header > span")?.textContent?.trim()||"The System";
 const popup=window.open("","ts-window-"+(++serial),"popup,width="+Math.max(340,Math.round(rect.width))+",height="+Math.max(300,Math.round(rect.height)));
 if(!popup){ui.notifications.warn("Allow pop-ups for Foundry to use a second monitor.");return;}
 const position=Object.fromEntries(["left","top","right","bottom","width","height","zoom"].map(k=>[k,root.style[k]]));
 let state;
 try{
  const doc=popup.document;doc.title=title;copyStyles(doc);
  const onClose=()=>redock(root,{close:false});
  const observer=new MutationObserver(()=>{if(!root.isConnected&&detached.has(root)){detached.delete(root);observer.disconnect();state.skinObserver.disconnect();clearInterval(state.poll);if(!popup.closed)popup.close();}});
  const skinObserver=new MutationObserver(()=>{if(popup.closed)return;for(const [src,dst] of [[document.documentElement,doc.documentElement],[document.body,doc.body]]){dst.className=src.className;for(const a of src.attributes)if(a.name.startsWith("data-"))dst.setAttribute(a.name,a.value);const c=getComputedStyle(src);for(const k of c)if(k.startsWith("--"))dst.style.setProperty(k,c.getPropertyValue(k));}});
  state={popup,position,observer,skinObserver,onClose,poll:null};detached.set(root,state);
  root.classList.add("ccs-external-window");doc.body.append(root);paintDetach(root,true);
  observer.observe(doc.body,{childList:true});skinObserver.observe(document.body,{attributes:true});skinObserver.observe(document.documentElement,{attributes:true});
  popup.addEventListener("beforeunload",onClose);popup.addEventListener("pagehide",onClose);
  state.poll=setInterval(()=>{if(popup.closed)redock(root,{close:false});},500);
  popup.focus();
 }catch(err){console.error(ID,"Popout failed",err);if(state)redock(root);else popup.close();ui.notifications.error("Could not pop out this window.");}
}
window.addEventListener("beforeunload",()=>{for(const [root,state] of [...detached]){state.observer.disconnect();state.skinObserver.disconnect();clearInterval(state.poll);detached.delete(root);state.popup.close();}});

const selector=".ccs-cs,.application,.window-app";
export function raiseOrder(list,root){return [...list.filter(x=>x!==root),root];}
export function clampWindowPosition(pos,width,height,vw,vh){
 if(!Number.isFinite(pos?.left)||!Number.isFinite(pos?.top))return null;
 return {left:Math.max(0,Math.min(Math.max(0,vw-Math.min(Math.max(80,width||80),vw)),pos.left)),top:Math.max(0,Math.min(Math.max(0,vh-Math.min(Math.max(35,height||35),vh)),pos.top))};
}
function storageKey(key){return ID+":window-position:"+game.world.id+":"+game.user.id+":"+key;}
function readPosition(key){if(!key)return null;try{return JSON.parse(localStorage.getItem(storageKey(key))??"null");}catch{return null;}}
function savePosition(key,rect){if(!key||!Number.isFinite(rect.left)||!Number.isFinite(rect.top))return;try{localStorage.setItem(storageKey(key),JSON.stringify({left:rect.left,top:rect.top}));}catch(error){console.warn(ID,"Window position could not be saved",error);}}
function windowElement(root){return root instanceof HTMLElement&&(root.matches(".ccs-cs")||root.matches(".application,.window-app")&&!!root.querySelector(":scope > .window-header"));}
function applyStack(){
 order=order.filter(el=>el.isConnected);
 order.forEach((el,i)=>{
  if(!el.classList.contains("ccs-stack-managed"))el.classList.add("ccs-stack-managed");
  const z=String(200+i);if(el.style.getPropertyValue("--ccs-window-z")!==z)el.style.setProperty("--ccs-window-z",z);
 });
}
export function raiseWindow(root){
 if(!root?.isConnected||!windowElement(root))return;
 if(detached.has(root)){detached.get(root).popup.focus();return;}
 if(!managed.has(root))managed.set(root,{key:null,app:null});
 order=raiseOrder(order,root);applyStack();
}
export function registerWindow(root,key=null,{app=null,restore=true,raise=true}={}){
 if(!root?.isConnected||!windowElement(root))return;
 const previous=managed.get(root),first=!previous||key&&previous.key!==key;
 managed.set(root,{key:key??previous?.key??null,app:app??previous?.app??null});
 if(first&&restore&&key){
  const rect=root.getBoundingClientRect(),pos=clampWindowPosition(readPosition(key),rect.width,rect.height,innerWidth,innerHeight);
  if(pos){if(app?.setPosition)app.setPosition(pos);else{const zoom=Number(root.style.zoom)||1;root.style.left=pos.left/zoom+"px";root.style.top=pos.top/zoom+"px";}}
 }
 headerButton(root);
 if(raise||!order.includes(root))raiseWindow(root);
}
function appRoot(app){const e=app?.element;return e instanceof HTMLElement?e:e?.[0];}
function nativeKey(app,root){
 if(root.matches("dialog,.dialog,.dialog-v2,[aria-modal='true'],.ccs-floating-chat,.ccs-sidebar-panel")||Object.values(ui.sidebar?.popouts??{}).includes(app))return null;
 const name=app?.constructor?.name,doc=app?.document;
 if(!name||name==="Object")return null;
 return "native:"+name+(doc?.documentName?":"+doc.documentName+":"+(doc.type??""):"");
}
function nativeRendered(app){
 if(!game.ready)return;
 const root=appRoot(app);if(!windowElement(root)||root.matches(".ccs-cs"))return;
 const old=managed.get(root);if(old?.app===app)return;
 registerWindow(root,nativeKey(app,root),{app,raise:!old});
}
function endDrag(e){
 const drag=dragging.get(e.pointerId);if(!drag)return;dragging.delete(e.pointerId);
 const {root,before}=drag,meta=managed.get(root);
 if(!root.isConnected||!meta?.key)return;
 const rect=root.getBoundingClientRect();
 if(Math.abs(rect.left-before.left)>.5||Math.abs(rect.top-before.top)>.5)savePosition(meta.key,rect);
}
Hooks.on("renderApplicationV2",nativeRendered);
Hooks.on("renderApplication",nativeRendered);
Hooks.once("ready",()=>{
 for(const root of document.querySelectorAll(selector))if(windowElement(root)&&!managed.has(root))registerWindow(root,null,{restore:false});
 document.addEventListener("pointerdown",e=>{
  const root=e.target instanceof Element?e.target.closest(selector):null;if(!windowElement(root))return;
  raiseWindow(root);
  const header=e.target.closest("header,.window-header"),meta=managed.get(root);
  if(e.button===0&&meta?.key&&header?.parentElement===root&&!e.target.closest("button,a,input,select,textarea")){
   const rect=root.getBoundingClientRect();dragging.set(e.pointerId,{root,before:{left:rect.left,top:rect.top}});
  }
 },true);
 for(const event of ["pointerup","pointercancel","lostpointercapture"])document.addEventListener(event,endDrag,true);
 const observer=new MutationObserver(records=>{
  for(const record of records)for(const node of record.addedNodes)if(node instanceof HTMLElement&&windowElement(node)&&!managed.has(node))registerWindow(node,null,{restore:false});
  if(records.some(r=>r.removedNodes.length))order=order.filter(el=>el.isConnected);
 });
 observer.observe(document.body,{childList:true});
});
