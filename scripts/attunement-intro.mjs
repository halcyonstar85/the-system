import {sideBrand,progressMarkup,progressCounts} from "./creator-loading.mjs";
// Fictional attunement terminal. Only press duration is observed; no biometric data.
export const ATTUNEMENT_HOLD_MS=1400;
export function holdProgress(start,now,duration=ATTUNEMENT_HOLD_MS){return Math.min(1,Math.max(0,(now-start)/duration));}
export function preloadCreatorArt(ancestries,classes){
 const urls=new Set([...ancestries.native,...ancestries.extra,...classes].map(x=>x.img).filter(Boolean));
 // Keep image requests modest; the selection catalogue itself is the readiness gate.
 for(const url of [...urls].slice(0,48)){const image=new Image();image.src=url;}
}
const fingerprint='<svg viewBox="0 0 120 140" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M13 56C13 26 33 9 60 9s47 19 47 46M8 78V64M112 65v15M23 74V57c0-22 16-38 37-38s37 16 37 38v20c0 20-3 33-10 47M34 65v-8a26 26 0 0 1 52 0v19c0 25-5 40-12 53M45 72V57a15 15 0 0 1 30 0v24c0 20-5 38-13 52M60 57v24c0 16-5 31-13 43M23 87c0 13-3 23-8 31M34 79v9c0 15-4 27-9 37M45 83v6c0 16-4 30-11 42M97 88c0 13-2 24-6 33M107 92c0 7-1 12-3 18M12 90c0 8-2 15-4 20"/></svg>';
export async function attunementIntro(el,load,showPage){
 const controller=new AbortController(),signal=controller.signal;
 let timeout,minTimer,frame=0,finishTimer,started=null,holding=false,done=false,ready=false,resolveGate,rejectGate;
 const gate=new Promise((resolve,reject)=>{resolveGate=resolve;rejectGate=reject;});
 showPage(el,'<div class="ts-window ts-attunement"><header>'+sideBrand()+'</header><main><div class="ts-attune-status" role="status" aria-live="polite"><h2>S.I.D.E. Attunement in progress...</h2><p data-attune-status>Initializing...</p></div><div class="ts-attune-catalogue" data-catalogue><small>LOADING REGISTRY CATALOGUES</small>'+progressMarkup(progressCounts(0,2),"Loaded registry catalogues")+'<p data-catalogue-count>0 / 2 catalogues ready</p></div><div class="ts-scan-shell"><span class="ts-scan-corner"></span><span class="ts-scan-corner"></span><span class="ts-scan-corner"></span><span class="ts-scan-corner"></span><button class="ts-fingerprint" type="button" aria-label="Press and hold to provide fingerprint" disabled>'+fingerprint+'<span class="ts-scan-line"></span></button></div><div class="ts-attune-meter" role="progressbar" aria-label="Fingerprint scan" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><b></b></div><p class="ts-attune-hint">Awaiting system initialization</p></main><footer><button data-attune-cancel type="button">Cancel</button></footer></div>');
 const scan=el.querySelector(".ts-fingerprint"),status=el.querySelector("[data-attune-status]"),hint=el.querySelector(".ts-attune-hint"),meter=el.querySelector(".ts-attune-meter"),fill=meter.querySelector("b"),panel=el.querySelector(".ts-attunement");
 const catalogue=el.querySelector("[data-catalogue]");
 const report=(done,total)=>{const p=progressCounts(done,total);if(!p||signal.aborted)return;const bar=catalogue.querySelector("[role=progressbar]");bar.setAttribute("aria-valuemax",String(total));bar.setAttribute("aria-valuenow",String(done));bar.querySelector("b").style.width=p.percent+"%";catalogue.querySelector("[data-catalogue-count]").textContent=done+" / "+total+" catalogues ready";};
 const progress=n=>{fill.style.width=(100*n)+"%";meter.setAttribute("aria-valuenow",String(Math.floor(n*100)));};
 function release(){if(done)return;holding=false;started=null;cancelAnimationFrame(frame);panel.classList.remove("scanning");progress(0);if(ready)hint.textContent="Press and hold to scan";}
 function tick(now){if(!holding||done)return;const n=holdProgress(started,now);progress(n);if(n<1){frame=requestAnimationFrame(tick);return;}done=true;holding=false;panel.classList.remove("scanning");panel.classList.add("verified");scan.disabled=true;status.textContent="Fingerprint accepted.";hint.textContent="Attunement authorized.";finishTimer=setTimeout(resolveGate,350);}
 function start(){if(!ready||holding||done)return;holding=true;started=performance.now();panel.classList.add("scanning");hint.textContent="Scanning fingerprint...";frame=requestAnimationFrame(tick);}
 scan.addEventListener("pointerdown",e=>{if(e.button!==0)return;e.preventDefault();scan.setPointerCapture(e.pointerId);start();},{signal});
 for(const event of ["pointerup","pointercancel","lostpointercapture"])scan.addEventListener(event,release,{signal});
 scan.addEventListener("keydown",e=>{if(e.key===" "||e.key==="Enter"){e.preventDefault();if(!e.repeat)start();}},{signal});
 scan.addEventListener("keyup",e=>{if(e.key===" "||e.key==="Enter"){e.preventDefault();release();}},{signal});
 scan.addEventListener("blur",release,{signal});window.addEventListener("blur",release,{signal});
 el.querySelector("[data-attune-cancel]").addEventListener("click",()=>rejectGate(Error("Catalogue loading canceled.")),{signal});
 el.addEventListener("keydown",e=>{if(e.key==="Escape")rejectGate(Error("Catalogue loading canceled."));},{signal});
 try{
  const loaded=Promise.all([Promise.resolve().then(()=>load(report)),new Promise(resolve=>{minTimer=setTimeout(resolve,950);})]).then(([data])=>{
   if(signal.aborted)return null;
   clearTimeout(timeout);ready=true;catalogue.hidden=true;panel.classList.add("ready");status.textContent="Initialization complete.";hint.textContent="Please provide fingerprint here.";scan.disabled=false;return data;
  });
  timeout=setTimeout(()=>rejectGate(Error("The ancestry/class catalogue did not load within 90 seconds. Check your compendiums or reload Foundry.")),90000);
  // A load failure rejects immediately; a successful load waits for a completed hold.
  const [data]=await Promise.all([loaded,gate]);return data;
 }finally{controller.abort();clearTimeout(timeout);clearTimeout(minTimer);clearTimeout(finishTimer);cancelAnimationFrame(frame);}
}
