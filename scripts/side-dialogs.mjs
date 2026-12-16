import {SIDE_EMBLEM} from "./creator-loading.mjs";
const ID="the-system",SETTING="sideNativeTheme";
const NATIVE=".application,.window-app";
const EXCLUDED=".ccs-cs,.ccs-floating-chat,.ccs-sidebar-panel,#ts-creator,.ts-hunt-window";
const THEMES=["ts-side-native","ts-side-dialog","ts-side-destructive"];
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const enabled=()=>{try{return game.settings.get(ID,SETTING)!==false;}catch{return true;}};
export function dialogIntent(title){
 return /\b(delete|remove|destroy|reset|discard|forget|revoke|purge)\b/i.test(String(title??""))?"danger":"normal";
}
export function themedDialogOptions(options={},kind="normal"){
 return {...options,classes:[...new Set([...(options.classes??[]),"ts-holographic-dialog","ts-side-dialog",...(kind==="danger"?["ts-side-destructive"]:[])])]};
}
// Keep Foundry's original promises, callback arguments, modal focus, escape
// handling, validation, form submission and cancellation semantics.
export function sideConfirm(options){return foundry.applications.api.DialogV2.confirm(themedDialogOptions(options,dialogIntent(options?.window?.title)));}
export function sidePrompt(options){return foundry.applications.api.DialogV2.prompt(themedDialogOptions(options,dialogIntent(options?.window?.title)));}
export function sideChoice(options){return foundry.applications.api.DialogV2.wait(themedDialogOptions(options,dialogIntent(options?.window?.title)));}
export function bankTransferOptions(name,quantity=1){
 const n=Math.max(1,Number(quantity)||1);
 return {window:{title:"S.I.D.E. // Guild Bank Transfer"},position:{width:420},content:'<div class="ts-side-transfer"><div class="ts-side-dialog-kicker"><i class="fas fa-landmark" aria-hidden="true"></i> GUILD STORAGE PROTOCOL</div><h2>Confirm deposit</h2><div class="ts-side-transfer-item"><strong>'+esc(name)+'</strong><span>×'+esc(n)+'</span></div><p>All guild members may withdraw this item from an authorized Obelisk.</p></div>',yes:{label:"Confirm Transfer",icon:"fas fa-check"},no:{label:"Cancel",icon:"fas fa-xmark"},defaultYes:false,rejectClose:false,modal:true};
}
function unwrap(x){return x?.nodeType===1?x:x?.[0]?.nodeType===1?x[0]:null;}
function rootFor(app,html){const el=unwrap(app?.element)??unwrap(html);return el?.matches(NATIVE)?el:el?.closest(NATIVE)??null;}
function isDialog(root,app){return root.matches("dialog,.dialog,.dialog-v2,[role='dialog'][aria-modal='true'],.ts-holographic-dialog,.ts-side-dialog")||/Dialog/i.test(app?.constructor?.name??"")||!!root.querySelector(":scope > .window-content > .dialog-form, :scope > .window-content > .dialog-buttons");}
function headerOf(root){return root.querySelector(":scope > .window-header");}
function strip(root){root.classList.remove(...THEMES);root.querySelector(":scope > .window-header > .ts-side-window-emblem")?.remove();}
function apply(root,app){
 if(!root?.isConnected||!root.matches(NATIVE)||root.matches(EXCLUDED))return;
 const header=headerOf(root);if(!header)return;
 if(!enabled()){strip(root);return;}
 root.classList.add("ts-side-native");
 const dialog=isDialog(root,app);
 root.classList.toggle("ts-side-dialog",dialog);
 const title=header.querySelector(".window-title,h1,h2")?.textContent??app?.title??"";
 root.classList.toggle("ts-side-destructive",dialog&&dialogIntent(title)==="danger");
 // Existing branded dialogs retain their own emblem and title treatment.
 const alreadyBranded=!!root.querySelector(".ts-side-brand,.ts-pause-emblem,.ts-side-pending-emblem");
 const prior=header.querySelector(":scope > .ts-side-window-emblem");
 if(alreadyBranded){prior?.remove();return;}
 if(prior)return;
 const badge=root.ownerDocument.createElement("span");badge.className="ts-side-window-emblem";badge.setAttribute("aria-hidden","true");badge.innerHTML=SIDE_EMBLEM;
 header.prepend(badge);
}
function rendered(app,html){apply(rootFor(app,html),app);}
function sync(){
 if(!document.body)return;
 document.body.classList.toggle("ts-side-native-theme",enabled());
 for(const root of document.querySelectorAll(NATIVE))apply(root);
}
Hooks.once("init",()=>game.settings.register(ID,SETTING,{name:"S.I.D.E. native interface theme",hint:"Theme Foundry dialogs, window frames, menus, and native controls. Existing app functionality is preserved.",scope:"client",config:true,type:Boolean,default:true,onChange:sync}));
for(const hook of ["renderApplicationV2","renderApplication","renderDialogV2","renderDialog"])Hooks.on(hook,rendered);
Hooks.once("ready",sync);
