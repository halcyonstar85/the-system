import {SIDE_EMBLEM} from "./creator-loading.mjs";
const ID="the-system",SETTING="backgroundLoadingIndicator";
export const SHOW_DELAY=350,HIDE_DELAY=350;
// Track actual operation lifetimes. No synthetic percentages, polling, network
// requests, downloads, or changes to the original result/error.
export function createActivityTracker(onChange=()=>{}){
 const pending=new Map();
 return {
  begin(kind="data"){
   const key=Symbol(kind);pending.set(key,kind);onChange();
   return ()=>{if(pending.delete(key))onChange();};
  },
  snapshot(){
   const kinds=new Set(pending.values());
   return {active:pending.size>0,kind:kinds.has("scene")?"scene":kinds.has("assets")?"assets":"data"};
  }
 };
}
export function observePromise(value,finish){
 if(value&&typeof value.then==="function"){
  // Preserve the original promise and its rejection for the caller.
  Promise.resolve(value).then(finish,finish).catch(()=>{});
 }else finish();
 return value;
}
export function trackedCall(original,receiver,args,begin,kind){
 const finish=begin(kind);
 try{return observePromise(Reflect.apply(original,receiver,args),finish);}
 catch(error){finish();throw error;}
}
const installed=new WeakMap();
export function wrapMethod(target,key,begin,kind){
 if(!target||typeof target[key]!=="function")return false;
 let keys=installed.get(target);if(keys?.has(key))return true;
 const original=target[key];
 const wrapper=function(...args){return trackedCall(original,this,args,begin,kind);};
 try{target[key]=wrapper;if(target[key]!==wrapper)return false;}
 catch{return false;}
 if(!keys)installed.set(target,keys=new Set());keys.add(key);return true;
}
// Fetch resolves when response headers arrive. Track subsequent native body
// consumption as well, without cloning, reading, or changing response data.
export function watchResponse(response,begin){
 if(!response||typeof response!=="object")return response;
 for(const method of ["arrayBuffer","blob","bytes","formData","json","text"]){
  if(typeof response[method]!=="function")continue;
  wrapMethod(response,method,begin,"data");
 }
 return response;
}
export function watchFetch(target,begin){
 if(!target||typeof target.fetch!=="function")return false;
 let keys=installed.get(target);if(keys?.has("fetch"))return true;
 const original=target.fetch;
 const wrapped=function(...args){
  const end=begin("data");let result;
  try{result=Reflect.apply(original,this,args);}
  catch(error){end();throw error;}
  Promise.resolve(result).then(response=>{try{watchResponse(response,begin);}finally{end();}},end).catch(()=>{});
  return result;
 };
 try{target.fetch=wrapped;if(target.fetch!==wrapped)return false;}catch{return false;}
 if(!keys)installed.set(target,keys=new Set());keys.add("fetch");return true;
}
export function watchXHR(proto,begin){
 if(!proto||typeof proto.send!=="function")return false;
 let keys=installed.get(proto);if(keys?.has("send"))return true;
 const original=proto.send;
 const wrapped=function(...args){
  const end=begin("data");
  const finish=()=>{this.removeEventListener("loadend",finish);end();};
  this.addEventListener("loadend",finish,{once:true});
  try{return Reflect.apply(original,this,args);}
  catch(error){finish();throw error;}
 };
 try{proto.send=wrapped;if(proto.send!==wrapped)return false;}catch{return false;}
 if(!keys)installed.set(proto,keys=new Set());keys.add("send");return true;
}
let root=null,showTimer=null,hideTimer=null,enabled=true;
const tracker=createActivityTracker(()=>{try{reconcile();}catch(error){console.debug(ID,"Loading indicator UI",error);}});
const begin=kind=>tracker.begin(kind);
const titles={scene:"LOADING SCENE",assets:"LOADING ASSETS",data:"SYNCHRONIZING DATA"};
function ensureRoot(){
 if(root?.isConnected)return root;
 if(!document.body)return null;
 root=document.createElement("div");root.id="ts-side-background-loading";root.hidden=true;
 root.setAttribute("role","status");root.setAttribute("aria-live","polite");
 root.innerHTML='<span class="ts-background-emblem">'+SIDE_EMBLEM+'</span><div class="ts-background-loading-copy"><div><strong>S.I.D.E. // SYSTEM</strong><span data-loading-title></span></div><div class="ts-background-loading-track" role="progressbar" aria-label="Background loading in progress"><i></i></div></div>';
 document.body.append(root);return root;
}
function show(){
 showTimer=null;
 const status=tracker.snapshot();if(!enabled||!status.active)return;
 const el=ensureRoot();if(!el)return;
 el.querySelector("[data-loading-title]").textContent=titles[status.kind];el.hidden=false;
}
function reconcile(){
 const status=tracker.snapshot();
 if(!enabled){clearTimeout(showTimer);clearTimeout(hideTimer);showTimer=hideTimer=null;if(root)root.hidden=true;return;}
 if(status.active){
  clearTimeout(hideTimer);hideTimer=null;
  if(root?.isConnected&&!root.hidden){
   const label=root.querySelector("[data-loading-title]"),next=titles[status.kind];
   if(label.textContent!==next)label.textContent=next;
  }else if(showTimer===null)showTimer=setTimeout(show,SHOW_DELAY);
 }else{
  clearTimeout(showTimer);showTimer=null;
  if(root&&!root.hidden&&hideTimer===null)hideTimer=setTimeout(()=>{hideTimer=null;if(!tracker.snapshot().active)root.hidden=true;},HIDE_DELAY);
 }
}
// Track the public Foundry v14 texture promises, including loads with
// displayProgress:false. PIXI load/loadBundle covers other foreground asset
// requests; queued background assets are observed at their underlying load.
function installLoaders(){
 const TextureLoader=globalThis.foundry?.canvas?.TextureLoader;
 const proto=TextureLoader?.prototype;
 const wrapFoundry=(target,key,path,kind)=>{
  if(typeof target?.[key]!=="function")return;
  const lib=globalThis.libWrapper;
  if(globalThis.game?.modules?.get("lib-wrapper")?.active&&typeof lib?.register==="function"){
   try{
    let keys=installed.get(target);if(keys?.has(key))return;
    lib.register(ID,path,function(wrapped,...args){return trackedCall(wrapped,this,args,begin,kind);},"WRAPPER");
    if(!keys)installed.set(target,keys=new Set());keys.add(key);return;
   }catch(error){console.debug(ID,"Loading wrapper unavailable",path,error);}
  }
  wrapMethod(target,key,begin,kind);
 };
 wrapFoundry(TextureLoader,"loadSceneTextures","foundry.canvas.TextureLoader.loadSceneTextures","scene");
 wrapFoundry(proto,"load","foundry.canvas.TextureLoader.prototype.load","assets");
 wrapFoundry(proto,"loadTexture","foundry.canvas.TextureLoader.prototype.loadTexture","assets");
 const assets=globalThis.PIXI?.Assets;
 for(const key of ["load","loadBundle"])wrapMethod(assets,key,begin,"assets");
 // PIXI backgroundLoad only queues work. The underlying loader's promise,
 // where available, covers the actual transfer rather than the enqueue call.
 wrapMethod(assets?.loader,"load",begin,"assets");
}
function installNetwork(){
 watchFetch(globalThis,begin);
 watchXHR(globalThis.XMLHttpRequest?.prototype,begin);
}
// A compendium operation may be delivered over a Foundry socket instead of
// fetch/XHR. Wrap only read methods and keep original promises and arguments.
function installCompendiums(){
 const seen=new Set();
 for(const pack of globalThis.game?.packs??[]){
  const proto=Object.getPrototypeOf(pack);if(!proto||seen.has(proto))continue;seen.add(proto);
  for(const method of ["getIndex","getDocument","getDocuments"])wrapMethod(proto,method,begin,"data");
 }
}
Hooks.once("init",()=>{
 game.settings.register(ID,SETTING,{name:"S.I.D.E. background loading indicator",hint:"Show a compact loading indicator when this client is downloading or preparing assets and data.",scope:"client",config:true,type:Boolean,default:true,onChange:value=>{enabled=value;reconcile();}});
 enabled=game.settings.get(ID,SETTING);
 installNetwork();installLoaders();installCompendiums();
});
Hooks.once("ready",()=>{installLoaders();installCompendiums();reconcile();});
// Public extension point for module operations which cannot be observed
// through a browser request or the standard texture/compendium loaders.
Hooks.once("ready",()=>{const api=game.modules.get(ID).api??={};api.trackBackgroundLoading=(promise,kind="data")=>observePromise(promise,begin(kind));});
