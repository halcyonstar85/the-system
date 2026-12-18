// DDB Importer registers its Muncher only for the original directory (id="compendium").
// Delegate to the real button, preserving setup, authentication and importer's own guards.
let requesting=null;
const active=()=>game.user.isGM&&game.modules.get("ddb-importer")?.active;
function nativeMuncher(){
 const native=ui.compendium?.element;
 return native?.querySelector?.("button.ddb-muncher")??document.querySelector("#compendium button.ddb-muncher");
}
function mount(app){
 if(!active()||app===ui.compendium||app?.id==="compendium")return;
 const el=app?.element;if(!(el instanceof HTMLElement)||!el.isConnected)return;
 if(el.querySelector("button.ddb-muncher:not(.ts-ddb-muncher)")){el.querySelector(".ts-ddb-muncher")?.remove();return;}
 if(el.querySelector(".ts-ddb-muncher"))return;
 const host=el.querySelector(".directory-footer")??el.querySelector(".header-actions")??el.querySelector(".directory-header");
 if(!host)return;
 const b=document.createElement("button");b.type="button";b.className="ddb-muncher ts-ddb-muncher";b.innerHTML='<i class="fas fa-pastafarianism" aria-hidden="true"></i> DDB Muncher';
 b.addEventListener("click",async event=>{
  event.preventDefault();event.stopPropagation();if(!active()||b.disabled)return;
  b.disabled=true;
  try{
   let original=nativeMuncher();
   if(!original){
    if(!requesting)requesting=Promise.resolve().then(()=>ui.compendium.render({force:true})).finally(()=>{requesting=null;});
    await requesting;original=nativeMuncher();
   }
   if(!original){ui.notifications.warn("DDB Muncher is not available in the native directory. Check DDB Importer.");return;}
   if(original.disabled)return;
   original.click();
  }catch(error){console.warn("compact-character-sheet","DDB Muncher bridge",error);ui.notifications.error("Could not open DDB Muncher.");}
  finally{b.disabled=false;}
 });host.append(b);
}
export function syncMuncher(app=ui.sidebar?.popouts?.compendium){if(app)queueMicrotask(()=>mount(app));}
Hooks.on("renderCompendiumDirectory",app=>{if(!game.ready)return;if(app===ui.compendium||app?.id==="compendium")syncMuncher();else syncMuncher(app);});
