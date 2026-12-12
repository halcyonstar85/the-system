const ID="compact-character-sheet";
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
  document.body.append(root);paintDetach(root,false);focusDetached(root);
 }
 if(close&&!state.popup.closed)state.popup.close();
}
function popout(root){
 if(root.ownerDocument!==document)return;
 const rect=root.getBoundingClientRect(),title=root.querySelector(":scope > header > span")?.textContent?.trim()||"Compact Character Sheet";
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


export function focusDetached(root){const state=detached.get(root);if(state&&!state.popup.closed){state.popup.focus();return true;}return false;}
function scan(root){if(root?.matches?.(".ccs-cs"))headerButton(root);for(const el of root?.querySelectorAll?.(".ccs-cs")??[])headerButton(el);}
Hooks.once("ready",()=>{
 scan(document.body);
 const observer=new MutationObserver(records=>{for(const record of records)for(const node of record.addedNodes)if(node.nodeType===1&&node.matches(".ccs-cs"))headerButton(node);});
 observer.observe(document.body,{childList:true});
});
