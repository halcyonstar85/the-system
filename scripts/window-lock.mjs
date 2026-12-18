const ID="compact-character-sheet";
const states=new WeakMap();
export function installNativeLock(app,key){
 const el=app.element,header=el?.querySelector(".window-header");
 if(!header||header.querySelector(".ccs-lock"))return;
 let state=states.get(app);
 if(!state){state={locked:!!game.settings.get(ID,"windowLocks")[key],close:app.close.bind(app)};states.set(app,state);
 app.close=function(...args){if(state.locked&&(key.startsWith("compendium:")||game.settings.get(ID,key==="chat"?"floatingChat":"floatingSidebar"))&&app.element?.classList.contains("ccs-locked"))return Promise.resolve(app);return state.close(...args);};
 }
 const b=document.createElement("button");b.type="button";b.className="ccs-lock header-control";
 const paint=()=>{el.classList.toggle("ccs-locked",state.locked);b.title=state.locked?"Unlock window":"Lock window";b.innerHTML='<i class="fas fa-'+(state.locked?"lock":"lock-open")+'"></i>';b.setAttribute("aria-pressed",String(state.locked));};
 b.addEventListener("pointerdown",e=>e.stopPropagation());
 b.addEventListener("click",async e=>{e.preventDefault();e.stopPropagation();Hooks.callAll("ccsBeforeNativeLock",app,key,!state.locked);state.locked=!state.locked;paint();Hooks.callAll("ccsAfterNativeLock",app,key,state.locked);await game.settings.set(ID,"windowLocks",{...game.settings.get(ID,"windowLocks"),[key]:state.locked});});
 header.append(b);paint();orderWindowHeader(header);
 // Block only window manipulation; never intercept Escape or canvas input.
 header.addEventListener("pointerdown",e=>{if(state.locked&&!e.target.closest("button")){e.preventDefault();e.stopImmediatePropagation();}},true);
 header.addEventListener("dblclick",e=>{if(state.locked){e.preventDefault();e.stopImmediatePropagation();}},true);
}

export function orderWindowHeader(header){
 if(!header)return;
 const close=header.querySelector('button[data-action="close"],a[data-action="close"],.header-control.close,.header-button.close,button.close,button[aria-label="Close"]')??header.querySelector(".fa-xmark,.fa-times")?.closest("button,a");
 if(!close)return;
 const lock=header.querySelector(".ccs-lock"),min=header.querySelector(".ccs-chat-minimize,.ccs-panel-minimize");
 const parent=close.parentElement;
 if(lock)parent.insertBefore(lock,close);
 if(min)parent.insertBefore(min,close);
 parent.append(close);
}
