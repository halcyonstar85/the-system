const moduleId="voice-reactive-portraits-bar";

export function portraitOwner(actor,users){
 const players=users.filter(u=>!u.isGM);
 const assigned=players.filter(u=>(u.character?.id??u.character)===actor.id);
 const owners=assigned.length?assigned:players.filter(u=>actor.testUserPermission?.(u,"OWNER"));
 const explicit=owners.filter(u=>Number(actor.ownership?.[u.id])>=3);
 const pool=explicit.length?explicit:owners;
 const active=pool.filter(u=>u.active);
 return pool.length===1?pool[0]:active.length===1?active[0]:null;
}

// The preset editor saves the chosen images into the base module's user config.
export function portraitSources(user,api,fallback){
 if(user&&api?.inspectPortraitUser){
  try{
   const {config,state}=api.inspectPortraitUser(user);
   if(config.enabled){
    const current=(state?.muted&&config.mutedImage)||(state?.speaking&&config.talkingImage);
    return [...new Set([current,config.idleImage,fallback].filter(Boolean))];
   }
  }catch{/* A missing user/config should not interrupt the HUD. */}
 }
 return fallback?[fallback]:[];
}

export function updatePortrait(frame,api){
 const sources=portraitSources(frame.owner,api,frame.fallback);
 const key=JSON.stringify(sources);
 if(frame.portraitKey===key)return;
 frame.portraitKey=key;
 const img=document.createElement("img");
 img.alt="";img.draggable=false;
 const next=()=>{
  if(!sources.length){img.remove();return;}
  img.src=sources.shift();
 };
 img.onerror=next;
 frame.slot.replaceChildren(img);
 next();
}

export function watchPortraits(frames){
 const mod=game.modules.get(moduleId);
 if(!mod?.active||!game.settings.get("the-system","partyReactivePortraits"))return ()=>{};
 let stopped=false,unsubscribe;
 const refresh=()=>{
  if(!stopped)for(const frame of frames.values())updatePortrait(frame,mod.api);
 };
 // Subscribe to the same store as the native bar, even if its tiles are hidden.
 import("../../voice-reactive-portraits-bar/scripts/portraits/portrait-state.js").then(({portraitState})=>{
  if(stopped)return;
  unsubscribe=portraitState.subscribe(refresh);
  refresh();
 }).catch(()=>{
  if(stopped)return;
  const timer=setInterval(()=>{if(!document.hidden&&frames.size)refresh();},200);
  unsubscribe=()=>clearInterval(timer);
 });
 return ()=>{stopped=true;unsubscribe?.();};
}

/** Keep voice state running. The scoped stylesheet goes away with the party HUD. */
export function syncNativePortraits(root,rows){
 const owners=new Set(rows.map(row=>row.ownerId).filter(Boolean));
 let sheet=root.querySelector("style[data-party-portraits]");
 if(!owners.size){sheet?.remove();return;}
 const selectors=Array.from(owners,id=>
  `.max-headroom-portrait-bar .max-headroom-portrait-tile[data-user-id="${CSS.escape(id)}"]`
 );
 const rule=selectors.join(",\n")+"{display:none!important}";
 if(!sheet){
  sheet=document.createElement("style");
  sheet.dataset.partyPortraits="";
  root.append(sheet);
 }
 if(sheet.textContent!==rule)sheet.textContent=rule;
}
