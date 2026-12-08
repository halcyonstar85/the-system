// Shared window stack and per-client position memory. Modal System workflows remain separate.
const ID="the-system",managed=new WeakMap();
let order=[];const dragging=new Map();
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
 order.forEach((el,i)=>{el.classList.add("ccs-stack-managed");el.style.setProperty("--ccs-window-z",String(200+i));});
}
export function raiseWindow(root){
 if(!root?.isConnected||!windowElement(root))return;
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
