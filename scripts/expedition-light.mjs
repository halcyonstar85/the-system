import {remainingLight,tokenLightState,lightSpell} from "./expedition-light-rules.mjs";
import {isTorch} from "./expedition-gear.mjs";
import {inventorySupplyAvailable} from "./inventory-storage.mjs";
import {cacheInventoryTransaction} from "./professions.mjs";

const ID="the-system",FLAG="expeditionLighting",REQUEST="expeditionLightRequest",CHANNEL="module.the-system";
const gm=()=>game.users.activeGM??game.users.find(u=>u.active&&u.isGM);
const authority=()=>gm()?.id===game.user.id;
const state=t=>t.getFlag(ID,FLAG);
const now=t=>({worldTime:Number(game.time.worldTime??0),turn:game.journal.get(t.parent?.getFlag(ID,"expeditionJournal"))?.getFlag(ID,"expedition")?.turn??t.parent?.getFlag(ID,"dungeonTurnActions")?.turn??null,journalId:t.parent?.getFlag(ID,"expeditionJournal")??null});
const active=t=>(state(t)?.sources??[]).filter(s=>remainingLight(s,now(t))>0);
const owned=(t,u)=>!!t?.actor?.testUserPermission(u,"OWNER");
const allTokens=()=>[...game.scenes].flatMap(scene=>[...scene.tokens]);
const keys=["bright","dim","angle"];
const snapshot=t=>Object.fromEntries(keys.map(k=>[k,t.light[k]]));
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let queue=Promise.resolve();
const serialize=fn=>{const result=queue.then(fn);queue=result.catch(()=>{});return result;};
async function write(t,sources){
 const previous=state(t),base=previous?.base??snapshot(t);
 const light=tokenLightState(base,sources),patch=Object.fromEntries(keys.map(k=>["light."+k,light[k]]));
 if(sources.length)patch["flags."+ID+"."+FLAG]={base,sources};
 else patch["flags."+ID+".-="+FLAG]=null;
 await t.update(patch);
}
function minutes(source,t){return Math.ceil(remainingLight(source,now(t))/60);}
export function tokenLightsHTML(t){
 const sources=active(t);return sources.length?'<small class="ts-dt-light">'+sources.map(s=>esc((s.kind==="torch"?"Torch":"Light")+" · "+minutes(s,t)+"m")).join(" / ")+'</small>':"";
}
async function act(user,request){
 if(!authority()||!user?.active)throw Error("An active GM must manage expedition lighting.");
 const scene=game.scenes.get(request.scene),source=scene?.tokens.get(request.source),target=scene?.tokens.get(request.target??request.source);
 if(!source||!target||!owned(source,user)||source.hidden&&!user.isGM||user.viewedScene&&user.viewedScene!==scene.id)throw Error("Select an owned token on your current scene.");
 const sources=active(target);
 if(request.action==="torch"){
  if(target!==source)throw Error("A torch must be carried by your selected token.");
  const lit=sources.find(s=>s.kind==="torch");
  if(lit){await write(target,sources.filter(s=>s!==lit));return "Torch extinguished.";}
  const torch=[...source.actor.items].find(i=>isTorch(i)&&Number(i.system.quantity)>0&&inventorySupplyAvailable(i));
  if(!torch)throw Error("No accessible torch. Move one to your prepared inventory or external torch rack.");
  await cacheInventoryTransaction(source.actor,tx=>{const row=tx.items.find(i=>i._id===torch.id);if(!row||!isTorch(row))throw Error("Torch no longer available.");tx.take(row,1);});
  try{await write(target,[...sources,{kind:"torch",...now(target)}]);}
  catch(error){console.error(ID,"Torch consumed but light update failed",error);throw Error("Torch consumed but token lighting failed. Ask the GM to inspect the token.");}
  return "Torch lit · 60 minutes.";
 }
 if(request.action==="dismiss"){
  const caster=source.actor.uuid;
  for(const t of allTokens()){const rows=active(t);if(rows.some(s=>s.kind==="light"&&s.caster===caster))await write(t,rows.filter(s=>s.kind!=="light"||s.caster!==caster));}
  return "Light dismissed.";
 }
 if(request.action!=="light"||!source.actor.items.some(lightSpell))throw Error("The caster does not know Light.");
 if(!user.isGM){
  if(target.hidden||target.disposition<0)throw Error("The GM must resolve a hostile target’s Dexterity save and apply Light.");
  const a=source.object,b=target.object;
  if(source!==target&&(!a||!b||canvas.scene?.id!==scene.id||Number(canvas.grid.measurePath([a.center,b.center]).distance)>Number(canvas.scene.grid.distance??5)+0.01||source.elevation!==target.elevation))throw Error("Light requires touching the target. Move adjacent or ask the GM to resolve the spell.");
 }
 const caster=source.actor.uuid;
 for(const t of allTokens()){
  const rows=active(t);if(t!==target&&rows.some(s=>s.kind==="light"&&s.caster===caster))await write(t,rows.filter(s=>s.kind!=="light"||s.caster!==caster));
 }
 await write(target,[...sources.filter(s=>s.kind!=="light"||s.caster!==caster),{kind:"light",caster,...now(target)}]);
 return "Light applied · 60 minutes.";
}
const pending=new Map();
async function request(source,action,target=source){
 const data={id:foundry.utils.randomID(24),scene:source.parent.id,source:source.id,target:target.id,action};
 if(authority())return ui.notifications.info(await serialize(()=>act(game.user,data)));
 if(!gm())throw Error("An active GM is required.");
 const reply=new Promise((resolve,reject)=>{const timer=setTimeout(()=>{pending.delete(data.id);reject(Error("No GM response; inspect token lighting before retrying."));},20000);pending.set(data.id,{resolve,reject,timer});});
 try{await game.user.setFlag(ID,REQUEST,data);}catch(e){const r=pending.get(data.id);if(r){clearTimeout(r.timer);pending.delete(data.id);r.reject(e);}}
 return ui.notifications.info(await reply);
}
Hooks.on("updateUser",(user,changes,options,userId)=>{
 if(!authority()||user.id!==userId)return;
 const path="flags."+ID+"."+REQUEST;
 if(!foundry.utils.hasProperty(changes,path)&&!Object.hasOwn(changes,path)&&!Object.hasOwn(changes,path+".id"))return;
 const r=user.getFlag(ID,REQUEST);if(!r?.id)return;
 void serialize(()=>act(user,r)).then(result=>game.socket.emit(CHANNEL,{type:"expeditionLightReply",id:r.id,userId:user.id,result}),e=>game.socket.emit(CHANNEL,{type:"expeditionLightReply",id:r.id,userId:user.id,error:e.message}));
});
function expire(){if(!authority())return;void serialize(async()=>{for(const t of allTokens()){const saved=state(t);if(!saved?.sources?.length)continue;const rows=active(t);if(rows.length!==saved.sources.length)await write(t,rows);}}).catch(e=>console.warn(ID,"Light expiry",e));}
Hooks.once("ready",()=>{game.modules.get(ID).api??={};game.modules.get(ID).api.tokenLightsHTML=tokenLightsHTML;game.socket.on(CHANNEL,r=>{if(r?.type!=="expeditionLightReply"||r.userId!==game.user.id)return;const p=pending.get(r.id);if(!p)return;pending.delete(r.id);clearTimeout(p.timer);r.error?p.reject(Error(r.error)):p.resolve(r.result);});expire();});
Hooks.on("updateWorldTime",expire);
Hooks.on("updateJournalEntry",j=>{if(j.getFlag(ID,"expedition"))expire();});
Hooks.on("userConnected",expire);
function sourceToken(actor){return canvas?.tokens?.controlled?.find(t=>t.actor?.uuid===actor.uuid)?.document??canvas?.scene?.tokens?.find(t=>t.actor?.uuid===actor.uuid&&!t.hidden);}
function hudButton(root,icon,label,callback){
 const b=root.ownerDocument.createElement("button");b.type="button";b.className="control-icon ts-token-light";b.title=label;b.setAttribute("aria-label",label);b.innerHTML='<i class="fas fa-'+icon+'"></i>';
 b.addEventListener("click",e=>{e.preventDefault();e.stopPropagation();b.disabled=true;Promise.resolve(callback()).catch(err=>ui.notifications.warn(err.message)).finally(()=>{b.disabled=false;canvas.tokens.hud?.render?.();});});return b;
}
Hooks.on("renderTokenHUD",(hud,html)=>{
 const root=html?.nodeType===1?html:html?.[0],t=hud.document??hud.object?.document;if(!root||!t?.actor||!owned(t,game.user))return;
 root.querySelector(".ts-token-light-controls")?.remove();
 const row=root.ownerDocument.createElement("div");row.className="ts-token-light-controls";const sources=active(t),lit=sources.find(s=>s.kind==="torch");
 row.append(hudButton(root,"fire",lit?"Extinguish torch · "+minutes(lit,t)+"m":"Light torch (consume one)",()=>request(t,"torch")));
 const spell=t.actor.items.find(lightSpell);
 if(spell){row.append(hudButton(root,"lightbulb","Cast Light on carried object",()=>spell.use()));row.append(hudButton(root,"ban","Dismiss this caster’s Light",()=>request(t,"dismiss")));if(game.user.isGM)row.append(hudButton(root,"sun","Apply Light after adjudicating touch / save",async()=>{const targets=[...game.user.targets].map(x=>x.document).filter(x=>x.parent?.id===t.parent.id);if(targets.length!==1)throw Error("Target exactly one token.");if(await foundry.applications.api.DialogV2.confirm({window:{title:"Apply Light"},content:"<p>Confirm the caster touched the object and any required Dexterity save failed.</p>",rejectClose:false}))await request(t,"light",targets[0]);}));}
 const col=root.querySelector(".col.right,.right");(col??root).append(row);
});
// dnd5e 6.0.6 emits this hook after creating the native usage card. Use the
// caster's own token or one targeted token; the GM adjudicates hostile saves.
Hooks.on("dnd5e.postCreateUsageMessage",(activity,card)=>{
 const item=activity?.item,actor=item?.actor;
 if(!lightSpell(item)||!actor?.isOwner||!canvas?.ready||!card?.id)return;
 const source=sourceToken(actor);if(!source)return;
 const targets=[...game.user.targets].map(t=>t.document).filter(t=>t.parent?.id===source.parent.id);
 if(targets.length>1){ui.notifications.warn("Light affects one touched object. Target one token and cast again.");return;}
 const target=targets[0]??source;
 if(target.disposition<0&&target!==source){ui.notifications.info("GM: resolve the Dexterity save, then use the caster’s Light application control.");return;}
 void request(source,"light",target).catch(e=>ui.notifications.warn(e.message));
});
