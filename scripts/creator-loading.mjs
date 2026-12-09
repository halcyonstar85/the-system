// Shared creation-only S.I.D.E. loading presentation. No timers estimate progress.
const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
export function progressCounts(done,total){
 if(!Number.isInteger(total)||total<1||!Number.isInteger(done)||done<0||done>total)return null;
 return {done,total,percent:Math.round(done/total*100)};
}
export function setCreatorProgress(root,done,total=10){
 const p=progressCounts(done,total);if(!p)throw Error("Invalid creation milestone.");
 root.dataset.creatorDone=String(p.done);root.dataset.creatorTotal=String(p.total);
}
export function clearCreatorProgress(root){delete root.dataset.creatorDone;delete root.dataset.creatorTotal;}
export function creatorProgress(root){return progressCounts(Number(root.dataset.creatorDone),Number(root.dataset.creatorTotal));}
export const SIDE_EMBLEM='<svg viewBox="0 0 96 96" fill="none" aria-hidden="true"><path d="M48 5L89 29V67L48 91 7 67V29Z" stroke="currentColor" stroke-width="1.5"/><path d="M48 13L81 32V64L48 83 15 64V32Z" stroke="currentColor" stroke-width="1" opacity=".45"/><path d="M48 21L72 66 48 55 24 66Z" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/><path d="M48 21V55M32 75H64" stroke="currentColor" stroke-width="2"/><circle cx="48" cy="48" r="4" fill="currentColor"/><path d="M7 38V29L16 24M80 72L89 67V58" stroke="#e4faff" stroke-width="3" stroke-linecap="round"/></svg>';
export function sideBrand(){return '<div class="ts-side-brand"><span class="ts-side-emblem">'+SIDE_EMBLEM+'</span><div><strong>S.I.D.E.</strong><small>STANDARDIZED INTERDIMENSIONAL DISPATCH &amp; ENFORCEMENT</small><span class="ts-side-motto">SERVICE THROUGH ACTION</span></div></div>';}
export function progressMarkup(p=null,label="System activity"){
 const valid=p&&progressCounts(p.done,p.total);
 return '<div class="ts-side-progress'+(valid?' determinate':' indeterminate')+'" role="progressbar" aria-label="'+esc(label)+'"'+(valid?' aria-valuemin="0" aria-valuemax="'+valid.total+'" aria-valuenow="'+valid.done+'"':'')+'><b'+(valid?' style="width:'+valid.percent+'%"':'')+'></b></div>';
}
export function milestoneMarkup(p){
 if(!p)return "";
 return '<div class="ts-side-milestones"><div><span>REGISTRATION MILESTONES</span><strong>'+p.done+' / '+p.total+' COMPLETE</strong></div>'+progressMarkup(p,"Completed registration milestones")+'</div>';
}
export function loadingPanel(root,heading,detail){
 return '<div class="ts-window ts-side-loading"><header>'+sideBrand()+'</header><main><div class="ts-side-load-card" role="status" aria-live="polite"><div class="ts-side-load-kicker"><span class="ts-side-live-dot"></span> SYSTEM PROCESSING</div><h2>'+esc(heading)+'</h2><p>'+esc(detail)+'</p>'+progressMarkup(null,"Current operation in progress")+milestoneMarkup(creatorProgress(root))+'<p class="ts-workflow-slow" hidden>This operation is taking longer than expected. The current stage is shown above. Check the Foundry console for errors if it does not complete.</p></div></main><footer><span>ATTUNEMENT REGISTRY</span><span>DO NOT INTERRUPT ACTIVE OPERATIONS</span></footer></div>';
}
export function showCreatorPending(root){
 if(root.querySelector(".ts-side-pending,.ts-side-loading"))return;
 const win=root.querySelector(":scope > .ts-window");if(!win)return;
 const node=document.createElement("div");node.className="ts-side-pending";node.setAttribute("role","status");node.innerHTML='<span class="ts-side-pending-emblem">'+SIDE_EMBLEM+'</span><div><strong>S.I.D.E. · Processing selection</strong><small>Service Through Action</small>'+progressMarkup(null,"Processing selection")+'</div>';
 const header=win.querySelector(":scope > header");if(header)header.after(node);else win.prepend(node);
}
