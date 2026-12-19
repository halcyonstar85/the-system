import {dawnCycle,manifestationSpent,GATHERING,SEARCH_NAMES,EXPERT_NAMES,MANIFEST_NAMES,searchRadius,searchBonus,manifestationDC,expertiseReward,forageActorKey,forageTurnRecord,spendForageAction,searchCandidates,searchMatches} from "./foraging-rules.mjs";
import {advancementQuestRecords} from "./profession-advancement.mjs";
import {rankOf} from "./profession-data.mjs";
import {harvestRank} from "./harvesting-talents.mjs";
import {miningRank,miningNodeMaterial} from "./mining-talents.mjs";
import {fishingTalentRank} from "./fishing-talents.mjs";
import {rankForMaterialLevel,materialLevel} from "./harvesting-foundation.mjs";
import {makeNode} from "./botanical-nodes.mjs";
import {NODE_ART,botanicalMarker,markerTileDefaults} from "./resource-node-art.mjs";
import {chooseMapPlacement} from "./map-placement.mjs";
import {globallyRevealed} from "./resource-discovery.mjs";
import {createResourceQueue} from "./shared-resource-uses.mjs";
import {requireResourceInventory} from "./inventory-storage.mjs";
import {professionBookIcon} from "./item-icons.mjs";
import {dungeonTurnNumber,chooseDungeonSearch,recordDungeonActivity} from "./dungeon-turn-actions.mjs";
import {roomAtPoint,tokenOrigin,sameRoomResources,natureSearchDC} from "./dungeon-turn-rules.mjs";
const ID="the-system",TURNS="foragingTurns",REVEALS="resourceDiscoveryReveals",USES="forageManifestUses";
const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const gm=()=>game.users.activeGM??game.users.find(u=>u.active&&u.isGM);
const queue=createResourceQueue();
export const expeditionTurn=dungeonTurnNumber;
export function expertForage(a,k){return Array.from(a.items??[]).some(i=>i.getFlag?.(ID,"gatheringExpert")===k)||expertiseReward(advancementQuestRecords(a),k);}
export const manifestTalent=(p,k)=>k==="harvesting"?harvestRank(p.talents,"manifest"):k==="mining"?miningRank(p.talents,"manifest"):fishingTalentRank(p.talents,"manifest");
export const manifestationUsed=(a,k)=>manifestationSpent(a.getFlag(ID,USES)?.[k],game.time.worldTime);
function getToken(a,scene,id=null){const ts=[...scene.tokens].filter(t=>t.actor?.uuid===a.uuid&&!t.hidden);return id?ts.find(t=>t.id===id):ts.length===1?ts[0]:null;}
function originOf(token,scene){const g=Number(scene.grid?.size)||100;return {x:Number(token.x)+Number(token.width)*g/2,y:Number(token.y)+Number(token.height)*g/2,elevation:Number(token.elevation??0)};}
function reachable(scene,token,origin,n){
 const tile=n.tileId?scene.tiles.get(n.tileId):null;
 if(tile&&Number(tile.elevation??0)!==origin.elevation)return false;
 if(canvas?.scene?.id!==scene.id)return false;
 const backend=CONFIG.Canvas?.polygonBackends?.sight;
 if(typeof backend?.testCollision==="function"){
  try{if(backend.testCollision(origin,{x:n.x,y:n.y},{type:"sight",mode:"any",source:canvas.tokens.get(token.id)?.vision}))return false;}
  catch(e){console.warn(ID,"Foraging line-of-sight check",e);return false;}
 }
 return true;
}
const write=(scene,a,row)=>scene.update({["flags."+ID+"."+TURNS+"."+forageActorKey(a.uuid)]:row});
async function reveal(scene,ids){if(ids.length)await scene.setFlag(ID,REVEALS,[...new Set([...(scene.getFlag(ID,REVEALS)??[]),...ids])]);}
async function say(a,message){try{await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor:a}),content:"<p>"+esc(message)+"</p>"});}catch(e){console.warn(ID,"Foraging chat",e);}}
export async function spendGatherTurn(a,scene){
 if(expeditionTurn(scene)===null)return;
 return queue(scene.id,async()=>{const turn=expeditionTurn(scene);if(turn===null)return;const prior=scene.getFlag(ID,TURNS)?.[forageActorKey(a.uuid)];if(prior?.pending)throw Error("Complete the pending search before gathering.");const next=spendForageAction(forageTurnRecord(scene,a,turn),"gather");await recordDungeonActivity(a,scene,"gather");await write(scene,a,next);});
}
async function rollCheck(a,skill,name){
 const rolls=await a.rollSkill({skill,ability:skill==="nat"?"int":"wis"},{configure:false,options:{chooseAbility:false}},{data:{flavor:name}});
 const roll=Array.isArray(rolls)?rolls[0]:rolls;if(!Number.isFinite(roll?.total))throw Error("No search check was returned.");return roll.total;
}
export function createForaging(api){
 // A normal Nature check discovers all resource categories. Expedition rooms
 // are authoritative, including virtual outdoor rooms and distinct elevations.
 async function completeArea(a,scene,token,plan=null,check=null){
  if(!token||Number(a.system?.attributes?.hp?.value??1)<=0)return "Search interrupted.";
  if(canvas?.scene?.id!==scene.id)throw Error("The active GM must be viewing the search scene.");
  const origin=plan?tokenOrigin(token,plan):originOf(token,scene),nodes=api.nodes(scene);
  let candidates;
  if(plan){
   const room=roomAtPoint(plan,origin,scene);
   if(room===null)return "Search Area: character is outside a defined expedition room; no resources searched.";
   if(check&&(room!==check.room||origin.elevation!==check.elevation))return "Search interrupted by movement to another room or floor.";
   const assigned=new Map((plan.nodes??[]).map(n=>[n.id,n.room]));
   candidates=sameRoomResources(nodes,{plan,origin,scene,
    nodeElevation:n=>scene.tiles.get(n.tileId)?.elevation??n.elevation??0,
    nodeLevels:n=>[...scene.tiles.get(n.tileId)?.levels??[]],
    assignedRoom:n=>assigned.get(scene.tiles.get(n.tileId)?.getFlag(ID,"expeditionEntity"))??null,
    used:n=>api.used(n,scene),revealed:n=>globallyRevealed(n,scene)});
  }else{
   const learned=api.state(a).learned;
   candidates=GATHERING.flatMap(k=>searchCandidates(nodes,{profession:k,origin,range:searchRadius(learned[k],k),gridSize:Number(scene.grid?.size)||100,gridDistance:Number(scene.grid?.distance)||5,used:n=>api.used(n,scene),revealed:n=>globallyRevealed(n,scene),reachable:n=>reachable(scene,token,origin,n)}));
  }
  const total=check?check.total:await rollCheck(a,"nat","Search Area");
  if(!Number.isFinite(total))throw Error("The recorded Nature check is unavailable; GM review required. No resources revealed.");
  const found=candidates.filter(n=>total>=natureSearchDC(n.rank??1));
  await reveal(scene,found.map(n=>n.id));
  return "Search Area: "+(found.length?found.length+" resource node"+(found.length===1?"":"s")+" discovered.":"No new resources discovered.")+" (Nature "+total+").";
 }
 async function manifestNode(a,scene,token,k,rank){
  const origin=originOf(token,scene),size=Number(scene.grid?.size)||100,c=api.catalog();
  const local=api.nodes(scene).filter(n=>n.profession===k&&!n.leviathan&&Number(n.rank??1)<=rank&&n.tileId&&Number(scene.tiles.get(n.tileId)?.elevation??0)===origin.elevation).sort((x,y)=>Number(y.rank??1)-Number(x.rank??1));
  let data,src,flagKey;
  if(local.length&&Number(local[0].rank??1)>=Math.max(1,rank-10)){
   const top=local.filter(n=>Number(n.rank??1)===Number(local[0].rank??1)),n=top[Math.floor(Math.random()*top.length)],tile=scene.tiles.get(n.tileId);
   flagKey=k==="harvesting"?"botanicalNode":k==="mining"?"miningNode":"fishingNode";data=foundry.utils.deepClone(tile.getFlag(ID,flagKey));src=tile.texture.src;
  }else if(k==="mining"){
   const choices=Object.entries(c.materials).filter(([id,m])=>miningNodeMaterial(id,m)&&rankForMaterialLevel(materialLevel(m))<=rank).sort((x,y)=>materialLevel(y[1])-materialLevel(x[1]));
   if(!choices.length)throw Error("No suitable mining material in the catalog.");
   const [material,m]=choices[0];flagKey="miningNode";src=NODE_ART.mining;data={progressionVersion:1,material,name:m.name+" Deposit",rank:rankForMaterialLevel(materialLevel(m)),minimum:1,maximum:2,radiusGrids:2,talent:""};
  }else if(k==="harvesting"){
   const level=Math.max(0,...Array.from({length:19},(_,i)=>i).filter(i=>rankForMaterialLevel(i)<=rank));
   data=makeNode({name:"Wild Growth",type:"medicinalHerb",materialLevel:level,rank,propertyMode:"auto",minimum:1,maximum:2,uses:1,renew:"once",respawnMinutes:0,radiusGrids:2});flagKey="botanicalNode";src=botanicalMarker("medicinalHerb");
  }else{
   const env=local[0]?.environment,environments=Object.keys(c.fishTables??{});
   const chosen=env&&environments.includes(env)?env:await foundry.applications.api.DialogV2.wait({window:{title:"Resource Exploit: Waters"},content:'<p>Select a water environment that exists here.</p><select name="env">'+environments.map(e=>'<option value="'+esc(e)+'">'+esc(e)+'</option>').join("")+'</select>',buttons:[{action:"choose",label:"Select Environment",callback:(_e,b)=>b.form.elements.env.value},{action:"cancel",label:"Cancel",callback:()=>null}],close:()=>null});
   if(!chosen)return null;flagKey="fishingNode";src=NODE_ART.fishing;data={name:"Fishing Spot",environment:chosen,ioTable:"legacy",locationRules:false,rank,dc:15,radiusGrids:2,bait:true,tackle:"",treasure:false,lunker:false,worldfish:false,weather:null};
  }
  if(!data)throw Error("The local resource template is unavailable.");
  data={...data,uses:1,renew:"once",respawnMinutes:0,leviathan:false,talent:"",name:data.name??MANIFEST_NAMES[k]};
  if(k==="fishing"){data.leviathan=false;data.lunker=false;data.worldfish=false;data.treasure=false;}
  const position=await chooseMapPlacement(scene,{width:size,height:size,src,name:data.name+" · place within 10 ft of "+a.name+" on suitable terrain"});
  if(!position)return null;
  const x=position.x+size/2,y=position.y+size/2;
  if(Math.hypot(x-origin.x,y-origin.y)*Number(scene.grid?.distance??5)/size>10.001||!reachable(scene,token,origin,{x,y}))throw Error("Manifest the node within 10 feet on reachable, suitable terrain.");
  const level=typeof token.level==="string"?token.level:token.level?.id;
  const [tile]=await scene.createEmbeddedDocuments("Tile",[{...position,width:size,height:size,anchorX:0,anchorY:0,elevation:origin.elevation,...(level?{levels:[level]}:{}),hidden:false,locked:false,texture:{src},...markerTileDefaults(src),flags:{[ID]:{[flagKey]:data,manifestedResource:true}}}]);
  if(!tile)throw Error("Manifestation tile was not created.");
  const node=api.nodes(scene).find(n=>n.tileId===tile.id);if(!node)throw Error("Manifestation tile requires GM review.");await reveal(scene,[node.id]);return data.name;
 }
 async function complete(a,scene,p){
  const {profession:k,skill,tokenId,origin,mode,rank,range}=p,token=getToken(a,scene,tokenId);
  if(!token||Number(a.system?.attributes?.hp?.value??1)<=0)return "Search interrupted.";
  const current=originOf(token,scene);if(current.x!==origin.x||current.y!==origin.y||current.elevation!==origin.elevation)return "Search interrupted by movement.";
  const total=await rollCheck(a,skill,mode==="manifest"?MANIFEST_NAMES[k]:SEARCH_NAMES[k]);
  if(mode==="manifest"){
   if(total+searchBonus(rank)<manifestationDC(rank))return "// RESOURCE ALLOCATION ERROR // Exploit rejected. Request signature invalid. ("+(total+searchBonus(rank))+" / DC "+manifestationDC(rank)+") // Retry available after daily cache refresh."
   const name=await manifestNode(a,scene,token,k,rank);return name?"// RESOURCE ALLOCATION ERROR // Duplicate allocation accepted. Resource instantiated: "+name+". // Daily request limit reached.": "// RESOURCE ALLOCATION // Request interrupted. Daily request limit reached.";
  }
  const candidates=searchCandidates(api.nodes(scene),{profession:k,origin,range,gridSize:Number(scene.grid?.size)||100,gridDistance:Number(scene.grid?.distance)||5,used:n=>api.used(n,scene),revealed:n=>globallyRevealed(n,scene),reachable:n=>reachable(scene,token,origin,n)});
  const found=searchMatches(candidates,total,rank);await reveal(scene,found.map(n=>n.id));
  return SEARCH_NAMES[k]+": "+(found.length?found.length+" resource node"+(found.length===1?"":"s")+" discovered.":"No new resources discovered.")+" (check "+total+" + "+searchBonus(rank)+" profession bonus).";
 }
 async function resolve(a,scene,k,userId,options={}){
  const user=game.users.get(userId);
  if(gm()?.id!==game.user.id||!user?.active||a?.type!=="character"||!a.testUserPermission(user,"OWNER")||scene?.documentName!=="Scene"||canvas.scene?.id!==scene.id)throw Error("An owned character on the active GM scene is required.");
  if(game.combats?.some(c=>c.started&&(c.scene?.id??c.scene)===scene.id))throw Error("Search outside combat.");
  if(Number(a.system?.attributes?.hp?.value??1)<=0)throw Error("An unconscious character cannot search.");
  const token=getToken(a,scene,options.tokenId);if(!token)throw Error("Select one of your character tokens.");
  if(options.mode!=="manifest"){
   if(expeditionTurn(scene)!==null)throw Error("Choose Search Area in the dungeon-turn panel and mark ready.");
   return queue(scene.id,async()=>{const message=await completeArea(a,scene,token);await say(a,message);return {message};});
  }
  requireResourceInventory(a);
  if(!GATHERING.includes(k))throw Error("Choose a gathering profession for this resource exploit.");
  const p=api.state(a).learned[k];if(!p)throw Error("Learn this profession first.");
  const skill=options.skill;if(!["nat","prc"].includes(skill))throw Error("Choose Nature or Perception.");
  const mode=options.mode==="manifest"?"manifest":"search",rank=rankOf(p.xp,k),range=searchRadius(p,k),minor=mode==="search"&&expertForage(a,k);
  return queue(scene.id,async()=>{
   const turn=expeditionTurn(scene),pending={actor:a.uuid,tokenId:token.id,origin:originOf(token,scene),profession:k,skill,mode,rank,range,turn};
   if(mode==="manifest"){if(!manifestTalent(p,k)||rank<25)throw Error("Requires the Rank 25 Resource Exploit talent.");if(manifestationUsed(a,k))throw Error("// REQUEST DENIED // Daily resource allocation limit reached. Cache refresh at dawn.");}
   const queued=turn!==null&&!minor;
   if(turn!==null){const old=scene.getFlag(ID,TURNS)?.[forageActorKey(a.uuid)];if(old?.pending)throw Error("Finish your pending search first.");const next=spendForageAction(forageTurnRecord(scene,a,turn),mode,minor,queued?pending:null);await recordDungeonActivity(a,scene,"other");await write(scene,a,next);}
   if(mode==="manifest")await a.update({["flags."+ID+"."+USES+"."+k]:dawnCycle(game.time.worldTime)});
   if(queued)return {message:(mode==="manifest"?MANIFEST_NAMES[k]:SEARCH_NAMES[k])+" queued for the end of this dungeon turn.",queued:true};
   const message=await complete(a,scene,pending);await say(a,message);return {message};
  });
 }
 async function completeTurn(scene,completedTurn,{plan=null,searches=[]}={}){
  if(gm()?.id!==game.user.id)throw Error("Only the active GM can resolve dungeon searches.");
  return queue(scene.id,async()=>{
   const results=[],processed=new Set();
   for(const [key,row] of Object.entries(scene.getFlag(ID,TURNS)??{})){
    if(!row.pending||Number(row.turn)>=completedTurn)continue;
    const p=row.pending;
    // Consume the queue before resolving; repeated advancement cannot duplicate loot.
    await scene.update({["flags."+ID+"."+TURNS+"."+key]:{...row,pending:null}});
    const a=await fromUuid(p.actor);if(!a)continue;
    processed.add(a.uuid);
    try{const message=p.mode==="manifest"?await complete(a,scene,p):plan?await completeArea(a,scene,getToken(a,scene,p.tokenId),plan):"Legacy search interrupted: expedition room context unavailable.";await say(a,message);results.push(a.name+": "+message);}
    catch(e){results.push(a.name+": "+e.message);await say(a,e.message);}
   }
   for(const search of searches){
    if(!plan||processed.has(search.actor))continue;
    const t=scene.tokens.get(search.tokenId),a=t?.actor;
    if(!a||a.uuid!==search.actor||t.hidden)continue;
    processed.add(a.uuid);
    try{const message=await completeArea(a,scene,t,plan,search);await say(a,message);results.push(a.name+": "+message);}
    catch(e){results.push(a.name+": "+e.message);await say(a,e.message);}
   }
   return results;
  });
 }
 async function use(a,k=null,mode="search"){
  if(!a?.isOwner||a.type!=="character")throw Error("Owned character required.");
  const scene=canvas?.scene;if(!scene)throw Error("Open the gathering scene.");
  const tokens=[...scene.tokens].filter(t=>t.actor?.uuid===a.uuid&&!t.hidden),selected=tokens.find(t=>canvas.tokens?.get(t.id)?.controlled)??(tokens.length===1?tokens[0]:null);
  if(!selected)throw Error("Select one of your character tokens.");
  if(mode!=="manifest"){
   if(expeditionTurn(scene)!==null)return chooseDungeonSearch(a);
   const result=await api.request(a,scene,"area",{mode:"search",skill:"nat",tokenId:selected.id});
   if(result?.message)ui.notifications.info(result.message);return result;
  }
  const s=api.state(a),choices=GATHERING.filter(key=>s.learned[key]&&(!k||key===k));if(!choices.length)throw Error("No selected gathering profession learned.");
  const chosen=await foundry.applications.api.DialogV2.wait({window:{title:mode==="manifest"?"S.I.D.E. // Resource Allocation Exploit":k?SEARCH_NAMES[k]:"Foraging · Search Area"},content:(k?'<p><strong>'+esc(mode==="manifest"?MANIFEST_NAMES[k]:SEARCH_NAMES[k])+'</strong> · '+searchRadius(s.learned[k],k)+' ft · '+(expertForage(a,k)&&mode!=="manifest"?"Minor action":"1 dungeon turn")+'</p><input type="hidden" name="profession" value="'+esc(k)+'">':'<label>Profession <select name="profession">'+choices.map(key=>'<option value="'+key+'">'+esc(mode==="manifest"?MANIFEST_NAMES[key]:SEARCH_NAMES[key])+' · '+searchRadius(s.learned[key],key)+' ft</option>').join("")+'</select></label>')+'<label>Check <select name="skill"><option value="nat">Nature (INT)</option><option value="prc">Perception (WIS)</option></select></label><p>'+(mode==="manifest"?"An inconsistency in the System’s resource ledger permits a duplicate allocation request. Exploit it to instantiate a local resource appropriate to your profession rank. One dungeon turn; effective DC 15. One attempt per dawn (6 AM in-game), when the allocation cache refreshes.":"Search Area uses Nature.")+'</p>',buttons:[{action:"search",label:mode==="manifest"?"Execute Exploit":"Search",callback:(_e,b)=>({profession:b.form.elements.profession.value,skill:b.form.elements.skill.value})},{action:"cancel",label:"Cancel",callback:()=>null}],close:()=>null});
  if(!chosen)return;
  const result=await api.request(a,scene,chosen.profession,{mode,skill:chosen.skill,tokenId:selected.id});
  if(result?.message)ui.notifications.info(result.message);return result;
 }
 return {resolve,completeTurn,use};
}
const syncing=new Set();
async function syncExpertise(a){
 if(game.user.id!==gm()?.id||a?.type!=="character"||syncing.has(a.uuid))return;
 syncing.add(a.uuid);try{
  const records=advancementQuestRecords(a),items=GATHERING.filter(k=>expertiseReward(records,k)&&!Array.from(a.items??[]).some(i=>i.getFlag?.(ID,"gatheringExpert")===k)).map(k=>({name:EXPERT_NAMES[k],type:"feat",img:professionBookIcon(k),system:{type:{value:"feat"},source:{rules:"2014"},description:{value:"<p>Expert "+k+" advancement. Dungeon resource discovery now uses the shared Search Area action and a Nature check; your earned advancement remains recorded.</p>"}},flags:{[ID]:{gatheringExpert:k}}}));
  if(items.length)await a.createEmbeddedDocuments("Item",items);
  const updates=Array.from(a.items??[]).flatMap(i=>{const k=i.getFlag?.(ID,"gatheringExpert");if(!GATHERING.includes(k))return [];const old="<p>Your "+SEARCH_NAMES[k]+" search becomes a minor dungeon-turn action. You can also gather in the same turn. One minor search per turn.</p>";return i.system?.description?.value===old?[{_id:i.id,"system.description.value":"<p>Expert "+k+" advancement. Dungeon resource discovery now uses the shared Search Area action and a Nature check; your earned advancement remains recorded.</p>"}]:[];});if(updates.length)await a.updateEmbeddedDocuments("Item",updates);
 }finally{syncing.delete(a.uuid);}
}
export function installForagingHooks(){
 Hooks.on("updateActor",(a,changes)=>{if(JSON.stringify(changes).includes("quest"))syncExpertise(a).catch(e=>console.warn(ID,"Expert gathering reward",e));});
 Hooks.once("ready",()=>{for(const a of game.actors??[])syncExpertise(a).catch(e=>console.warn(ID,"Expert gathering reward",e));});
 // Convert legacy boolean charges once, retaining spent attempts until the next dawn.
 Hooks.once("ready",async()=>{
  if(game.user.id!==gm()?.id)return;
  const actors=new Map();for(const a of game.actors??[])actors.set(a.uuid,a);
  for(const scene of game.scenes??[])for(const t of scene.tokens??[])if(t.actor&&!t.actorLink)actors.set(t.actor.uuid,t.actor);
  for(const a of actors.values()){const uses=a.getFlag(ID,USES)??{},patch={};for(const k of GATHERING)if(uses[k]===true)patch["flags."+ID+"."+USES+"."+k]=dawnCycle(game.time.worldTime);if(Object.keys(patch).length)try{await a.update(patch);}catch(e){console.warn(ID,"Manifestation dawn migration",e);}}
 });
 // Deliberate searches have a stationary origin, preventing map sweeping mid-turn.
 Hooks.on("preUpdateToken",(t,changes)=>{if(!["x","y","elevation"].some(k=>Object.hasOwn(changes??{},k)))return;const row=t.parent?.getFlag(ID,TURNS)?.[forageActorKey(t.actor?.uuid)];if(row?.pending?.tokenId===t.id&&row.turn===expeditionTurn(t.parent)){ui.notifications.warn("Finish the queued gathering search before moving.");return false;}});
}
