import {SIDE_EMBLEM} from "./creator-loading.mjs";
let banner=null;
export function syncPauseBanner(paused,doc=document){
 const body=doc.body;
 if(!body)return;
 if(!paused){
  body.classList.remove("ts-side-paused");
  banner?.remove();banner=null;
  return;
 }
 if(!banner?.isConnected){
  banner=doc.createElement("div");
  banner.id="ts-side-pause-banner";
  banner.setAttribute("role","status");
  banner.setAttribute("aria-live","polite");
  banner.innerHTML='<div class="ts-pause-scan" aria-hidden="true"></div><div class="ts-pause-content"><span class="ts-pause-emblem">'+SIDE_EMBLEM+'</span><div class="ts-pause-copy"><span class="ts-pause-brand">S.I.D.E.</span><strong>Synchronization in Progress</strong></div><span class="ts-pause-activity" aria-hidden="true"><i></i><i></i><i></i></span></div>';
  body.append(banner);
 }
 body.classList.add("ts-side-paused");
}
// Foundry owns all pause state and permissions; this is presentation only.
Hooks.once("ready",()=>syncPauseBanner(game.paused));
Hooks.on("pauseGame",paused=>syncPauseBanner(paused));
Hooks.on("renderGamePause",(app,html)=>{
 const root=app.element??html;
 root?.classList?.add("ts-native-pause");
});
