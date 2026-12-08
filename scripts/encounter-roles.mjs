import {ROLE_FLAG,ROLES,encounterRole,progressionOdds} from "./progression-loot.mjs";
import {readCreature} from "./material-origins.mjs";
const ID="the-system";
export const selectedMonsters=()=>[...new Map((canvas?.tokens?.controlled??[]).map(t=>t.document).filter(t=>t?.actor?.type==="npc").map(t=>[t.uuid,t])).values()];
export async function setEncounterRole(role,tokens=selectedMonsters()){
 if(!game.user.isGM)throw Error("GM only.");
 if(!ROLES.includes(role))throw Error("Invalid encounter role.");
 const eligible=tokens.filter(t=>t?.documentName==="Token"&&t.actor?.type==="npc");
 if(!eligible.length)throw Error("Select at least one monster token.");
 const fresh=eligible.filter(t=>!t.getFlag(ID,"corpseLoot")?.status);
 if(!fresh.length)throw Error("These creatures have already been searched. Loot cannot be rerolled.");
 const byScene=new Map();for(const t of fresh){const arr=byScene.get(t.parent)??[];arr.push({_id:t.id,["flags."+ID+"."+ROLE_FLAG]:role});byScene.set(t.parent,arr);}
 for(const [scene,updates] of byScene)await scene.updateEmbeddedDocuments("Token",updates);
 ui.notifications.info(fresh.length+" monster token"+(fresh.length===1?"":"s")+" designated "+role+(eligible.length>fresh.length?"; already-searched tokens skipped.":"."));
 return fresh.length;
}
// Token HUD: single-click cycling is GM-only and does not modify actor data.
Hooks.on("renderTokenHUD",(hud,html)=>{
 if(!game.user.isGM)return;
 const root=html instanceof HTMLElement?html:html?.[0],doc=hud.document??hud.object?.document;
 if(!root||doc?.actor?.type!=="npc"||root.querySelector("[data-ts-encounter-role]"))return;
 const column=root.querySelector(".col.right")??root.querySelector(".col.left")??root;
 const control=document.createElement("button");control.type="button";control.className="control-icon ts-encounter-role";control.dataset.tsEncounterRole="true";
 const draw=()=>{const role=encounterRole(doc),odds=progressionOdds(readCreature(doc),role);control.innerHTML='<i class="fas '+({normal:"fa-user",boss:"fa-crown",minion:"fa-users"}[role])+'"></i>';control.title="Encounter: "+role+" · "+odds.any.toFixed(2)+"% progression drop · Click to cycle Normal / Boss / Minion";control.setAttribute("aria-label",control.title);control.classList.toggle("active",role!=="normal");control.dataset.role=role;};
 draw();control.disabled=!!doc.getFlag(ID,"corpseLoot")?.status;
 control.addEventListener("click",async e=>{e.preventDefault();e.stopPropagation();if(control.disabled)return;control.disabled=true;try{await setEncounterRole(ROLES[(ROLES.indexOf(encounterRole(doc))+1)%ROLES.length],[doc]);draw();}catch(err){ui.notifications.error(err.message);}finally{control.disabled=!!doc.getFlag(ID,"corpseLoot")?.status;}});
 column.append(control);
});
