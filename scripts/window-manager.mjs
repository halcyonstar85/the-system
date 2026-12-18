// Shared window stack and per-client position memory. Modal System workflows remain separate.
const ID="the-system",managed=new WeakMap();
let order=[];const dragging=new Map();
const childSelector=".ccs-bag,.ccs-spellbook,.ccs-learned-skills,.ccs-action-popup,.ts-progression,.ts-prof-window,.ts-q-log";
export function isCharacterChild(root){return !!root?.matches?.(childSelector);}
export function windowViewport(root){return root?.ownerDocument?.defaultView??window;}
const isElement=node=>node?.nodeType===1&&typeof node.matches==="function";
const actorOf=root=>root?.dataset?.actor||null;

// Move the live element, not a cloned sheet. Its listeners, state and Actor references stay intact.
const detached=new Map(),childPositions=new WeakMap();
const parentFor=actor=>[...detached.keys()].find(root=>root.matches(".ccs-character-window")&&actorOf(root)===actor);
const familyChildren=actor=>order.filter(root=>root.isConnected&&isCharacterChild(root)&&actorOf(root)===actor);
const geometryKeys=["left","top","right","bottom","width","height","zoom"];
function clearTransient(doc){for(const el of doc.querySelectorAll(".ccs-item-context,body>.ccs-item-tooltip"))el.remove();}
function clampChild(root){const view=windowViewport(root),b=root.getBoundingClientRect(),z=Number(root.style.zoom)||1;const p=clampWindowPosition({left:b.left,top:b.top},b.width,b.height,view.innerWidth,view.innerHeight);if(p){root.style.left=p.left/z+"px";root.style.top=p.top/z+"px";}}
function moveChild(root,doc){
 if(root.ownerDocument===doc)return;
 clearTransient(root.ownerDocument);
 if(doc!==document){childPositions.set(root,Object.fromEntries(geometryKeys.map(k=>[k,root.style[k]])));root.classList.add("ccs-external-child");}
 else {root.classList.remove("ccs-external-child");for(const [k,v] of Object.entries(childPositions.get(root)??{}))root.style[k]=v;childPositions.delete(root);}
 doc.body.append(root);clampChild(root);
}
function routeChild(root){if(!isCharacterChild(root)||!actorOf(root))return;const parent=parentFor(actorOf(root)),state=parent&&detached.get(parent);if(state&&!state.popup.closed)moveChild(root,state.popup.document);else if(root.ownerDocument!==document)moveChild(root,document);}
export function characterWindowRoots(){return [...new Set([...document.querySelectorAll(".ccs-character-window,"+childSelector),...order.filter(root=>root.isConnected&&(root.matches(".ccs-character-window")||isCharacterChild(root)))])];}
let serial=0;
function mirrorStyles(doc){
 const old=doc.head.querySelectorAll("[data-ts-mirrored-style]");for(const node of old)node.remove();
 function copySheet(sheet){try{const css=[...sheet.cssRules].map(rule=>rule.cssText).join("\n");if(!css)return;const el=doc.createElement("style");el.dataset.tsMirroredStyle="true";el.textContent=css;doc.head.append(el);}catch{}}
 for(const node of document.querySelectorAll("style"))if(node.sheet){copySheet(node.sheet);}
 for(const sheet of document.adoptedStyleSheets??[])copySheet(sheet);
}
function copyStyles(doc){
 const base=doc.createElement("base");base.href=document.baseURI;doc.head.append(base);
 for(const node of document.head.querySelectorAll('link[rel="stylesheet"]')){
  const clone=node.cloneNode(true);if(node.tagName==="LINK"){clone.href=node.href;clone.dataset.tsSourceLink="true";}doc.head.append(clone);
 }
 mirrorStyles(doc);
 for(const [src,dst] of [[document.documentElement,doc.documentElement],[document.body,doc.body]]){
  dst.className=src.className;for(const attr of src.attributes)if(attr.name.startsWith("data-"))dst.setAttribute(attr.name,attr.value);
  const computed=getComputedStyle(src);for(const name of computed)if(name.startsWith("--"))dst.style.setProperty(name,computed.getPropertyValue(name));
 }
 const style=doc.createElement("style");style.textContent="html,body{margin:0!important;width:100%!important;height:100%!important;overflow:auto!important;background:var(--ccs-tone-28,#102638)!important}body>.ccs-cs.ccs-external-window{position:relative!important;left:0!important;top:0!important;right:auto!important;bottom:auto!important;margin:0!important;zoom:1!important;transform:none!important;width:100%!important;min-width:0!important;max-width:none!important;min-height:0!important;max-height:none!important;height:100vh!important;opacity:1!important;resize:none!important;box-sizing:border-box!important}body>.ccs-cs.ccs-external-window>header{cursor:default!important}body>.ccs-cs.ccs-external-window .ccs-sheet-scale-grip{display:none!important}body>.ccs-cs.ccs-external-window.collapsed{height:auto!important}body>.ccs-external-child{max-width:calc(100vw - 12px)!important;max-height:calc(100vh - 12px)!important;min-width:0!important;min-height:0!important}";doc.head.append(style);
}
function headerButton(root){
 const header=root.querySelector(":scope > header,:scope > .window-header");
 if(!header||!root.matches(".ccs-cs,.ccs-floating-chat"))return;
 if(root.ownerDocument!==document&&!detached.has(root))return;
 if(isCharacterChild(root)||root.matches(".ts-obelisk-window,.ts-dt-panel")){header.querySelectorAll(".ccs-window-detach").forEach(b=>b.remove());return;}
 if(header.querySelector(".ccs-window-detach"))return;
 // Keep transient modal workflows and action menus in the main workspace.
 if(root.matches("dialog,[aria-modal='true'],.ccs-action-popup"))return;
 const b=root.ownerDocument.createElement("button");b.type="button";b.className="ccs-window-detach"+(root.matches(".ccs-floating-chat")?" header-control":"");b.title="Pop out to another monitor";b.setAttribute("aria-label",b.title);b.innerHTML='<i class="fas fa-up-right-from-square"></i>';
 b.addEventListener("pointerdown",e=>e.stopPropagation());
 b.addEventListener("click",e=>{e.preventDefault();e.stopImmediatePropagation();if(detached.has(root))redock(root);else popout(root);});
 const close=header.querySelector('button[data-do="close"],button[data-op="close"],button[data-close],button[data-action="close"],button[data-q-action="close"],button[data-shop="close"]')??header.querySelector(".fa-xmark,.fa-times")?.closest("button");
 if(close)close.before(b);else header.append(b);
}
function paintDetach(root,external){const b=root.querySelector(".ccs-window-detach");if(!b)return;b.title=external?"Return to Foundry":"Pop out to another monitor";b.setAttribute("aria-label",b.title);b.innerHTML='<i class="fas fa-'+(external?"down-left-and-up-right-to-center":"up-right-from-square")+'"></i>';}
function redock(root,{close=true,restoreRoot=true}={}){
 const state=detached.get(root);if(!state)return;detached.delete(root);state.observer.disconnect();state.skinObserver.disconnect();state.stylesObserver?.disconnect();clearInterval(state.poll);
 state.popup.removeEventListener("pagehide",state.onClose);state.popup.removeEventListener("beforeunload",state.onClose);
 state.popup.removeEventListener("resize",state.onResize);state.stopEvents?.();
 if(root.matches(".ccs-character-window"))for(const child of familyChildren(actorOf(root)))if(child.ownerDocument!==document)moveChild(child,document);
 try{clearTransient(state.popup.document);}catch{}
 if(restoreRoot&&root.parentNode){
  root.classList.remove("ccs-external-window");for(const [k,v] of Object.entries(state.position))root.style[k]=v;
  document.body.append(root);paintDetach(root,false);Hooks.callAll("ccsWindowDocumentChanged",root);raiseWindow(root);
 }
 if(close&&!state.popup.closed)state.popup.close();
 applyStack();
}
function popout(root){
 if(root.ownerDocument!==document||isCharacterChild(root))return;
 const rect=root.getBoundingClientRect(),title=root.querySelector(":scope > header > span")?.textContent?.trim()||"The System";
 const popup=window.open("","ts-window-"+(++serial),"popup,width="+Math.max(340,Math.round(rect.width))+",height="+Math.max(300,Math.round(rect.height)));
 if(!popup){ui.notifications.warn("Allow pop-ups for Foundry to use a second monitor.");return;}
 const position=Object.fromEntries(["left","top","right","bottom","width","height","zoom"].map(k=>[k,root.style[k]]));
 let state;
 try{
  const doc=popup.document;doc.title=title;copyStyles(doc);
  const onClose=()=>redock(root,{close:false});
  const observer=new MutationObserver(()=>{if(!root.isConnected&&detached.has(root))redock(root,{restoreRoot:false});});
  const onResize=()=>{for(const child of familyChildren(actorOf(root)))if(child.ownerDocument===doc)clampChild(child);};
  const skinObserver=new MutationObserver(()=>{if(popup.closed)return;for(const [src,dst] of [[document.documentElement,doc.documentElement],[document.body,doc.body]]){dst.className=src.className;for(const a of src.attributes)if(a.name.startsWith("data-"))dst.setAttribute(a.name,a.value);const c=getComputedStyle(src);for(const k of c)if(k.startsWith("--"))dst.style.setProperty(k,c.getPropertyValue(k));}});
  const stylesObserver=new MutationObserver(records=>{if(popup.closed)return;if(!records.some(r=>[...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&n.matches?.('style,link[rel="stylesheet"]'))))return;for(const n of doc.head.querySelectorAll("[data-ts-source-link]"))n.remove();for(const link of document.head.querySelectorAll('link[rel="stylesheet"]')){const copy=link.cloneNode(true);copy.href=link.href;copy.dataset.tsSourceLink="true";doc.head.append(copy);}mirrorStyles(doc);});
  stylesObserver.observe(document.head,{childList:true});
  state={popup,position,observer,skinObserver,stylesObserver,onClose,onResize,poll:null,stopEvents:null};detached.set(root,state);
  root.classList.add("ccs-external-window");clearTransient(document);doc.body.append(root);paintDetach(root,true);Hooks.callAll("ccsWindowDocumentChanged",root);
  if(root.matches(".ccs-character-window"))for(const child of familyChildren(actorOf(root)))moveChild(child,doc);
  state.stopEvents=installStackEvents(doc);popup.addEventListener("resize",onResize);applyStack();
  observer.observe(doc.body,{childList:true});skinObserver.observe(document.body,{attributes:true});skinObserver.observe(document.documentElement,{attributes:true});
  popup.addEventListener("beforeunload",onClose);popup.addEventListener("pagehide",onClose);
  state.poll=setInterval(()=>{if(popup.closed)redock(root,{close:false});},500);
  popup.focus();
 }catch(err){console.error(ID,"Popout failed",err);if(state)redock(root);else popup.close();ui.notifications.error("Could not pop out this window.");}
}
window.addEventListener("beforeunload",()=>{for(const [root,state] of [...detached]){state.observer.disconnect();state.skinObserver.disconnect();state.stylesObserver?.disconnect();clearInterval(state.poll);detached.delete(root);state.popup.close();}});

const selector=".ccs-cs,.application,.window-app";
export function raiseOrder(list,root){return [...list.filter(x=>x!==root),root];}
export function clampWindowPosition(pos,width,height,vw,vh){
 if(!Number.isFinite(pos?.left)||!Number.isFinite(pos?.top))return null;
 return {left:Math.max(0,Math.min(Math.max(0,vw-Math.min(Math.max(80,width||80),vw)),pos.left)),top:Math.max(0,Math.min(Math.max(0,vh-Math.min(Math.max(35,height||35),vh)),pos.top))};
}
function storageKey(key){return ID+":window-position:"+game.world.id+":"+game.user.id+":"+key;}
function readPosition(key){if(!key)return null;try{return JSON.parse(localStorage.getItem(storageKey(key))??"null");}catch{return null;}}
function savePosition(key,rect){if(!key||!Number.isFinite(rect.left)||!Number.isFinite(rect.top))return;try{localStorage.setItem(storageKey(key),JSON.stringify({left:rect.left,top:rect.top}));}catch(error){console.warn(ID,"Window position could not be saved",error);}}
function windowElement(root){return isElement(root)&&(root.matches(".ccs-cs")||root.matches(".application,.window-app")&&!!root.querySelector(":scope > .window-header"));}
// Northwest resize keeps the original bottom-right corner anchored.
const northwestOptions=new WeakMap();
export function northwestBounds(rect,dx,dy,{minWidth=160,minHeight=100,maxWidth=Infinity,maxHeight=Infinity,viewportWidth=Infinity,viewportHeight=Infinity}={}){
 const right=rect.left+rect.width,bottom=rect.top+rect.height;
 // Viewport limits, never the original right or bottom coordinate.
 const capW=Math.max(1,Math.min(viewportWidth,maxWidth)),capH=Math.max(1,Math.min(viewportHeight,maxHeight));
 const width=Math.max(Math.min(minWidth,capW),Math.min(capW,rect.width-dx));
 const height=Math.max(Math.min(minHeight,capH),Math.min(capH,rect.height-dy));
 return {left:Math.max(0,Math.min(viewportWidth-width,right-width)),top:Math.max(0,Math.min(viewportHeight-height,bottom-height)),width,height};
}
export function northwestScale(rect,dx,dy,scale=1,min=.55,max=2.2,viewportWidth=Infinity,viewportHeight=Infinity){
 const right=rect.left+rect.width,bottom=rect.top+rect.height,den=rect.width**2+rect.height**2||1;
 const cap=Math.max(.1,Math.min(max,viewportWidth/Math.max(1,rect.width)*scale,viewportHeight/Math.max(1,rect.height)*scale));
 const z=Math.max(Math.min(min,cap),Math.min(cap,scale*(1-(dx*rect.width+dy*rect.height)/den)));
 const width=rect.width*z/scale,height=rect.height*z/scale;
 return {left:Math.max(0,Math.min(viewportWidth-width,right-width)),top:Math.max(0,Math.min(viewportHeight-height,bottom-height)),width,height,scale:z};
}
function resizeBlocked(root){
 return root.matches(".ccs-locked,.collapsed,.minimized,.ccs-chat-collapsed,.ccs-panel-collapsed,.ts-placement-minimized,.ccs-external-window,.ccs-chat-external,[aria-modal='true'],dialog,.dialog,.dialog-v2,.ccs-action-popup")||
  !!root.querySelector(":scope > header .ccs-lock[aria-pressed='true'],:scope > .window-header .ccs-lock[aria-pressed='true']");
}
function numericCSS(value,fallback){const match=String(value??"").trim().match(/^(-?[\d.]+)(?:px)?$/);const n=match?Number(match[1]):NaN;return Number.isFinite(n)?n:fallback;}
export function installNorthwestResize(root,options){
 if(!root?.isConnected)return;
 if(options)northwestOptions.set(root,options);
 const opts=northwestOptions.get(root)??{},meta=managed.get(root),app=meta?.app,view=windowViewport(root),style=view.getComputedStyle(root);
 const custom=root.matches(".ccs-cs"),scaled=root.matches(".ccs-character-window");
 const nativeResizable=!!app&&(app.options?.window?.resizable===true||app.options?.resizable===true||root.matches(".ccs-floating-chat,.ccs-sidebar-panel")||!!root.querySelector(".window-resize-handle,.resize-handle"));
 if(root.matches("dialog,.dialog,.dialog-v2,[aria-modal='true'],.ccs-action-popup")||(!opts.apply&&!scaled&&!(custom&&style.resize!=="none")&&!nativeResizable))return;
 const header=root.querySelector(":scope > header,:scope > .window-header");if(!header)return;
 if(!scaled)root.classList.add("ccs-resize-frame");
 if(header.querySelector(":scope > .ccs-nw-resize"))return;
 const grip=root.ownerDocument.createElement("button");grip.type="button";grip.className="ccs-nw-resize";grip.title="Stretch window from upper left";grip.setAttribute("aria-label",grip.title);header.prepend(grip);
 grip.addEventListener("pointerdown",e=>{
  if(e.button!==0||resizeBlocked(root))return;
  e.preventDefault();e.stopImmediatePropagation();raiseWindow(root);
  const cfg=northwestOptions.get(root)??{},current=windowViewport(root),computed=current.getComputedStyle(root),b=root.getBoundingClientRect(),rect={left:b.left,top:b.top,width:b.width,height:b.height},zoom=Number(root.style.zoom)||1,x=e.clientX,y=e.clientY;
  const limits={minWidth:cfg.minWidth??numericCSS(computed.minWidth,160)*zoom,minHeight:cfg.minHeight??numericCSS(computed.minHeight,100)*zoom,maxWidth:numericCSS(computed.maxWidth,Infinity)*zoom,maxHeight:Infinity,viewportWidth:Math.max(1,current.innerWidth-8),viewportHeight:Math.max(1,current.innerHeight-8)};
  // Zero/auto CSS minima must not allow the controls to disappear.
  limits.minWidth=Math.max(160,limits.minWidth);limits.minHeight=Math.max(100,limits.minHeight);
  if(root.matches(".ccs-floating-chat")){limits.minWidth=Math.max(280,limits.minWidth);limits.minHeight=Math.max(350,limits.minHeight);limits.maxWidth=Infinity;limits.maxHeight=Infinity;}
  if(root.matches(".ccs-sidebar-panel")){limits.minWidth=Math.max(240,limits.minWidth);limits.minHeight=Math.max(180,limits.minHeight);}
  let changed=false;
  const move=ev=>{
   if(resizeBlocked(root)||!root.isConnected)return;
   const dx=ev.clientX-x,dy=ev.clientY-y;
   if(scaled){const p=northwestScale(rect,dx,dy,zoom,.55,2.2,limits.viewportWidth,limits.viewportHeight);root.style.zoom=String(p.scale);root.style.left=p.left/p.scale+"px";root.style.top=p.top/p.scale+"px";}
   else{
    const p=northwestBounds(rect,dx,dy,limits),a=managed.get(root)?.app;
    if(cfg.apply)cfg.apply(p);
    else if(a?.setPosition)a.setPosition(p);
    else{root.style.boxSizing="border-box";root.style.right="auto";root.style.bottom="auto";root.style.left=p.left/zoom+"px";root.style.top=p.top/zoom+"px";root.style.width=p.width/zoom+"px";root.style.height=p.height/zoom+"px";}
   }
   changed=true;
  };
  const end=()=>{grip.removeEventListener("pointermove",move);if(!changed)return;if(scaled)game.settings.set(ID,"characterScale",Number(root.style.zoom)||1).catch(console.error);cfg.finish?.();const key=managed.get(root)?.key;if(key&&root.ownerDocument===document)savePosition(key,root.getBoundingClientRect());};
  grip.setPointerCapture(e.pointerId);grip.addEventListener("pointermove",move);grip.addEventListener("lostpointercapture",end,{once:true});
 });
}

function applyStack(){
 order=order.filter(el=>el.isConnected);
 order.forEach((el,i)=>{
  if(!el.classList.contains("ccs-stack-managed"))el.classList.add("ccs-stack-managed");
  const z=String(el.classList.contains("ccs-external-window")?100:200+i);if(el.style.getPropertyValue("--ccs-window-z")!==z)el.style.setProperty("--ccs-window-z",z);
 });
}
export function raiseWindow(root){
 if(!root?.isConnected||!windowElement(root))return;
 if(detached.has(root)){detached.get(root).popup.focus();return;}
 if(root.ownerDocument!==document&&!isCharacterChild(root)){windowViewport(root).focus?.();return;}
 routeChild(root);
 if(!managed.has(root))managed.set(root,{key:null,app:null});
 order=raiseOrder(order,root);applyStack();
}
export function registerWindow(root,key=null,{app=null,restore=true,raise=true,actor=null}={}){
 if(!root?.isConnected||!windowElement(root))return;
 if(actor)root.dataset.actor=typeof actor==="string"?actor:actor.uuid;
 const previous=managed.get(root),first=!previous||key&&previous.key!==key;
 managed.set(root,{key:key??previous?.key??null,app:app??previous?.app??null});
 if(first&&restore&&key){
  const rect=root.getBoundingClientRect(),view=windowViewport(root),pos=clampWindowPosition(readPosition(key),rect.width,rect.height,view.innerWidth,view.innerHeight);
  if(pos){if(app?.setPosition)app.setPosition(pos);else{const zoom=Number(root.style.zoom)||1;root.style.left=pos.left/zoom+"px";root.style.top=pos.top/zoom+"px";}}
 }
 headerButton(root);routeChild(root);installNorthwestResize(root);
 if(raise||!order.includes(root))raiseWindow(root);
}
function appRoot(app){const e=app?.element;return isElement(e)?e:e?.[0];}
function nativeKey(app,root){
 if(root.matches("dialog,.dialog,.dialog-v2,[aria-modal='true'],.ccs-floating-chat,.ccs-sidebar-panel")||Object.values(ui.sidebar?.popouts??{}).includes(app))return null;
 const name=app?.constructor?.name,doc=app?.document;
 if(!name||name==="Object")return null;
 return "native:"+name+(doc?.documentName?":"+doc.documentName+":"+(doc.type??""):"");
}
function nativeRendered(app){
 if(!game.ready)return;
 const root=appRoot(app);if(!windowElement(root)||root.matches(".ccs-cs"))return;
 const old=managed.get(root);if(old?.app===app){headerButton(root);installNorthwestResize(root);return;}
 registerWindow(root,nativeKey(app,root),{app,raise:!old});
}
function endDrag(e){
 const drag=dragging.get(e.pointerId);if(!drag)return;dragging.delete(e.pointerId);
 const {root,before}=drag,meta=managed.get(root);
 if(!root.isConnected||!meta?.key||root.ownerDocument!==document)return;
 const rect=root.getBoundingClientRect();
 if(Math.abs(rect.left-before.left)>.5||Math.abs(rect.top-before.top)>.5)savePosition(meta.key,rect);
}
Hooks.on("renderApplicationV2",nativeRendered);
Hooks.on("renderApplication",nativeRendered);
function installStackEvents(doc){
 const down=e=>{
  const root=isElement(e.target)?e.target.closest(selector):null;if(!windowElement(root))return;
  raiseWindow(root);
  const header=e.target.closest("header,.window-header"),meta=managed.get(root);
  if(e.button===0&&meta?.key&&header?.parentElement===root&&!e.target.closest("button,a,input,select,textarea")){
   const rect=root.getBoundingClientRect();dragging.set(e.pointerId,{root,before:{left:rect.left,top:rect.top}});
  }
 };
 doc.addEventListener("pointerdown",down,true);
 for(const event of ["pointerup","pointercancel","lostpointercapture"])doc.addEventListener(event,endDrag,true);
 return ()=>{doc.removeEventListener("pointerdown",down,true);for(const event of ["pointerup","pointercancel","lostpointercapture"])doc.removeEventListener(event,endDrag,true);};
}
Hooks.once("ready",()=>{
 for(const root of document.querySelectorAll(selector))if(windowElement(root)&&!managed.has(root))registerWindow(root,null,{restore:false});
 installStackEvents(document);
 const observer=new MutationObserver(records=>{
  for(const record of records)for(const node of record.addedNodes)if(isElement(node)&&windowElement(node)&&!managed.has(node))registerWindow(node,null,{restore:false});
  if(records.some(r=>r.removedNodes.length))order=order.filter(el=>el.isConnected);
 });
 observer.observe(document.body,{childList:true});
});
