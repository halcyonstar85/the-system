import {observedAttack,addObservedAttack,harvestedFrom,creatureKey,creatureProfile,crLabel,defeatedCreatures,mergeHuntLog,huntIdentityIndex,reconcileHuntLog,knowledgeLevel,visibleKnowledge,BOSS_VISION_KEY,bossVisionBook} from "./hunting-rules.mjs";
import {encounterRole} from "./progression-loot.mjs";
import {registerWindow,raiseWindow} from "./window-manager.mjs";
import {mapToClient,canvasView} from "./map-geometry.mjs";
import {npcDefeated,visibleNpcToken,huntingViewer,ownedSceneHuntingActors} from "./npc-token-state.mjs";
const ID="the-system",LOG="huntingLog",VISION="bossVisionTargets",ATTACKS="huntingObservedAttacks";
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const gm=()=>game.users.activeGM??game.users.find(u=>u.active&&u.isGM);
const authority=()=>game.user.isGM&&gm()?.id===game.user.id;
const log=a=>a?.getFlag(ID,LOG)??{entries:{},credited:{}};
const windows=new Map(),snapshots=new Map(),pending=new Map(),overlays=new Map(),nativeBars=new Map();
let queued=false,reconcileQueued=false,reconciled=false;
const encounterAttacks=new Map(),attackWrites=new Map();
function observations(c){
 const persisted=c.getFlag(ID,ATTACKS)??{},local=encounterAttacks.get(c.id)??{},merged={...persisted};
 for(const [token,attacks] of Object.entries(local))merged[token]={...merged[token],...attacks};
 return merged;
}
Hooks.on("createChatMessage",message=>{
 if(!authority())return;
 const sceneId=message.speaker?.scene;
 const encounters=Array.from(game.combats??[]).filter(c=>c.started&&(!sceneId||(c.scene?.id??c.scene)===sceneId));
 const matches=encounters.map(c=>({c,observation:observedAttack(message,c.combatants,c.scene?.id??c.scene)})).filter(x=>x.observation);
 if(matches.length!==1)return;
 const {c,observation}=matches[0];
 encounterAttacks.set(c.id,addObservedAttack(observations(c),observation));
 // Serialize writes and retain the local snapshot so immediate combat deletion
 // cannot race the last observation. Persist for reloads and GM handover.
 const previous=attackWrites.get(c.id)??Promise.resolve();
 const task=previous.catch(()=>{}).then(async()=>{
  if(!game.combats.get(c.id)||!authority())return;
  await c.setFlag(ID,ATTACKS,observations(c));
 }).catch(e=>console.warn(ID,"Hunting Log attack observation",e));
 attackWrites.set(c.id,task);task.finally(()=>{if(attackWrites.get(c.id)===task)attackWrites.delete(c.id);});
});
function snapshot(c){if(!c?.started&&!(Number(c?.round)>0))return null;const rows=[...c.combatants],profiles=defeatedCreatures(rows,t=>encounterRole(t)==="boss",observations(c)),actors=[...new Map(rows.filter(x=>x.actor?.type==="character").map(x=>[x.actor.uuid,x.actor])).values()];return {id:c.uuid??c.id,profiles,actors};}
function queueLogUpdate(actor,edit){
 const key=actor.uuid,previous=pending.get(key)??Promise.resolve();
 const task=previous.then(async()=>{
  if(!authority())return;
  const prior=log(actor),next=edit(prior);
  if(!next)return;
  const entries={...next.entries};
  for(const entry of Object.keys(prior.entries??{}))if(!Object.hasOwn(entries,entry))entries["-="+entry]=null;
  await actor.setFlag(ID,LOG,{...next,entries});
 }).catch(e=>console.error(ID,"Hunting Log update",e));
 pending.set(key,task);
 task.finally(()=>{if(pending.get(key)===task)pending.delete(key);});
}
function award(s){
 if(!authority()||!s?.profiles.length)return;
 for(const actor of s.actors)queueLogUpdate(actor,prior=>mergeHuntLog(prior,s.profiles,s.id));
}
function hasLegacyHistory(actor){
 const entries=Object.entries(log(actor).entries??{});
 if(!entries.length)return false;
 if(entries.some(([key])=>key.includes("%7C")))return true;
 const linked=new Set(entries.flatMap(([,entry])=>entry.legacyKeys??[]));
 return Object.values(actor.getFlag(ID,"professions")?.claims??{}).some(claim=>{
  const key=claim?.huntingHarvest?.creature;
  return key?.includes("%7C")&&!linked.has(key);
 });
}
function scheduleReconciliation(){
 if(!game.ready)return;
 if(!authority()){reconciled=false;return;}
 if(reconciled||reconcileQueued)return;
 reconcileQueued=true;
 requestAnimationFrame(()=>{
  reconcileQueued=false;
  if(!authority())return;
  try{
   const tokens=[...game.scenes].flatMap(scene=>[...scene.tokens]);
   const characters=new Map();
   for(const actor of [...game.actors,...tokens.filter(t=>t.actorLink===false&&t.baseActor?.type==="character").map(t=>t.actor)]){
    if(actor?.type==="character"&&hasLegacyHistory(actor))characters.set(actor.uuid,actor);
   }
   if(characters.size){
    const expeditions=[...game.journal].map(j=>j.getFlag(ID,"expedition")).filter(Boolean);
    const identities=huntIdentityIndex({actors:game.actors,tokens,expeditions});
    for(const actor of characters.values())queueLogUpdate(actor,prior=>reconcileHuntLog(prior,identities,actor.getFlag(ID,"professions")?.claims));
   }
   reconciled=true;
  }catch(e){console.warn(ID,"Hunting Log history reconciliation",e);}
 });
}
Hooks.on("preDeleteCombat",c=>{if(authority()){const s=snapshot(c);if(s)snapshots.set(c.id,s);}});
Hooks.on("deleteCombat",c=>{if(authority()){award(snapshots.get(c.id)??snapshot(c));snapshots.delete(c.id);}encounterAttacks.delete(c.id);schedule();});
Hooks.on("combatEnd",c=>{if(authority())award(snapshots.get(c.id)??snapshot(c));schedule();});
function currentCombat(){const c=game.combat;return c?.started&&(!c.scene||c.scene.id===canvas?.scene?.id)?c:null;}
function viewer(){return huntingViewer(game.user,canvas?.tokens?.placeables,canvas?.tokens?.controlled);}
const visible=visibleNpcToken;
function revealActive(a,t){const c=currentCombat(),r=a?.getFlag(ID,VISION);return !!(c&&r?.combat===(c.uuid??c.id)&&r.targets?.includes(t.document.uuid)&&a.items.some(i=>i.getFlag(ID,"bookKey")===BOSS_VISION_KEY));}
const damageIcons={acid:"flask",bludgeoning:"hammer",cold:"snowflake",fire:"fire",force:"burst",lightning:"bolt",necrotic:"skull",piercing:"location-arrow",poison:"skull-crossbones",psychic:"brain",radiant:"sun",slashing:"slash",thunder:"cloud-bolt"};
const damageLabel=k=>CONFIG.DND5E?.damageTypes?.[k]?.label??CONFIG.DND5E?.damageTypes?.[k]??k;
function traitHTML(values,kind){return values.map(k=>'<span class="ts-hunt-trait '+kind+'" title="'+esc(kind+": "+damageLabel(k))+'">'+(damageIcons[k]?'<i class="fas fa-'+damageIcons[k]+'"></i>':esc(damageLabel(k)))+'</span>').join("");}
function restoreBars(t){const row=nativeBars.get(t);if(row){if(!row.bars.destroyed)row.bars.visible=row.visible;nativeBars.delete(t);}}
function hideBars(t){if(!t.bars)return;const prior=nativeBars.get(t);if(prior?.bars!==t.bars){restoreBars(t);nativeBars.set(t,{bars:t.bars,visible:t.bars.visible});}t.bars.visible=false;}
function remove(t){overlays.get(t)?.remove();overlays.delete(t);restoreBars(t);}
function clear(){for(const t of new Set([...overlays.keys(),...nativeBars.keys()]))remove(t);}
function refresh(){
 queued=false;if(!canvas?.ready||!canvas.scene){clear();return;}
 const a=viewer(),live=new Set(canvas.tokens?.placeables??[]),gmOverview=game.user.isGM&&!a;
 const viewers=a?[a]:gmOverview?ownedSceneHuntingActors(live):[];
 for(const t of new Set([...overlays.keys(),...nativeBars.keys()]))if(!live.has(t)||t.actor?.type!=="npc")remove(t);
 for(const t of live){
  if(t.actor?.type!=="npc")continue;
  const key=creatureKey(t.actor,t.document),boss=encounterRole(t.document)==="boss";
  const count=Math.max(0,...viewers.map(character=>Number(log(character).entries?.[key]?.count)||0));
  const k=visibleKnowledge(count,boss,viewers.some(character=>revealActive(character,t)));
  // GM overview uses the knowledge of characters on the current scene; keep
  // the existing native GM behavior for undiscovered creatures.
  if(gmOverview&&!k.hp){remove(t);continue;}
  // Never let native token HP bars bypass player character knowledge.
  hideBars(t);
  if(!viewers.length||!visible(t)||!k.hp||npcDefeated(t.document)){overlays.get(t)?.remove();overlays.delete(t);continue;}
  const h=t.actor.system.attributes.hp,pct=Math.max(0,Math.min(100,100*(Number(h.value)||0)/Math.max(1,Number(h.max)||1)));
  const profile=creatureProfile(t.actor,boss,t.document),pos=mapToClient(canvas,{x:t.center.x,y:Number(t.y)-8},canvasView(canvas));
  if(!pos){overlays.get(t)?.remove();overlays.delete(t);continue;}
  let el=overlays.get(t);if(!el){el=document.createElement("div");el.className="ts-hunt-marker";document.body.append(el);overlays.set(t,el);}
  const edge=mapToClient(canvas,{x:t.center.x+Number(t.w)/2,y:Number(t.y)-8},canvasView(canvas));
  el.style.left=pos.x+"px";el.style.top=pos.y+"px";el.style.width=Math.max(k.ac?112:k.cr?88:64,Math.min(190,edge?Math.abs(edge.x-pos.x)*2:100))+"px";
  const html='<div class="ts-hunt-vitals'+(Number(t.document.disposition)<0?' ts-hunt-hostile':'')+'">'+(k.cr?'<small class="ts-hunt-cr">CR '+esc(crLabel(profile.cr))+'</small>':'')+'<div class="ts-hunt-hp"><b style="width:'+pct+'%"></b></div>'+(k.ac?'<small class="ts-hunt-ac" title="Armor Class" aria-label="Armor Class '+esc(profile.ac)+'"><svg viewBox="0 0 32 36" aria-hidden="true"><path d="M16 2 29 6v12c0 7-6 12-13 16C9 30 3 25 3 18V6Z" fill="#304657" stroke="#9ab3c3" stroke-width="1.5"/><path d="M16 5 26 8v10c0 5-4 9-10 13" fill="none" stroke="#d3e9f5" stroke-opacity=".25"/></svg><span>'+esc(profile.ac)+'</span></small>':'')+'</div>'+(k.traits?'<div class="ts-hunt-traits">'+traitHTML(profile.resistances,"resistance")+traitHTML(profile.weaknesses,"weakness")+traitHTML(profile.immunities,"immunity")+'</div>':'');
  if(el._signature!==html){el.innerHTML=html;el._signature=html;}
 }
}
function schedule(){if(queued)return;queued=true;requestAnimationFrame(()=>{try{refresh();}catch(e){queued=false;console.warn(ID,"Hunting Log markers",e);}});}
function attacksHTML(entry){
 const attacks=entry.attacks??[];
 return '<div class="ts-hunt-harvest"><h4>Observed Attacks</h4>'+(attacks.length?'<div class="ts-hunt-materials">'+attacks.map(m=>'<div class="ts-hunt-material"><img src="'+esc(m.img??"icons/svg/sword.svg")+'" alt=""><div><b>'+esc(m.name)+'</b><small>'+esc(m.kind==="save"?"Saving throw ability":"Attack")+'</small></div></div>').join("")+'</div>':'<small>No attacks observed against the party yet.</small>')+'</div>';
}
function harvestHTML(a,entry){
 const materials=harvestedFrom(a.getFlag(ID,"professions")?.claims,entry.key,entry.legacyKeys);
 return '<div class="ts-hunt-harvest"><h4>Harvested Materials</h4>'+(materials.length?'<div class="ts-hunt-materials">'+materials.map(m=>'<div class="ts-hunt-material"><img src="'+esc(m.img??"icons/svg/item-bag.svg")+'" alt=""><div><b>'+esc(m.name)+'</b><small>'+esc(m.rarity)+' · Total recovered: '+esc(m.quantity)+'</small></div></div>').join("")+'</div>':'<small>No materials personally recovered and recorded yet.</small>')+'</div>';
}
function renderLog(w){const rows=Object.values(log(w.actor).entries??{}).filter(r=>String(r.name).toLowerCase().includes(w.search.toLowerCase())).sort((a,b)=>a.name.localeCompare(b.name));w.root.querySelector(".ts-hunt-count").textContent=Object.keys(log(w.actor).entries??{}).length+" discovered creatures";w.root.querySelector(".ts-hunt-list").innerHTML=rows.map(r=>{const k=knowledgeLevel(r.count),next=k===1?5:k===2?10:null;return '<article><img src="'+esc(r.img)+'" alt=""><div><h3>'+esc(r.name)+'</h3><small>'+esc([r.type,r.size,r.boss?"Boss":null].filter(Boolean).join(" · "))+'</small><p>CR '+esc(crLabel(r.cr))+' · '+r.count+' defeated'+(k>=2?' · AC '+esc(r.ac):'')+'</p>'+(k>=3?'<div class="ts-hunt-details"><span>Resistances: '+esc(r.resistances.map(damageLabel).join(", ")||"None")+'</span><span>Weaknesses: '+esc(r.weaknesses.map(damageLabel).join(", ")||"None")+'</span><span>Immunities: '+esc(r.immunities.map(damageLabel).join(", ")||"None")+'</span></div>':'<small>'+ (next-r.count)+' more defeat'+(next-r.count===1?'':'s')+' to unlock '+(k===1?'Armor Class':'resistances & weaknesses')+'</small>')+attacksHTML(r)+harvestHTML(w.actor,r)+'</div></article>';}).join("")||'<p>No matching defeated creatures recorded.</p>';}
export function openHuntingLog(a){if(!a?.isOwner)return;const old=windows.get(a.uuid);if(old?.root.isConnected){old.root.classList.remove("collapsed");raiseWindow(old.root);return old.root;}
 const root=document.createElement("section");root.className="ccs-cs ts-hunt-window";root.style.left=Math.max(8,(innerWidth-520)/2)+"px";root.style.top=Math.max(8,(innerHeight-600)/2)+"px";
 root.innerHTML='<header><span>◆ HUNTING LOG · '+esc(a.name)+'</span><div><button type="button" data-hunt="min" title="Minimize"><i class="fas fa-minus"></i></button><button type="button" data-hunt="close" title="Close"><i class="fas fa-xmark"></i></button></div></header><div class="ts-hunt-body"><input type="search" placeholder="Search creatures"><small class="ts-hunt-count"></small><div class="ts-hunt-list"></div></div>';
 const w={actor:a,root,search:""};windows.set(a.uuid,w);document.body.append(root);registerWindow(root,"hunting-log",{actor:a});renderLog(w);
 root.querySelector("input").addEventListener("input",e=>{w.search=e.target.value;renderLog(w);});root.addEventListener("click",e=>{const b=e.target.closest("[data-hunt]");if(b?.dataset.hunt==="close"){root.remove();windows.delete(a.uuid);}else if(b?.dataset.hunt==="min")root.classList.toggle("collapsed");});
 const header=root.querySelector("header");header.addEventListener("pointerdown",e=>{if(e.button!==0||e.target.closest("button")||root.classList.contains("ccs-external-window"))return;const r=root.getBoundingClientRect(),dx=e.clientX-r.left,dy=e.clientY-r.top;header.setPointerCapture(e.pointerId);const move=e=>{root.style.left=Math.max(0,Math.min(innerWidth-80,e.clientX-dx))+"px";root.style.top=Math.max(0,Math.min(innerHeight-35,e.clientY-dy))+"px";};header.addEventListener("pointermove",move);header.addEventListener("lostpointercapture",()=>header.removeEventListener("pointermove",move),{once:true});});return root;}
export async function useBossVision(a){if(!a?.isOwner||!a.items.some(i=>i.getFlag(ID,"bookKey")===BOSS_VISION_KEY))throw Error("Learn Boss Vision first.");const c=currentCombat();if(!c||!c.combatants.some(x=>x.actor?.uuid===a.uuid))throw Error("Boss Vision requires an active encounter.");const targets=[...game.user.targets];if(targets.length!==1)throw Error("Target exactly one boss.");const t=targets[0];if(t.actor?.type!=="npc"||encounterRole(t.document)!=="boss"||!visible(t)||!c.combatants.some(x=>x.token?.uuid===t.document.uuid))throw Error("Target a visible boss in your encounter.");const id=c.uuid??c.id,old=a.getFlag(ID,VISION);await a.setFlag(ID,VISION,{combat:id,targets:[...new Set([...(old?.combat===id?old.targets??[]:[]),t.document.uuid])]});ui.notifications.info("// BOSS VISION // Vital-sign display unlocked for "+t.name+".");schedule();}
Hooks.on("dnd5e.preUseActivity",activity=>{const i=activity?.item;if(i?.getFlag(ID,"bookKey")!==BOSS_VISION_KEY)return;useBossVision(i.actor).catch(e=>ui.notifications.error(e.message));return false;});
Hooks.on("updateActor",a=>{const w=windows.get(a.uuid);if(w?.root.isConnected)renderLog(w);schedule();});
Hooks.on("deleteActor",a=>{windows.get(a.uuid)?.root.remove();windows.delete(a.uuid);schedule();});
for(const hook of ["canvasReady","canvasPan","controlToken","updateToken","refreshToken","drawToken","createToken","deleteToken","sightRefresh","updateCombat","createCombatant","updateCombatant","deleteCombatant","updateUser","createItem","deleteItem","updateItem","createActiveEffect","updateActiveEffect","deleteActiveEffect","visibilityRefresh"])Hooks.on(hook,schedule);
Hooks.on("canvasTearDown",clear);
Hooks.on("userConnected",scheduleReconciliation);
Hooks.on("canvasReady",scheduleReconciliation);
Hooks.once("ready",()=>{Object.assign(game.modules.get(ID).api??={},{openHuntingLog,useBossVision});scheduleReconciliation();schedule();});
