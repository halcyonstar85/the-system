import {rollReviveCrystal,reviveCrystal} from "./revive-rules.mjs";
import {packedItemAccess} from "./inventory-storage.mjs";
import {npcDefeated,visibleNpcToken,corpseChestFloor,corpseParticipantToken} from "./npc-token-state.mjs";
import {physicalCorpseItem,validCorpseLootRow,sanitizeCorpseLoot} from "./corpse-item-policy.mjs";
import {tileContains,tileCenter} from "./map-geometry.mjs";
import {anchorPartySearch} from "./party-search-position.mjs";
import {searchIdentity,searchMember,searchMemberKey,joinSearch,leaveSearch,partyInvestigation} from "./party-investigation.mjs";
import {encounterRole,rollProgressionKind,chooseProgressionReward} from "./progression-loot.mjs";
import {resolveLootBestiary,rollBestiaryLoot} from "./loot-bestiary.mjs";
import {lootProfile,lootOdds,lootTier,rollLootPlan,withinLootRange,chestPlacement,themedRecipeDrops} from "./corpse-loot-tables.mjs";
import {readCreature} from "./material-origins.mjs";
import {itemRarity,normalizeRarity,rarityAttribute,nativeItemRarity} from "./item-rarity-frame.mjs";
import {lootTooltipData,installLootTips} from "./loot-tooltip.mjs";
import {needsLootVariant} from "./loot-variants.mjs";
import {dropSource,validDropTarget,canDropItem,droppedItemData,settleLootClaim,nearbyGroundChest,createGroundDropQueue} from "./ground-loot.mjs";
const ID="the-system",CORPSE="corpseLoot",CHEST="lootChest",CHANNEL="module."+ID;
const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const clone=x=>foundry.utils.deepClone(x),uid=()=>foundry.utils.randomID(24);
const currencyNames={cp:"Copper",sp:"Silver",ep:"Electrum",gp:"Gold",pp:"Platinum"};
const dead=npcDefeated;
const isFriendly=t=>Number(t.disposition)===1;
const flag=(d,k)=>d?.getFlag(ID,k);
const pointIn=(point,t,g,tile=false)=>point.x>=Number(t.x)&&point.x<=Number(t.x)+Number(t.width)*(tile?1:g)&&point.y>=Number(t.y)&&point.y<=Number(t.y)+Number(t.height)*(tile?1:g);
const tokenVisible=visibleNpcToken;
const cap=s=>String(s??"").replace(/^./,c=>c.toUpperCase());
const chestImage="modules/the-system/assets/professions/loot-chest.svg";
// NPC equipment and carried goods are fixed drops independent of Investigation.
export function guaranteedCorpseItems(actor,makeId=uid){
 const rows=[];
 for(const source of actor?.items??[]){
  if(!physicalCorpseItem(source,{guaranteed:true}))continue;
  const quantity=Number(source.system?.quantity??1);
  if(!Number.isSafeInteger(quantity)||quantity<1)continue;
  const item=droppedItemData(source.toObject?.()??source,quantity);
  if(item.flags?.[ID])for(const key of ["inventoryBagSlot","inventoryBaseBackpack","inventoryStarterBackpack"])delete item.flags[ID][key];
  rows.push({id:makeId(),kind:"item",quantity,item,guaranteed:true});
 }
 return rows;
}
export const isEmptyLootChest=data=>!!data&&!data.pending&&Array.isArray(data.rows)&&!data.rows.some(row=>Number(row.quantity)>0);
export function corpseLootStatus(state,chest){
 return chest&&!isEmptyLootChest(chest)?{label:"Open Loot Chest",detail:"Collect the remaining shared loot"}:chest?{label:"Loot searched",detail:"All treasure has been collected",disabled:true}:state?.status==="complete"?{label:"Loot searched",detail:"This corpse has already been searched",disabled:true}:state?.status==="pending"?{label:"Loot search pending",detail:"GM review required",disabled:true}:state?.status==="ready"?{label:"Recover Loot Chest",detail:"Use the original Investigation result"}:state?.status==="recruiting"?{label:"Party Search",detail:"Join or manage the active search"}:{label:"Loot",detail:"Lead a party Investigation search"};
}
export function corpseHasActions(state,chest,harvest){return !corpseLootStatus(state,chest).disabled||!!harvest?.allowed;}
function summary(data,a,userId){
 return {name:data.name,ground:!!data.ground,investigation:data.investigation,rows:(data.rows??[]).filter(r=>r.quantity>0&&(data.ground||validCorpseLootRow(r))).map(r=>({id:r.id,kind:r.kind,name:r.kind==="currency"?currencyNames[r.currency]+" Pieces":(r.item.system?.identified===false&&!game.users.get(userId)?.isGM?r.item.system.unidentified?.name||"Unidentified item":r.item.name),img:r.kind==="currency"?"icons/svg/coins.svg":r.item.img,rarity:r.kind==="currency"?"common":itemRarity(r.item,game.users.get(userId)?.isGM===true)||"common",quantity:r.quantity,tooltip:lootTooltipData(r,a?.getFlag(ID,"professions"),{revealAll:game.users.get(userId)?.isGM===true})})),pending:!!data.pending};
}
function dialog(title,body,modal=true){
 const el=document.createElement("dialog");el.className="ts-loot-dialog";el.innerHTML='<header><b>'+esc(title)+'</b><button type="button" data-close aria-label="Close">×</button></header><main>'+body+'</main>';document.body.append(el);el.querySelector("[data-close]").onclick=()=>el.close();el.addEventListener("close",()=>el.remove(),{once:true});if(modal)el.showModal();else el.show();return el;
}
function selectAction(name,canHarvest,lootStatus){
 return new Promise(resolve=>{let action=null;const el=dialog(name,'<div class="ts-corpse-options"><button type="button" data-action="loot" '+(lootStatus.disabled?"disabled":"")+'><img src="'+chestImage+'" alt=""><span><b>'+esc(lootStatus.label)+'</b><small>'+esc(lootStatus.detail)+'</small></span></button><button type="button" data-action="harvest" '+(!canHarvest.allowed?"disabled":"")+'><i class="fas fa-hand"></i><span><b>Harvest</b><small>'+esc(canHarvest.allowed?"Recover anatomical materials":canHarvest.reason)+'</small></span></button></div>');el.addEventListener("click",e=>{const b=e.target.closest("[data-action]");if(!b||b.disabled)return;action=b.dataset.action;el.close();});el.addEventListener("close",()=>resolve(action),{once:true});});
}
export function createCorpseLoot(api){
 const pending=new Map(),locks=new Set(),openWindows=new Map(),fading=new Set(),searchWindows=new Map(),invited=new Set(),queueGroundDrop=createGroundDropQueue();let installed=false;
 const gm=()=>game.users.activeGM??game.users.find(u=>u.active&&u.isGM);
 const notify=msg=>ui.notifications.warn(msg);
 function accessibleCharacter(a,scene,target,userId,tile=false){
  const user=game.users.get(userId);if(!user?.active||a?.type!=="character"||!a.testUserPermission(user,"OWNER"))throw Error("An owned character is required.");
  if(!scene||target.hidden&&!user.isGM)throw Error("This target is unavailable.");
  const g=Number(scene.grid?.size)||100;
  const tokens=[...scene.tokens].filter(t=>corpseParticipantToken(t,a,scene));
  if(!tokens.some(t=>withinLootRange(t,tile?{x:target.x,y:target.y,width:target.width,height:target.height,tile:true}:target,g)))throw Error("Move a friendly character within two grid squares.");
  return true;
 }
 function findChest(scene,corpseUuid){return [...scene.tiles].find(t=>flag(t,CHEST)?.corpse===corpseUuid);}
 // Fade through synchronized tile opacity changes, then remove the actual tile.
 // An interrupted transfer is never treated as empty, and the original corpse
 // stays searched even after the last remaining chest has disappeared.
 function fadeEmptyChest(tile){
  const scene=tile?.parent,key=tile?.uuid;if(!key||!scene||gm()?.id!==game.user.id||fading.has(key)||!isEmptyLootChest(flag(tile,CHEST)))return;
  fading.add(key);
  const current=()=>scene.tiles.get(tile.id);
  const ready=()=>gm()?.id===game.user.id&&isEmptyLootChest(flag(current(),CHEST));
  const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  void (async()=>{
   if(!ready())return;
   const data=flag(current(),CHEST),corpse=data.corpse?await fromUuid(data.corpse):null;
   if(corpse?.documentName==="Token"&&flag(corpse,CORPSE)?.status!=="complete"){
    await corpse.setFlag(ID,CORPSE,{version:1,status:"complete",name:data.name,investigation:data.investigation,chest:null,rows:[]});
   }
   if(!ready())return;
   const alpha=Math.max(0,Math.min(1,Number(current().alpha??1)));
   // Leave time for the final receipt and reward graphic to reach the client.
   await delay(150);
   for(let step=1;step<=8;step++){
    if(!ready())return;
    await current().update({alpha:alpha*(1-step/8)});
    if(step<8)await delay(85);
   }
   await delay(100);
   if(ready())await current().delete();
  })().catch(e=>console.warn(ID,"Empty loot chest cleanup failed",e)).finally(()=>fading.delete(key));
 }
 function cleanEmptyChests(){if(gm()?.id!==game.user.id)return;for(const scene of game.scenes??[])for(const tile of scene.tiles??[]){const data=flag(tile,CHEST);if(data?.ground&&data.pending){const key="chest:"+tile.uuid;if(locks.has(key))continue;locks.add(key);void (async()=>{const current=clone(flag(tile,CHEST));if(!current?.pending)return;const actor=await fromUuid(current.pending.actor);if(actor&&api.receipt(actor,current.pending.id)){await tile.setFlag(ID,CHEST,applyClaim(current,current.pending));fadeEmptyChest(tile);}})().catch(e=>console.warn(ID,"Ground loot recovery",e)).finally(()=>locks.delete(key));}else fadeEmptyChest(tile);}}

 async function generate(info,total,bestiary=api.bestiary(),role="normal"){
  const c=api.catalog(),plan=rollBestiaryLoot(info,total,{materials:c.materials,recipes:c.recipes,runes:api.runes},bestiary),out=[];
  for(const r of plan.rows){
   if(r.kind==="currency"){out.push({...r,id:uid()});continue;}
   let item=null;
   const eligible=d=>physicalCorpseItem(d)&&lootTier(nativeItemRarity(d.system))<=r.cap&&(!r.magic||lootTier(nativeItemRarity(d.system))>=0);
   try{
    if(r.kind==="material")item=api.material(r.id,c.materials[r.id]);
    else if(r.kind==="rune")item=await api.rune(r.id);
    else if(r.kind==="recipe")item=api.recipe(r.id);
    else if(r.kind==="crafted"){
     for(const id of r.candidates.slice(0,8)){try{const data=await api.crafted(id);if(eligible(data)){item=data;break;}}catch(e){console.debug(ID,"Skipped crafted loot",id,e.message);}}
    }else if(r.kind==="native"){
     for(const candidate of r.candidates.slice(0,8)){try{const data=await api.native(candidate.name,candidate.type);if(eligible(data)&&(!r.magic||lootTier(nativeItemRarity(data.system))===lootTier(candidate.tier))){item=data;break;}}catch(e){console.debug(ID,"Skipped unavailable standard loot",candidate.name,e.message);}}
    }
    if(item&&eligible(item)&&!needsLootVariant(item)){item=api.clean(item);if(physicalCorpseItem(item))out.push({id:uid(),kind:"item",quantity:r.quantity,item});}
   }catch(e){console.warn(ID,"Skipped invalid loot entry",r.kind,e.message);}
  }
  // Bonus progression loot is separate from automatic or GM-customized treasure.
  const reward=rollProgressionKind(info,role);
  if(reward)try{
   const item=await chooseProgressionReward(info,role,reward,{packs:game.packs,report:msg=>{console.warn(ID,msg);ui.notifications.warn(msg+" Check Build All Compendiums.");}});
   if(item){const clean=api.clean(item);if(clean.flags?.[ID]?.consumable?.kind!==reward)throw Error("Progression reward metadata did not survive validation.");out.push({id:uid(),kind:"item",quantity:1,item:clean});}
  }catch(e){console.warn(ID,"Progression reward skipped",e);ui.notifications.warn("Could not generate progression reward for "+info.name+": "+e.message);}
  return out;
 }
 async function spawn(corpse,state){
  const scene=corpse.parent,existing=findChest(scene,corpse.uuid);if(existing)return existing;
  state=sanitizeCorpseLoot(state);
   if(!state.rows?.length)return null;
  const g=Number(scene.grid?.size)||100,occupied=[...scene.tokens].map(t=>({x:t.x,y:t.y,width:t.width*g,height:t.height*g})).concat([...scene.tiles].filter(t=>flag(t,CHEST)).map(t=>({x:t.x,y:t.y,width:t.width,height:t.height})));
  const pos=chestPlacement(corpse,scene,occupied),data={version:1,corpse:corpse.uuid,name:state.name,investigation:state.investigation,rows:state.rows,pending:null};
  const [tile]=await scene.createEmbeddedDocuments("Tile",[{...pos,...corpseChestFloor(corpse),texture:{src:chestImage},hidden:false,flags:{[ID]:{[CHEST]:data}}}]);if(!tile)throw Error("Loot generated, but chest placement failed. Click the corpse to recover the same loot.");return tile;
 }
 function searchAccess(a,corpse,userId){
  if(!dead(corpse)||corpse.documentName!=="Token")throw Error("Select a defeated creature.");
  accessibleCharacter(a,corpse.parent,corpse,userId);
  if(Number(a.system?.attributes?.hp?.value??1)<=0)throw Error("An unconscious character cannot search or assist.");
 }
 function requireAuthority(){if(!game.user.isGM||gm()?.id!==game.user.id)throw Error("The active GM changed. Ask the GM to review this search.");}
 function searchLeader(state,a,userId){return state?.leader?.actor===a.uuid&&state.leader.user===userId||!!game.users.get(userId)?.isGM;}
 async function lobbyAction(action,a,corpse,userId,session){
  searchAccess(a,corpse,userId);requireAuthority();
  const key="corpse:"+corpse.uuid;if(locks.has(key))throw Error("This corpse is already being processed.");locks.add(key);
  try{
   const state=flag(corpse,CORPSE);
   if(action==="begin"){
    if(state?.status==="recruiting")return {lobby:state};
    if(state?.status==="complete"||state?.status==="pending"||state?.status==="ready"||findChest(corpse.parent,corpse.uuid))throw Error("This corpse is already being searched or has been searched.");
    const next={version:2,status:"recruiting",session:uid(),leader:searchMember(a,userId),helpers:[],name:corpse.name};
    await corpse.setFlag(ID,CORPSE,next);return {lobby:next};
   }
   if(state?.status!=="recruiting"||session!==state.session)throw Error("That party search is no longer active.");
   if(action==="cancel"){
    if(!searchLeader(state,a,userId))throw Error("Only the search leader or GM can cancel.");
    await corpse.unsetFlag(ID,CORPSE);return {cancelled:true};
   }
   const member=searchMember(a,userId);
   if(action==="leave"&&searchMemberKey(member)===searchMemberKey(state.leader))throw Error("The leader must cancel or start the search.");
   if(action==="leave"&&!game.users.get(userId)?.isGM&&!(state.helpers??[]).some(h=>h.actor===a.uuid&&h.user===userId))throw Error("Only the participating character can leave.");
   const next=action==="join"?joinSearch(state,member):leaveSearch(state,member);
   if(next!==state)await corpse.setFlag(ID,CORPSE,next);
   return {lobby:next};
  }finally{locks.delete(key);}
 }
 async function rollInvestigation(actor,corpse,dc,assist=false){
  const rolls=await actor.rollSkill({skill:"inv",ability:"int"},{configure:false,options:{chooseAbility:false}},{data:{flavor:(assist?"Assist search of ":"Lead search of ")+corpse.name+" — Investigation DC "+dc}});
  const roll=Array.isArray(rolls)?rolls[0]:rolls;
  return roll&&Number.isFinite(Number(roll.total))?Number(roll.total):null;
 }
 async function search(a,corpse,userId,session){
  if(!dead(corpse)||corpse.documentName!=="Token")throw Error("Select a defeated creature.");
  accessibleCharacter(a,corpse.parent,corpse,userId);requireAuthority();
  const key="corpse:"+corpse.uuid;if(locks.has(key))throw Error("This corpse is already being searched.");locks.add(key);
  try{
   let state=flag(corpse,CORPSE),tile=findChest(corpse.parent,corpse.uuid);
   if(tile){const chestKey="chest:"+tile.uuid;if(!locks.has(chestKey)){locks.add(chestKey);try{await sanitizeChest(tile,flag(tile,CHEST));}finally{locks.delete(chestKey);}}if(isEmptyLootChest(flag(tile,CHEST))){fadeEmptyChest(tile);return {empty:true};}return {chest:tile.uuid,view:summary(flag(tile,CHEST),a,userId)};}
   if(state?.status==="complete")return {empty:true};
   if(state?.status==="pending")throw Error("An Investigation check was already started. The GM must review this corpse; it cannot be rolled again.");
   if(state?.status!=="ready"){
    if(state?.status!=="recruiting"||state.session!==session||!searchLeader(state,a,userId))throw Error("Only the party search leader or GM may start the search.");
    const leader=await fromUuid(state.leader.actor);searchAccess(leader,corpse,game.users.get(userId)?.isGM?userId:state.leader.user);
    const info=readCreature(corpse),role=encounterRole(corpse),bestiary=clone(api.bestiary()),dc=resolveLootBestiary(info,api.catalog(),bestiary,api.runes).table.dc;
    const helpers=[],seen=new Set([searchIdentity(leader)]);
    for(const member of state.helpers??[]){
     try{const actor=await fromUuid(member.actor);searchAccess(actor,corpse,member.user);const identity=searchIdentity(actor);if(!identity||identity!==searchMemberKey(member)||seen.has(identity))continue;seen.add(identity);helpers.push({actor,member:searchMember(actor,member.user)});}catch(e){console.debug(ID,"Assistant no longer eligible",member.name,e.message);}
    }
    requireAuthority();
    // Commit the single search before the first roll. No second search can start.
    // If it fails partway it reopens, keeping any finished roll so nobody rerolls.
    const before=state;let investigation=before.investigation??null,leadTotal=before.leadTotal;
    try{
    await corpse.setFlag(ID,CORPSE,{...state,status:"pending",actor:leader.uuid,request:uid()});
    if(!investigation){
    leadTotal=await rollInvestigation(leader,corpse,dc);
    if(!Number.isFinite(leadTotal))throw Error("Lead Investigation did not return a result. Try the search again.");
    const assists=[];
    for(const {actor,member} of helpers){
     requireAuthority();
     try{searchAccess(actor,corpse,member.user);assists.push({...member,total:await rollInvestigation(actor,corpse,dc,true)});}
     catch(e){assists.push({...member,total:null});console.warn(ID,"Investigation assistance unavailable",member.name,e.message);}
    }
    investigation=partyInvestigation({...searchMember(leader,state.leader.user),total:leadTotal},assists,dc);
    }
    requireAuthority();
    const rows=await generate(info,investigation.total,bestiary,role);requireAuthority();
     rows.push(...guaranteedCorpseItems(corpse.actor));
    if(rollReviveCrystal(corpse))rows.push({id:uid(),kind:"item",quantity:1,item:reviveCrystal()});
    // A combat catch is a guaranteed bonus fish after defeat, not a second
    // reward at hook time. The existing shared corpse receipt prevents duplicates.
    const fish=flag(corpse,"combatCatchReward");if(fish){const item=api.clean(clone(fish));rows.push({id:uid(),kind:"item",quantity:1,item});}
    state={version:2,status:"ready",name:corpse.name,investigation,rows:rows.filter(validCorpseLootRow)};await corpse.setFlag(ID,CORPSE,state);
    }catch(error){
     if(flag(corpse,CORPSE)?.status==="pending")await corpse.setFlag(ID,CORPSE,{...before,...(investigation?{investigation,leadTotal}:{})});
     throw error;
    }
    try{await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor:leader}),content:'<h3>Party search — '+esc(corpse.name)+'</h3><p>'+esc(investigation.leader)+' '+leadTotal+investigation.helpers.map(h=>'<br>'+esc(h.name)+': '+(h.total===null?'Unavailable':h.total+(h.success?' (+2 assistance)':' (no bonus)'))).join("")+'</p><p><strong>'+esc(investigation.quality)+' · '+investigation.total+' / DC '+dc+'</strong> (assistance +'+investigation.bonus+', loot ×'+investigation.factor+')</p>'});}catch(e){console.warn(ID,"Party search chat summary",e);}

   }
   tile=await spawn(corpse,state);
   await corpse.setFlag(ID,CORPSE,{version:1,status:"complete",name:state.name,investigation:state.investigation,chest:tile?.uuid??null});
   return tile?{chest:tile.uuid,view:summary(flag(tile,CHEST),a,userId)}:{empty:true,investigation:state.investigation};
  }finally{locks.delete(key);}
 }
 async function sanitizeChest(tile,data){
  const next=sanitizeCorpseLoot(data);if(next!==data)await tile.setFlag(ID,CHEST,next);return next;
 }
 async function upgradeBlankRows(tile,data){
  data=await sanitizeChest(tile,data);
  if(data.ground||data.pending||!data.rows?.some(r=>r.kind==="item"&&!r.guaranteed&&needsLootVariant(r.item)))return data;
  const rows=[];let changed=false;
  for(const row of data.rows){
   if(row.kind!=="item"||row.guaranteed||!needsLootVariant(row.item)){rows.push(row);continue;}
   try{const item=api.clean(await api.native(row.item.name,row.item.type));if(!physicalCorpseItem(item)||needsLootVariant(item)||lootTier(item.system?.rarity)>lootTier(row.item.system?.rarity))throw Error("Invalid replacement");rows.push({...row,item});changed=true;}
   catch(e){rows.push(row);console.warn(ID,"Legacy loot template requires an installed matching item",row.item.name,e.message);}
  }
  if(!changed)return data;const next={...data,rows};await tile.setFlag(ID,CHEST,next);return next;
 }
 async function view(a,tile,userId){
  const data=flag(tile,CHEST);if(tile?.documentName!=="Tile"||!data)throw Error("This loot chest is unavailable.");
  accessibleCharacter(a,tile.parent,tile,userId,true);
  const key="chest:"+tile.uuid;if(data.pending&&!locks.has(key)){locks.add(key);try{const current=clone(flag(tile,CHEST));if(current.pending){const prior=await fromUuid(current.pending.actor);if(prior&&api.receipt(prior,current.pending.id)){const next=sanitizeCorpseLoot(applyClaim(current,current.pending));await tile.setFlag(ID,CHEST,next);fadeEmptyChest(tile);return summary(next,a,userId);}if(abandonedTake(current.pending,prior))await tile.setFlag(ID,CHEST,{...current,pending:null});}}finally{locks.delete(key);}}
  if(!locks.has(key)){locks.add(key);try{await upgradeBlankRows(tile,clone(flag(tile,CHEST)));}finally{locks.delete(key);}}
  fadeEmptyChest(tile);return summary(flag(tile,CHEST),a,userId);
 }
 function applyClaim(data,claim){
  return settleLootClaim(data,claim);
 }
 // A pickup that left no receipt on the character gave them nothing, so it is safe to unlock the chest.
 // Deposits and claims whose character is gone still wait for the GM.
 function abandonedTake(claim,actor){return !!actor&&claim.direction!=="deposit"&&!api.receipt(actor,claim.id);}
 async function take(a,tile,rowId,quantity,userId){
  if(tile?.documentName!=="Tile"||!flag(tile,CHEST))throw Error("This loot chest is unavailable.");
  accessibleCharacter(a,tile.parent,tile,userId,true);
  const key="chest:"+tile.uuid;if(locks.has(key))throw Error("Another character is collecting loot. Try again.");locks.add(key);
  try{
   let data=clone(flag(tile,CHEST));
   if(data.pending){
    const prior=await fromUuid(data.pending.actor);
    if(!prior||!api.receipt(prior,data.pending.id))throw Error("A loot transfer requires GM review. No additional loot can be collected yet.");
    data=applyClaim(data,data.pending);await tile.setFlag(ID,CHEST,data);fadeEmptyChest(tile);
   }
   data=await upgradeBlankRows(tile,data);
   const row=data.rows.find(r=>r.id===rowId),q=Number(quantity);
   if(!row||!data.ground&&!validCorpseLootRow(row)||!Number.isInteger(q)||q<1||q>row.quantity)throw Error("That loot is no longer available.");
   if(!data.ground&&!row.guaranteed&&row.kind==="item"&&needsLootVariant(row.item))throw Error("This loot needs a specific 2014 spell or item variant from an installed compendium.");
   const claim={id:uid(),actor:a.uuid,row:rowId,quantity:q};
   await tile.setFlag(ID,CHEST,{...data,pending:claim});
   // The actor receipt and reward are written in the same actor transaction.
   try{await api.grant(a,row,q,claim.id,!!data.ground||!!row.guaranteed);}
   catch(error){if(!api.receipt(a,claim.id))await tile.setFlag(ID,CHEST,{...data,pending:null});throw error;}
   const next=applyClaim(data,claim);await tile.setFlag(ID,CHEST,next);fadeEmptyChest(tile);
   const remaining=summary(next,a,userId);return {view:remaining,received:{...summary({...data,rows:[{...row,quantity:q}]},a,userId).rows[0]}};
  }finally{locks.delete(key);}
 }
 function dropCandidates(a){return [...a.items].filter(i=>canDropItem(i,a.items));}
 function validateDrop(a,scene,token,userId){
  const user=game.users.get(userId);
  if(!validDropTarget(a,scene,token,user))throw Error("The selected token or its inventory is no longer available.");
 }
 async function deposit(a,target,itemId,quantity,userId,create=false){
  if(create)return queueGroundDrop(target.parent?.id,()=>depositResolved(a,target,itemId,quantity,userId,true));
  return depositResolved(a,target,itemId,quantity,userId,false);
 }
 async function depositResolved(a,target,itemId,quantity,userId,create=false){
  requireAuthority();
  const scene=target.parent;
  if(create){
   if(target.documentName!=="Token")throw Error("Select a character token.");validateDrop(a,scene,target,userId);
   const existing=nearbyGroundChest(target,scene,{fading:tile=>fading.has(tile.uuid)});
   if(existing){target=existing;create=false;}
  }
  else{if(target.documentName!=="Tile"||!flag(target,CHEST)?.ground)throw Error("This is not a dropped-items chest.");accessibleCharacter(a,scene,target,userId,true);}
  const source=a.items.get(itemId),q=Number(quantity);
  if(!canDropItem(source,a.items)||!Number.isSafeInteger(q)||q<1||q>Number(source.system.quantity))throw Error("That item or quantity is no longer available. Empty containers before dropping them.");
  if(!packedItemAccess(source,false))throw Error("Unpack your bags before dropping packed items.");
  if(game.combat?.started&&game.combat.scene?.id===scene.id&&!packedItemAccess(source,true))throw Error("Packed inventory is unavailable during combat.");
  const snapshot=source.toObject(),entry={id:uid(),kind:"item",quantity:q,item:droppedItemData(snapshot,q)};
  const claim={id:uid(),direction:"deposit",actor:a.uuid,source:itemId,quantity:q,entry};
  let tile=target,key=create?"drop:"+a.uuid:"chest:"+target.uuid;
  if(locks.has(key))throw Error("Another transfer is in progress. Try again.");locks.add(key);
  let chestKey=null;
  try{
   let data;
   if(create){
    const g=Number(scene.grid?.size)||100,occupied=[...scene.tokens].map(t=>({x:t.x,y:t.y,width:t.width*g,height:t.height*g})).concat([...scene.tiles].filter(t=>flag(t,CHEST)).map(t=>({x:t.x,y:t.y,width:t.width,height:t.height})));
    const pos=chestPlacement(target,scene,occupied);
    if(occupied.some(o=>pos.x<o.x+o.width&&pos.x+pos.width>o.x&&pos.y<o.y+o.height&&pos.y+pos.height>o.y))throw Error("No room beside the character for a loot chest. Move to an open space.");
    data={version:1,ground:true,name:"Dropped Items",rows:[],pending:claim};
    const level=typeof target.level==="string"?target.level:target.level?.id;
    [tile]=await scene.createEmbeddedDocuments("Tile",[{...pos,...(level?{levels:[level]}:{}),texture:{src:chestImage},hidden:false,flags:{[ID]:{[CHEST]:data}}}]);
    if(!tile)throw Error("Could not place a loot chest. No item was removed.");
    chestKey="chest:"+tile.uuid;locks.add(chestKey);
   }else{
    data=clone(flag(tile,CHEST));
    if(data.pending){const prior=await fromUuid(data.pending.actor);if(!prior||!api.receipt(prior,data.pending.id))throw Error("A transfer is pending GM review.");data=applyClaim(data,data.pending);await tile.setFlag(ID,CHEST,data);}
    if(isEmptyLootChest(data)||fading.has(tile.uuid))throw Error("This chest is disappearing. Drop the item to create a new one.");
    await tile.setFlag(ID,CHEST,{...data,pending:claim});
   }
   // The pending tile is saved before debiting. A persisted receipt is the
   // only authority for publishing the item, even after a reconnect.
   try{await api.debit(a,itemId,q,snapshot,claim.id);}catch(error){
    if(!api.receipt(a,claim.id)){
     const current=a.items.get(itemId);
     if(current&&JSON.stringify(current.toObject())===JSON.stringify(snapshot)){
      const restored={...data,pending:null};await tile.setFlag(ID,CHEST,restored);fadeEmptyChest(tile);
     }
     throw error;
    }
   }
   if(!api.receipt(a,claim.id))throw Error("Transfer could not be verified; GM review required.");
   const next=applyClaim(data,claim);await tile.setFlag(ID,CHEST,next);
   return {uuid:tile.uuid,view:summary(next,a,userId)};
  }finally{locks.delete(key);if(chestKey)locks.delete(chestKey);}
 }
 async function dropItem(original){
  if(!original?.actor?.isOwner||!original.isOwner)throw Error("You do not own this item.");
  const scene=canvas.scene;if(!scene)throw Error("Open a scene and select your character token.");
  const {selected,actor:a,source:item}=dropSource(original,scene,canvas.tokens.controlled);
  if(!canDropItem(item,a.items))throw Error("This item cannot be dropped. Empty containers first.");
  if(!packedItemAccess(item))throw Error("Unpack your bags before dropping packed items.");
  const n=Number(item.system.quantity),name=game.user.isGM||item.system.identified!==false?item.name:item.system.unidentified?.name||"Unidentified item";
  const q=await new Promise(resolve=>{
   const el=dialog("DROP ITEM",'<div class="ts-ground-drop"><p>Drop '+esc(name)+' beside '+esc(selected.name??a.name)+'?</p><label>Quantity <input type="number" min="1" max="'+n+'" step="1" value="'+n+'" data-drop-qty></label><button type="button" data-drop-confirm>Drop Item</button></div>');let choice=null;
   el.querySelector("[data-drop-confirm]").onclick=()=>{const value=Number(el.querySelector("[data-drop-qty]").value);if(Number.isSafeInteger(value)&&value>0&&value<=n){choice=value;el.close();}};
   el.addEventListener("close",()=>resolve(choice),{once:true});
  });
  if(q===null)return false;
  const result=await request("drop",a,selected.uuid,{item:item.id,quantity:q});
  return result;
 }
 async function dispatch(message){
  const a=await fromUuid(message.actor),target=await fromUuid(message.target);
  if(!target)throw Error("The target no longer exists.");
  if(["begin","join","leave","cancel"].includes(message.action))return lobbyAction(message.action,a,target,message.user,message.session);
  if(message.action==="search")return search(a,target,message.user,message.session);
  if(message.action==="drop")return deposit(a,target,message.item,message.quantity,message.user,true);
  if(message.action==="deposit")return deposit(a,target,message.item,message.quantity,message.user);
  if(message.action==="view")return view(a,target,message.user);
  if(message.action==="take")return take(a,target,message.row,message.quantity,message.user);
  throw Error("Unknown loot action.");
 }
 async function socket(msg){
  if(!msg||typeof msg.id!=="string")return;
  if(msg.type==="corpseLootResponse"&&msg.user===game.user.id){const p=pending.get(msg.id);if(!p)return;pending.delete(msg.id);clearTimeout(p.timer);if(msg.error)p.reject(Error(msg.error));else p.resolve(msg.result);return;}
  if(msg.type!=="corpseLootRequest"||!game.user.isGM||gm()?.id!==game.user.id)return;
  const answer={type:"corpseLootResponse",id:msg.id,user:msg.user};try{answer.result=await dispatch(msg);}catch(e){answer.error=e.message;}game.socket.emit(CHANNEL,answer);
 }
 function request(action,a,target,extra={}){
  const g=gm();if(!g)throw Error("An active GM is required for shared loot.");
  const msg={type:"corpseLootRequest",id:uid(),user:game.user.id,actor:a.uuid,target,action,...extra};
  if(g.id===game.user.id)return dispatch(msg);
  return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{pending.delete(msg.id);reject(Error("No GM response. Check the corpse or chest before retrying."));},action==="search"?180000:60000);pending.set(msg.id,{resolve,reject,timer});game.socket.emit(CHANNEL,msg);});
 }
 async function openChest(a,uuid,initial=null){
  const key=a.uuid+":"+uuid,prior=openWindows.get(key);if(prior?.isConnected){prior.focus();return;}
  const data=await request("view",a,uuid);if(!data.pending&&!data.rows.length)return;const el=dialog((data.ground?"SHARED CHEST · ":"LOOT · ")+data.name,'<div data-inventory></div>'+(data.ground?'<section class="ts-ground-deposit" data-deposit></section>':""));openWindows.set(key,el);let busy=false,currentRows=new Map(),lastView=data;const hideTip=installLootTips(el,id=>currentRows.get(id));
  function render(v){lastView=v;hideTip();currentRows=new Map(v.rows.map(r=>[r.id,r]));if(!el.isConnected)return;if(!v.pending&&!v.rows.length){if(el.open)el.close();return;}el.querySelector("[data-inventory]").innerHTML=(v.ground?'<small class="ts-loot-check">Shared ground inventory</small>':'<small class="ts-loot-check">'+esc(v.investigation?.quality??"Investigation")+' · '+esc(v.investigation?.total??"?")+' / DC '+esc(v.investigation?.dc??"?")+(v.investigation?.bonus?' · Assistance +'+esc(v.investigation.bonus):"")+'</small>')+(v.pending?'<p>Transfer pending GM review.</p>':"")+(v.rows.length?v.rows.map(r=>'<article class="ts-loot-row" data-loot-tip="'+esc(r.id)+'" tabindex="0"><img'+rarityAttribute(r.rarity)+' src="'+esc(r.img||"icons/svg/item-bag.svg")+'" alt=""><div><b>'+esc(r.name)+'</b><small>'+esc(cap(r.rarity))+' · ×'+r.quantity+'</small></div>'+(r.quantity>1?'<button type="button" data-row="'+esc(r.id)+'" data-quantity="1" '+(v.pending?"disabled":"")+'>1</button>':"")+'<button type="button" data-row="'+esc(r.id)+'" data-quantity="'+r.quantity+'" '+(v.pending?"disabled":"")+'>'+ (r.quantity>1?"Take all":"Take")+'</button></article>').join(""):'<p class="ts-loot-empty">This chest is empty.</p>');renderDeposit(v);}
  function renderDeposit(v){
   const area=el.querySelector("[data-deposit]");if(!area)return;
   const previous=area.querySelector("select")?.value,oldQty=area.querySelector("input")?.value,items=dropCandidates(a).sort((x,y)=>x.name.localeCompare(y.name));
   area.innerHTML='<h4>Add Items</h4><div class="ts-ground-deposit-controls"><select aria-label="Inventory item" '+(v.pending?"disabled":"")+'>'+items.map(i=>'<option value="'+esc(i.id)+'">'+esc(game.user.isGM||i.system.identified!==false?i.name:i.system.unidentified?.name||"Unidentified item")+' ×'+esc(i.system.quantity)+'</option>').join("")+'</select><input aria-label="Quantity" type="number" min="1" step="1" value="1"><button type="button" data-add-item>Add</button></div>';
   const select=area.querySelector("select"),input=area.querySelector("input"),button=area.querySelector("button");
   if(items.some(i=>i.id===previous))select.value=previous;
   const sync=()=>{const item=a.items.get(select.value),max=Number(item?.system.quantity??0);input.max=max;input.value=Math.max(1,Math.min(max,Number(input.value)||1));button.disabled=!!v.pending||!item;input.disabled=button.disabled;};
   if(oldQty)input.value=oldQty;select.addEventListener("change",()=>{input.value=1;sync();});sync();
  }
  render(data);
  const hook=Hooks.on("updateTile",tile=>{if(tile.uuid===uuid&&!busy&&flag(tile,CHEST))render(summary(flag(tile,CHEST),a,game.user.id));});
  const deletion=Hooks.on("deleteTile",tile=>{if(tile.uuid===uuid&&el.open)el.close();});
  const inventoryHooks=["createItem","updateItem","deleteItem"].map(h=>[h,Hooks.on(h,item=>{if(item.parent?.uuid===a.uuid&&!busy&&el.isConnected)renderDeposit(lastView);})]);
  el.addEventListener("close",()=>{Hooks.off("updateTile",hook);Hooks.off("deleteTile",deletion);for(const [h,id] of inventoryHooks)Hooks.off(h,id);openWindows.delete(key);},{once:true});
  el.addEventListener("click",async e=>{const b=e.target.closest("[data-row],[data-add-item]");if(!b||b.disabled||busy)return;busy=true;for(const btn of el.querySelectorAll("[data-row],[data-add-item]"))btn.disabled=true;
   try{const result=b.hasAttribute("data-add-item")?await request("deposit",a,uuid,{item:el.querySelector("[data-deposit] select").value,quantity:Number(el.querySelector("[data-deposit] input").value)}):await request("take",a,uuid,{row:b.dataset.row,quantity:Number(b.dataset.quantity)});render(result.view);if(result.received)api.reward(a,result.received);}
   catch(err){notify(err.message);try{render(await request("view",a,uuid));}catch{el.close();}}
   finally{busy=false;}
  });
 }
 async function finishSearch(a,corpse,session){
  const result=await request("search",a,corpse.uuid,{session});
  if(result.chest)await openChest(a,result.chest,result.view);
  else ui.notifications.info((result.investigation?.quality?result.investigation.quality+" search. ":"")+"No usable loot found.");
 }
 function openSearchLobby(a,corpse,state){
  const key=corpse.uuid+":"+a.uuid,existing=searchWindows.get(key);
  if(existing?.isConnected){existing.focus();return;}
  const el=dialog("PARTY SEARCH · "+corpse.name,'<div data-search-lobby></div>',false);el.classList.add("ts-party-search");
  searchWindows.set(key,el);el.style.visibility="hidden";const session=state.session;let busy=false,current=state,settled=false,stopAnchor=()=>{};
  const canLead=()=>searchLeader(current,a,game.user.id);
  const joined=()=>current.helpers?.some(h=>searchMemberKey(h)===searchIdentity(a));
  function render(next){
   current=next;
   if(!next||next.session!==session||next.status!=="recruiting"){
    if(next?.status==="pending"&&busy){el.querySelector("[data-search-lobby]").innerHTML="<p>Resolving the single party search…</p>";return;}
    if(el.open)el.close();return;
   }
   const lead=canLead(),isLeader=searchMemberKey(next.leader)===searchIdentity(a),inParty=joined(),controls='<div class="ts-search-actions">'+(lead?'<button type="button" data-search-action="search">'+(next.helpers?.length?"Start party search":"Search now (solo)")+'</button><button type="button" data-search-action="cancel">Cancel search</button>':!isLeader?'<button type="button" data-search-action="'+(inParty?"leave":"join")+'">'+(inParty?"Withdraw":"Assist search")+'</button><button type="button" data-search-dismiss>'+ (inParty?"Close":"Decline")+'</button>':"<small>The leader is controlled by another user.</small>")+'</div>';
   el.querySelector("[data-search-lobby]").innerHTML='<p><b>'+esc(next.leader.name)+'</b> is leading the search.</p><p>Each successful assistant contributes +2, up to +4 total. The leader can begin at any time.</p><div class="ts-search-members"><b>Assistants ('+(next.helpers?.length??0)+')</b>'+((next.helpers??[]).map(h=>'<div><i class="fas fa-check"></i> '+esc(h.name)+'</div>').join("")||'<small>None yet</small>')+'</div>'+(inParty?'<p>You have joined this search.</p>':"")+controls;
   for(const control of el.querySelectorAll("button[data-search-action]"))control.disabled=busy;
  }
  const hook=Hooks.on("updateToken",doc=>{if(doc.uuid===corpse.uuid)render(flag(doc,CORPSE));});
  const del=Hooks.on("deleteToken",doc=>{if(doc.uuid===corpse.uuid&&el.open)el.close();});
  const tear=Hooks.on("canvasTearDown",()=>{if(el.open)el.close();});
  el.addEventListener("close",()=>{stopAnchor();Hooks.off("updateToken",hook);Hooks.off("deleteToken",del);Hooks.off("canvasTearDown",tear);searchWindows.delete(key);},{once:true});
  el.addEventListener("click",async ev=>{
   if(ev.target.closest("[data-search-dismiss]")){el.close();return;}
   const btn=ev.target.closest("[data-search-action]");if(!btn||busy||settled)return;
   const action=btn.dataset.searchAction;busy=true;for(const b of el.querySelectorAll("[data-search-action]"))b.disabled=true;
   try{
    if(action==="search"){await finishSearch(a,corpse,session);settled=true;if(el.open)el.close();}
    else{const result=await request(action,a,corpse.uuid,{session});if(result.cancelled){settled=true;if(el.open)el.close();}else if(result.lobby&&el.isConnected)render(result.lobby);}
   }catch(err){notify(err.message);}
   finally{busy=false;if(el.isConnected&&!settled)render(flag(corpse,CORPSE));}
  });
  render(state);if(el.open)stopAnchor=anchorPartySearch(el,corpse);
 }
 function inviteNearby(corpse){
  const state=flag(corpse,CORPSE);
  if(game.user.isGM||corpse.parent?.id!==canvas.scene?.id||!dead(corpse)||corpse.hidden||state?.status!=="recruiting"||!state.session)return;
  const key=corpse.uuid+":"+state.session;
  if(invited.has(key))return;
  const token=canvas.tokens?.get(corpse.id);
  if(!token||!tokenVisible(token))return;
  const actors=[...new Map((canvas.scene.tokens??[]).filter(t=>!t.hidden&&isFriendly(t)&&t.actor?.type==="character"&&t.actor.isOwner).map(t=>[t.actor.uuid,t.actor])).values()];
  actors.sort((a,b)=>Number(b.id===game.user.character?.id)-Number(a.id===game.user.character?.id));
  for(const a of actors){
   try{searchAccess(a,corpse,game.user.id);}catch{continue;}
   // The initiator already opens their lobby after the start request.
   if(searchMemberKey(state.leader)===searchIdentity(a)&&state.leader.user===game.user.id)continue;
   if(state.helpers?.some(h=>searchMemberKey(h)===searchIdentity(a)&&h.user!==game.user.id))continue;
   invited.add(key);openSearchLobby(a,corpse,state);break;
  }
 }
 function inviteCurrentScene(){for(const t of canvas.scene?.tokens??[])if(flag(t,CORPSE)?.status==="recruiting")inviteNearby(t);}
 async function interact(a,node){
  if(node.profession==="lootChest")return openChest(a,node.uuid);
  const corpse=await fromUuid(node.uuid);if(!dead(corpse))throw Error("This creature is no longer defeated.");
  accessibleCharacter(a,corpse.parent,corpse,game.user.id);
  const state=flag(corpse,CORPSE),tile=findChest(corpse.parent,corpse.uuid),canHarvest=api.harvestAccess(corpse,a);
  const lootStatus=corpseLootStatus(state,flag(tile,CHEST));
  // Recheck on interaction as another character may have exhausted the corpse
  // between pointer-down and the asynchronous document lookup.
  if(lootStatus.disabled&&!canHarvest.allowed)return;
  const choice=await selectAction(corpse.name,canHarvest,lootStatus);
  if(choice==="harvest")return api.harvest(a,corpse);
  if(choice==="loot"){
   const current=flag(corpse,CORPSE),existing=findChest(corpse.parent,corpse.uuid);
   if(existing||["ready","complete"].includes(current?.status)){await finishSearch(a,corpse);return;}
   if(current?.status==="recruiting"){searchAccess(a,corpse,game.user.id);openSearchLobby(a,corpse,current);return;}
   const result=await request("begin",a,corpse.uuid);
   if(result.lobby)openSearchLobby(a,corpse,result.lobby);
  }
 }
 function markerAvailable(doc,a){
  if(!dead(doc))return false;
  const state=flag(doc,CORPSE);
  const chest=findChest(doc.parent,doc.uuid);
  const loot=!chest&&!corpseLootStatus(state,null).disabled;
  return loot||api.harvestAccess(doc,a).allowed;
 }
 function hit(a,point){
  const scene=canvas.scene,g=Number(scene.grid?.size)||100;
  // Never intercept selection of a living token.
  const tokens=(canvas.tokens.placeables??[]).filter(t=>tokenVisible(t)&&pointIn(point,t.document,g));
  if(tokens.some(t=>!dead(t.document)))return null;
  for(const t of [...scene.tiles].reverse()){
   if(!flag(t,CHEST)||isEmptyLootChest(flag(t,CHEST))||t.hidden||!tileContains(t,point))continue;
   const tile=canvas.tiles?.get(t.id);if(tile?.visible===false||tile?.isVisible===false||tile?.isFilteredOut===true)continue;
   if(!game.user.isGM&&canvas.visibility?.tokenVision&&!canvas.visibility.testVisibility({...(tileCenter(t)??{x:t.x,y:t.y}),elevation:Number(t.elevation??0)},{tolerance:2}))continue;
   try{accessibleCharacter(a,scene,t,game.user.id,true);return {id:"chest-"+t.id,uuid:t.uuid,profession:"lootChest"};}catch{}
  }
  for(const t of tokens.filter(t=>dead(t.document))){
   try{
    const doc=t.document;
    accessibleCharacter(a,scene,doc,game.user.id);
    if(!corpseHasActions(flag(doc,CORPSE),flag(findChest(scene,doc.uuid),CHEST),api.harvestAccess(doc,a)))continue;
    return {id:"corpse-"+t.id,uuid:doc.uuid,profession:"corpse"};
   }catch{}
  }
  return null;
 }
 async function preview(){
  if(!game.user.isGM)throw Error("GM only.");const targets=[...game.user.targets];if(targets.length!==1||targets[0].actor?.type!=="npc")throw Error("Target one NPC.");
  const info=readCreature(targets[0].document),p=lootProfile(info),o=lootOdds(info,10+lootOdds(info,0).band*2);
  dialog("LOOT PROFILE · "+info.name,'<p>CR '+esc(info.cr??"?")+' · '+esc(p.key)+' · Investigation DC '+o.dc+' · Maximum rarity '+esc(cap(["common","uncommon","rare","epic","legendary","mythic"][o.band]))+'</p><p>Base chances on a successful check (separate from harvesting):</p><dl>'+Object.entries(o.odds).map(([k,n])=>'<dt>'+esc(cap(k))+'</dt><dd>'+n+'%</dd>').join("")+'</dl><h4>Standard treasure pool</h4><p>'+p.items.map(x=>esc(x.name)).join(", ")+'</p><h4>Preferred crafted items</h4><p>'+p.recipes.map(k=>esc(api.catalog().recipes[k]?.name??k)).join(", ")+'</p><h4>Occasional materials</h4><p>'+p.mats.map(k=>esc(api.catalog().materials[k]?.name??k)).join(", ")+'</p><h4>Rare recipe drops</h4><p>'+(themedRecipeDrops(info,api.catalog().recipes).map(k=>esc(api.catalog().recipes[k]?.name??k)).join(", ")||"None eligible")+'</p>');
 }
 function install(){if(installed)return;installed=true;game.socket.on(CHANNEL,socket);Hooks.on("canvasReady",()=>{cleanEmptyChests();invited.clear();inviteCurrentScene();});Hooks.on("updateUser",cleanEmptyChests);Hooks.on("updateToken",(doc,changes)=>{if(doc.parent?.id!==canvas.scene?.id)return;if(flag(doc,CORPSE)?.status==="recruiting")inviteNearby(doc);else if(doc.actor?.type==="character"&&(Object.hasOwn(changes,"x")||Object.hasOwn(changes,"y")))inviteCurrentScene();});cleanEmptyChests();}
 return {install,hit,interact,preview,openChest,markerAvailable,dropItem,canDropItem:item=>canDropItem(item,item?.actor?.items??[])&&packedItemAccess(item)};
}
