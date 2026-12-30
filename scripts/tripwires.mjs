import {cell,bounds,contains,togglePlate,canReachControl,nearPlate,entries,volley,paintPlates,animatePlates} from "./pressure-plates.mjs";
import {distance,inspectPath,detects,outcome,tileData,wireFromTile} from "./tripwire-rules.mjs";
import {canvasView,mapToClient,frameProjector,clientToMap} from "./map-geometry.mjs";
import {safeShopAudioPath} from "./shop-sounds.mjs";
import {squareEnd,inside,crossesPit,rimDistance,pathNearPit,pitAppearance,fallInto,canAssist,climb,pitForm,bindPit,readPit,restorePits,coverMaterials,canFly,escapePit} from "./pitfalls.mjs";
import {canReload,kitName,skillName,reloadFields,bindReload,reloadSettings,supplies,spendRope} from "./trap-reload.mjs";

import {autoRearms,resetAfterTrigger,settingsHTML,bindSettings,readSettings,strike,release,lowering,ropeCheck,cutRope} from "./trap-effects.mjs";
import {animateTrap,clearTrapAnimations,isLifting,knot,warning,snappedLine,snapDuration,wireWarning} from "./trap-visuals.mjs";
const ID="the-system",KEY="tripwires";
// Only retain the viewed scene. Other scenes may change while no canvas is mounted.
let indexedScene,index=new Map(),snapshot;
function wires(s){
 if(!s||s!==indexedScene)return Array.from(s?.tiles??[],wireFromTile).filter(Boolean);
 return snapshot??=Array.from(index.values());
}
function indexScene(s){
 indexedScene=null;index.clear();snapshot=null;
 if(!s)return;
 for(const w of wires(s))index.set(w.id,w);
 indexedScene=s;
}
const gm=()=>game.user.isGM&&(!game.users.activeGM||game.users.activeGM.id===game.user.id);
function sameLevel(s,w,level){
 const levels=s.tiles.get(w.id)?.levels;
 return !level||!levels||!(levels.size??levels.length)||Array.from(levels).some(l=>(l.id??l)===level);
}
async function place(s,wire,level){
 const [tile]=await s.createEmbeddedDocuments("Tile",[tileData(wire,level)]);
 if(!tile||!wireFromTile(s.tiles.get(tile.id)))throw Error("Trap tile was not saved.");
 return tile;
}
async function migrate(s,level){
 const legacy=s.getFlag(ID,KEY);
 if(!gm()||!Array.isArray(legacy)||!legacy.length)return;
 for(const w of legacy)if(!wires(s).some(x=>x.source===w.id))await place(s,w,level);
 await s.unsetFlag(ID,KEY);
}
const esc=s=>String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
const units=s=>s.grid.distance/s.grid.size;
const center=(t,p=t)=>({x:p.x+t.width*t.parent.grid.size/2,y:p.y+t.height*t.parent.grid.size/2});
function owners(t){
 const users=game.users.filter(u=>!u.isGM&&t.actor?.testUserPermission(u,"OWNER"));
 const assigned=users.filter(u=>u.character?.id===t.actor.id);
 return (assigned.length?assigned:users).map(u=>u.id);
}
const pc=t=>t.actor?.type==="character";
const creature=t=>pc(t)||t.actor?.type==="npc";
function preview(){
 return game.user.isGM?(canvas.tokens?.controlled??[]).map(o=>o.document).filter(pc):[];
}
const broken=w=>["sprung","triggered","hanging"].includes(w.state);
const snapped=w=>broken(w)||(w.state==="disarmed"&&!!w.target);
function visible(w){
 if(w.kind==="pit"&&w.state==="open")return true;
 if(w.kind==="plate"&&w.state==="triggered")return game.user.isGM&&!preview().length;
 if(broken(w)||canReload(w))return true;
 if(!game.user.isGM)return w.state==="armed"&&w.seen.includes(game.user.id);
 const selected=preview();
 return !selected.length||(w.state==="armed"&&selected.some(t=>owners(t).some(id=>w.seen.includes(id))||w.spotted?.includes(t.id)));
}
function inPit(t){return wires(t.parent).some(w=>w.kind==="pit"&&w.victims?.some(v=>v.id===t.id));}
function held(t){return wires(t.parent).some(w=>w.state==="hanging"&&w.target===t.id)||inPit(t);}
function guard(t,m,endpointOnly=false){
 if(lowering.has(t)||!creature(t))return;
 const traps=wires(t.parent);
 const pit=traps.find(w=>w.victims?.some(v=>v.id===t.id));
 if(!pit&&!traps.some(w=>w.state==="hanging"&&w.target===t.id)){
  if(!m?.destination)return;
  for(const w of traps){
   if(w.kind!=="pit"||w.state!=="open"||!sameLevel(t.parent,w,t.level?.id??t.level))continue;
   let prev=center(t,m.origin??t);
   for(const pos of [...(m.pending?.waypoints??[]),m.destination]){
    const next=center(t,pos);
    const airborne=pos.action==="fly"&&canFly(t);
    const jump=m.method==="teleport"||pos.action==="teleport";
    if(!airborne&&(inside(w,next)||(!endpointOnly&&!jump&&!inside(w,prev)&&crossesPit(w,prev,next)))){
     ui.notifications.warn("Open pit ahead. Move around the rim.");
     return false;
    }
    prev=next;
   }
  }
  return;
 }
 if(pit&&m?.destination&&[...(m.pending?.waypoints??[]),m.destination].every(p=>
  (p.elevation==null||p.elevation===t.elevation)&&inside(pit,center(t,p))))return;
 ui.notifications.warn(pit?"Use the ladder icon at the pit rim to get out.":"Snared. Click the rope to cut yourself free or wait for help.");
 return false;
}
Hooks.on("preMoveToken",(t,m)=>guard(t,m));
Hooks.on("preUpdateToken",(t,delta,options)=>{
 if(options?.systemRope&&game.user.isGM)return;
 if(["x","y","elevation"].some(k=>k in delta))return guard(t,{destination:{x:t.x,y:t.y,...delta}},true);
});
Hooks.on("preDeleteTile",tile=>{
 if(wireFromTile(tile)?.victims?.some(v=>tile.parent.tokens.get(v.id))){
  ui.notifications.warn("Rescue the occupants before removing the pit.");return false;
 }
 if(wireFromTile(tile)?.state==="hanging"){
  ui.notifications.warn("Lower the captive before deleting the snare.");return false;
 }
});
const inReach=(t,w)=>w.kind==="plate"?canReachControl(w,center(t),5/units(t.parent)):distance(center(t),w.a,w.a)*units(t.parent)<=5+1e-6;
const tools=a=>a.items.some(i=>i.type==="tool"&&(i.system.type?.baseItem==="thief"||/thieves['\u2019]? tools/i.test(i.name)));
const dispel=i=>i.type==="spell"&&(i.system.identifier==="dispel-magic"||/^dispel magic$/i.test(i.name));
const report=e=>{console.error(ID,"Tripwire",e);ui.notifications.error(e.message);};
let chain=Promise.resolve();
function change(s,fn,include){
 chain=chain.then(async()=>{
  if(!gm())return;
  const all=wires(s),before=include?all.filter(include):all;
  if(include&&!before.length)return;
  const list=structuredClone(before),alerts=[];
  let refund;
  if(!await fn(list,alerts,undo=>{refund=undo;}))return;
  const updates=[],removed=[],resets=[];
  const byId=new Map(list.map(w=>[w.id,w]));
  for(const old of before){
   const next=byId.get(old.id);
   if(!next){removed.push(old.id);continue;}
   // Broadcast resolved wire hits before resetting so clients can animate the impact.
   const reset={...next};
   if(resetAfterTrigger(old,reset)){
    if(next.state==="triggered")resets.push(reset);
    else Object.assign(next,reset);
   }else if(JSON.stringify(old)===JSON.stringify(next))continue;
   const {id,a,b,...config}=next;
   updates.push({_id:id,name:next.name,...(next.kind==="pit"?pitAppearance(next):{}),["flags."+ID+".tripwire"]:config});
  }
  if(updates.length){
   try{
    const saved=await s.updateEmbeddedDocuments("Tile",updates);
    if(resets.length&&saved?.length){
     await new Promise(resolve=>setTimeout(resolve,snapDuration));
     const ready=resets.filter(w=>s.tiles.get(w.id)&&wireFromTile(s.tiles.get(w.id))?.state==="triggered");
     if(gm()&&ready.length)await s.updateEmbeddedDocuments("Tile",ready.map(({id,state,target,helpers,capture,base})=>
      ({_id:id,["flags."+ID+".tripwire"]:{state,target,helpers,capture,base}})));
    }
    if(refund&&!saved?.length)throw Error("Reload cancelled. Rope returned.");
   }catch(error){if(refund)await refund();throw error;}
  }
  if(removed.length)await s.deleteEmbeddedDocuments("Tile",removed);
  for(const text of alerts)await ChatMessage.create({content:"<strong>Trap</strong> &mdash; "+esc(text),whisper:ChatMessage.getWhisperRecipients("GM").map(u=>u.id)});
 }).catch(report);
 return chain;
}
const queryKey="theSystemTrapMode";
const modes=["normal","advantage","disadvantage"];
// Traps share one queue, so an unanswered prompt rolls by itself instead of stalling every other trap.
const PROMPT_SECONDS=20;
async function askMode({name,flavor,assisted}){
 let timer,expired=false;
 const answer=await foundry.applications.api.DialogV2.wait({
  window:{title:"Trap | "+esc(name)},position:{width:470},
  content:"<p><strong>"+esc(flavor)+"</strong></p>"+
   (assisted?"<p>Help grants advantage. Choose Normal if disadvantage cancels it.</p>":"")+"<p>Rolls automatically in "+PROMPT_SECONDS+" seconds.</p>",
  render:(event,dialog)=>{timer??=setTimeout(()=>{expired=true;dialog.close();},PROMPT_SECONDS*1000);},
  buttons:modes.map(action=>({action,label:action[0].toUpperCase()+action.slice(1),default:action===(assisted?"advantage":"normal")})),
  rejectClose:false,close:()=>null
 });
 clearTimeout(timer);
 return expired?(assisted?"advantage":"normal"):answer;
}
Hooks.on("init",()=>{CONFIG.queries[queryKey]=askMode;});
async function chooseMode(t,flavor,assisted,requester){
 const data={name:t.name,flavor,assisted};
 const player=requester??owners(t).map(id=>game.users.get(id)).find(u=>u?.active);
 let answer;
 if(player?.active&&!player.isGM){
  try{answer=await player.query(queryKey,data,{timeout:(PROMPT_SECONDS+10)*1000});}
  catch(error){console.warn(ID,"Trap roll choice unavailable",error);}
 }
 if(!modes.includes(answer))answer=await askMode(data);
 if(!modes.includes(answer))throw Error("Trap roll cancelled. No dice were rolled.");
 return answer==="disadvantage"?{disadvantage:true}:{advantage:answer==="advantage"};
}
async function firePlates(w,t,count,alerts,stepped){
 const s=t.parent;
 const targets=Array.from(s.tokens).filter(o=>creature(o)&&sameLevel(s,w,o.level?.id??o.level)&&
  ((stepped&&o.id===t.id)||contains(w,center(o))));
 for(let i=0;i<count;i++){
  const setState=async state=>{
   const saved=await s.updateEmbeddedDocuments("Tile",[{_id:w.id,["flags."+ID+".tripwire.state"]:state}]);
   if(!saved?.length)throw Error("Pressure plate state could not be saved.");
   w.state=state;
  };
  await setState("sprung");
  await new Promise(resolve=>setTimeout(resolve,1100));
  const result=await volley(w,targets,chooseMode,report);
  alerts.push(t.name+" triggered "+w.name+". "+result);
  await setState(autoRearms(w)?"armed":"triggered");
 }
}
async function activate(w,t){
 await t.parent.updateEmbeddedDocuments("Tile",[{_id:w.id,["flags."+ID+".tripwire"]:{...t.parent.tiles.get(w.id).flags[ID].tripwire,state:"sprung",target:t.id}}]);
 try{return await strike(w,t,chooseMode);}
 catch(error){report(error);return " Automatic resolution incomplete. Check the token.";}
}
function reveal(w,ids,t){
 if(!ids.length&&!w.spotted?.includes(t.id)){w.spotted=[...(w.spotted??[]),t.id];return true;}
 const next=[...new Set([...w.seen,...ids])];
 if(next.length===w.seen.length)return false;
 w.seen=next;return true;
}
// Broad phase only. Exact segment tests still decide crossings and discoveries.
function movementFilter(t,path,passive){
 let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
 for(const p of path){
  left=Math.min(left,p.x);right=Math.max(right,p.x);
  top=Math.min(top,p.y);bottom=Math.max(bottom,p.y);
 }
 const scale=units(t.parent);
 return w=>{
  if(w.state!=="armed")return false;
  const r=(passive>=w.passiveDC?w.passiveRange/scale:0)+1e-6;
  const overlaps=(a,b)=>Math.min(a.x,b.x)<=right+r&&Math.max(a.x,b.x)>=left-r&&
   Math.min(a.y,b.y)<=bottom+r&&Math.max(a.y,b.y)>=top-r;
  if(overlaps(w.a,w.b))return true;
  if(!w.controlBox)return false;
  const box={x:w.a.x+w.controlBox.x,y:w.a.y+w.controlBox.y};
  return overlaps(box,box);
 };
}
function checkMovement(t,m){
 const s=t.parent;
 if(!gm()||!creature(t)||!wires(s).length)return;
 const points=[m?.origin,...(m?.passed?.waypoints??[]),...(m?.pending?.waypoints??[]),m?.destination??t]
  .filter(p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y)).map(p=>center(t,p));
 const path=m?.method==="teleport"?[points.at(-1)]:points;
 const ids=owners(t),skill=t.actor.system.skills?.prc;
 // GM-only NPCs already see traps and need no stored player discovery.
 if(!pc(t)&&!ids.length&&!m)return;
 const passive=skill?.passive?.value??skill?.passive??(Number.isFinite(skill?.total)?10+skill.total:undefined);
 return change(s,async(list,alerts)=>{
  let dirty=false,blocked=held(t);
  for(const w of list){
   if(!sameLevel(s,w,t.level?.id??t.level))continue;
   if(w.kind==="plate"){
    if(w.state!=="armed")continue;
    const hits=m&&!blocked?entries(w,path):0;
    if(hits){
     await firePlates(w,t,hits,alerts,true);dirty=true;
    }else if((pc(t)||ids.length)&&passive>=w.passiveDC&&nearPlate(w,path,w.passiveRange/units(s))){
     dirty=reveal(w,ids,t)||dirty;
    }
    continue;
   }
   if(w.kind==="pit"){
    if(w.state!=="armed")continue;
    const stop=path.at(-1);
    if(!stop||blocked)continue;
    if(m&&inside(w,stop)&&(!m.origin||m.origin.x!==m.destination?.x||m.origin.y!==m.destination?.y)){
     w.state="open";
     const opened=await s.updateEmbeddedDocuments("Tile",[{_id:w.id,...pitAppearance(w),["flags."+ID+".tripwire.state"]:"open"}]);
     if(!opened?.length)throw Error("Pit could not open. No save was rolled.");
     // Allow clients to paint the uncovered tile before the roll prompt.
     await new Promise(resolve=>setTimeout(resolve,450));
     dirty=true;
     try{alerts.push(t.name+await fallInto(w,t,chooseMode,path));}catch(error){report(error);}
     blocked=!!w.victims?.some(v=>v.id===t.id);
    }else if((pc(t)||ids.length)&&passive>=w.passiveDC&&pathNearPit(w,path,w.passiveRange/units(s))){
     dirty=reveal(w,ids,t)||dirty;
    }
    continue;
   }
   if(w.state!=="armed")continue;
   const result=inspectPath(w,path,units(s),passive);
   if(result==="triggered"){
    if(blocked)continue;
    const detail=await activate(w,t);blocked=w.state==="hanging";dirty=true;alerts.push(t.name+" triggered "+w.name+" on "+s.name+"."+detail);
    ui.notifications.warn(alerts.at(-1));
   }else if(result==="found"&&(pc(t)||ids.length)&&reveal(w,ids,t)){
    dirty=true;ui.notifications.info(t.name+" spotted "+w.name+" (passive Perception).");
   }
  }
  return dirty;
 },movementFilter(t,path,passive));
}
function scan(s){
 if(gm()&&wires(s).length)for(const t of s.tokens)checkMovement(t);
}
function atAnchor(t,w){
 return t&&pc(t)&&!held(t)&&t.actor.id!==t.parent.tokens.get(w.target)?.actor?.id&&
  sameLevel(t.parent,w,t.level?.id??t.level)&&inReach(t,w);
}
function helpers(w,t){
 return (w.helpers??[]).map(id=>t.parent.tokens.get(id)).filter(h=>atAnchor(h,w)&&h.actor.id!==t.actor.id);
}
function handleRope(msg,request){
 const {scene,token,id,action,capture}=request;
 const s=game.scenes.get(scene),t=s?.tokens.get(token);
 if(!t||!msg.author||!creature(t)||!t.actor.testUserPermission(msg.author,"OWNER"))return;
 return change(s,async(list,alerts,rollback)=>{
  if(["fly","str","dex","cover"].includes(action)){
   const pit=list.find(x=>x.id===id&&x.kind==="pit"&&x.state==="open");
   if(!pit||!sameLevel(s,pit,t.level?.id??t.level))return false;
   const choose=(token,label,help)=>chooseMode(token,label,help,msg.author);
   if(action!=="cover"){
    if(!await escapePit(pit,t,action,choose))return false;
    alerts.push(t.name+" escaped "+pit.name+".");return true;
   }
   const ready=()=>!held(t)&&!inside(pit,center(t))&&rimDistance(pit,center(t))*units(s)<=5&&
    !pit.victims.some(v=>s.tokens.get(v.id))&&!s.tokens.some(o=>creature(o)&&sameLevel(s,pit,o.level?.id??o.level)&&inside(pit,center(o)));
   if(!ready())return false;
   const kit=coverMaterials(t.actor);
   if(!kit.wood||!kit.shovel)return false;
   const dc=pit.coverDC??15,flavor="Cover pit - Survival DC "+dc;
   const mode=await choose(t,flavor,false);
   const rolls=await t.actor.rollSkill({skill:"sur",...mode},{configure:false},{data:{speaker:ChatMessage.getSpeaker({token:t}),flavor}});
   if(!((Array.isArray(rolls)?rolls[0]:rolls)?.total>=dc)||!ready())return false;
   const {wood,shovel}=coverMaterials(t.actor);
   if(!wood||!shovel)return false;
   rollback(await spendRope(wood));
   Object.assign(pit,{state:"armed",victims:[],seen:owners(t),spotted:[t.id]});
   alerts.push(t.name+" covered "+pit.name+".");return true;
  }
  if(action==="climb"){
   const pit=list.find(x=>x.id===id&&x.kind==="pit"&&x.state==="open");
   const victim=s.tokens.get(request.victim);
   if(!pit||!victim||held(t)||!sameLevel(s,pit,t.level?.id??t.level))return false;
   if(!await climb(pit,victim,t,center(t)))return false;
   alerts.push(t.name+" helped "+victim.name+" climb out of "+pit.name+".");
   return true;
  }
  const w=list.find(x=>x.id===id&&x.state==="hanging"&&(x.capture??null)===(capture??null));
  if(!w||!s.tokens.get(w.target)||s.tokens.get(token)!==t)return false;
  if(token===w.target){
   if(action!=="self")return false;
  }else{
   if(!atAnchor(t,w))return false;
   if(action==="help"||action==="leave"){
    w.helpers=(w.helpers??[]).filter(x=>x!==token);
    if(action==="help")w.helpers.push(token);
    return true;
   }
   if(action!=="lower")return false;
  }
  const result=await cutRope(w,s,t,helpers(w,t).length>0,(token,label,help)=>chooseMode(token,label,help,msg.author));
  alerts.push(t.name+result);
  return true;
 });
}
function rolled(msg){
 if(!gm())return;
 const request=msg.getFlag(ID,"ropeRequest");
 if(request?.action)return handleRope(msg,request);
 const attempt=msg.getFlag(ID,"tripwireAttempt"),skill=msg.system?.skill??msg.flags?.dnd5e?.roll?.skillId;
 if(!attempt&&!["prc","inv"].includes(skill))return;
 const user=msg.author,s=game.scenes.get(attempt?.scene??msg.speaker.scene??user?.viewedScene??canvas.scene?.id);
 if(!user||!s||!wires(s).length)return;
 const candidates=s.tokens.filter(t=>t.actor?.id===msg.speaker.actor);
 const t=s.tokens.get(attempt?.token??msg.speaker.token)??(candidates.length===1?candidates[0]:null);
 if(!t||!pc(t)||(msg.speaker.actor&&t.actor.id!==msg.speaker.actor)||!t.actor.testUserPermission(user,"OWNER"))return;
 const total=msg.rolls?.[0]?.total,p=center(t),ids=owners(t);
 if(!Number.isFinite(total))return;
 if(attempt?.method==="reload"){
  return change(s,async(list,alerts,rollback)=>{
   const w=list.find(x=>x.id===attempt.id);
   if(!w||!canReload(w)||w.state!==attempt.state||(w.reloadCount??0)!==attempt.count||
      skill!==w.reloadSkill||held(t)||!inReach(t,w)||!sameLevel(s,w,t.level?.id??t.level))return false;
   const {rope,error}=supplies(t.actor,w);
   if(error||total<w.reloadDC){
    alerts.push(t.name+" could not reload "+w.name+". "+(error??"Rope retained."));
    return true;
   }
   rollback(await spendRope(rope));
   Object.assign(w,{state:"armed",target:null,helpers:[],capture:null,seen:ids,spotted:[t.id],reloadCount:attempt.count+1});
   alerts.push(t.name+" reloaded "+w.name+" using 50 ft of rope.");
   return true;
  });
 }
 change(s,async(list,alerts)=>{
  let dirty=false;
  for(const w of list){
   if(w.state!=="armed"||!sameLevel(s,w,t.level?.id??t.level))continue;
   if(attempt?.state&&attempt.state!==w.state)continue;
   if(!attempt){
    const found=w.kind==="plate"?total>=w.activeDC&&nearPlate(w,[p],w.activeRange/units(s)):w.kind==="pit"?total>=w.activeDC&&rimDistance(w,p)*units(s)<=w.activeRange:detects(w,p,units(s),skill,total);
    if(found&&reveal(w,ids,t)){
     dirty=true;ui.notifications.info(t.name+" spotted "+w.name+" ("+total+").");
    }
    continue;
   }
   if(w.kind==="pit"||held(t)||w.id!==attempt.id||(!user.isGM&&!w.seen.includes(user.id))||!inReach(t,w))continue;
   const {method}=attempt,ability=msg.system.ability;
   if(method==="tools"&&(msg.system.tool!=="thief"||ability!=="dex"||!tools(t.actor)))continue;
   if(method==="arcana"&&(skill!=="arc"||ability!=="int"))continue;
   if(method==="dispel"&&(!t.actor.items.some(dispel)||ability!==t.actor.spellcastingAbility))continue;
   const result=outcome(w,method,total);
   if(!result)continue;
   if(result==="triggered"&&w.kind==="plate")await firePlates(w,t,1,alerts,false);
   else if(result==="triggered")await activate(w,t);
   else if(result==="disarmed")w.state=result;
   alerts.push(t.name+" attempted "+w.name+" ("+total+") - "+result+".");
   dirty=true;
  }
  return dirty;
 });
}
const dialog=(title,content,buttons,render)=>foundry.applications.api.DialogV2.wait({
 window:{title},position:{width:title==="Configure Traps"||title.startsWith("Pressure plate - ")?680:460},content,...(render?{render}:{}),buttons:[...buttons,{action:"cancel",label:"Cancel",callback:()=>null}],close:()=>null
});
async function playCue(path){
 const src=safeShopAudioPath(path);
 if(!src)return;
 try{
  await foundry.audio.AudioHelper.play({src,autoplay:true,volume:0.7,loop:false},false);
 }catch(error){
  console.warn(ID,"Tripwire audio",error);
  if(game.user.isGM)ui.notifications.warn("Could not play tripwire sound. Check the audio file.");
 }
}
function bindSound(_event,app){
 const root=app.element;
 bindReload(root);
 bindSettings(root);
 for(const name of ["sound","triggerSound"]){
 const input=root.querySelector('input[name="'+name+'"]');
 root.querySelector('[data-browse-sound="'+name+'"]').onclick=()=>{
  new foundry.applications.apps.FilePicker.implementation({
   type:"audio",current:input.value,callback:path=>{input.value=path;}
  }).render(true);
 };
 root.querySelector('[data-preview-sound="'+name+'"]').onclick=()=>playCue(input.value);
 }
}
async function ropeDialog(w,t){
 const self=w.target===t.id;
 if(!self&&!atAnchor(t,w))return ui.notifications.warn("Move a free character within 5 ft of the anchor.");
 const {label}=ropeCheck(w,self),helping=w.helpers?.includes(t.id);
 const others=helpers(w,t).map(h=>esc(h.name));
 const detail=self?"You will fall. Success halves the damage. Failure deals full damage and knocks you prone.":
  "Success lowers the captive safely. Failure causes a full fall. "+(others.length?"Helping &mdash; "+others.join(", ")+".":"Another character can click Help at the anchor before you cut to grant advantage.");
 const action=await dialog("Rope snare","<p><b>"+esc(t.name)+" &mdash; "+label+"</b></p><p>"+detail+"</p>",
  self?[{action:"self",label:"Cut myself free"}]:[{action:"lower",label:"Cut & lower"},{action:helping?"leave":"help",label:helping?"Stop helping":"Help"}]);
 if(!action)return;
 if(!game.users.activeGM)return ui.notifications.warn("A GM must be online.");
 const current=wires(t.parent).find(x=>x.id===w.id&&x.state==="hanging"&&x.capture===w.capture);
 if(!current||(!self&&!atAnchor(t,current)))return ui.notifications.warn("The rope is no longer available here.");
 const verb={self:"attempts to cut free.",lower:"attempts to lower the captive.",help:"helps at the rope anchor.",leave:"stops helping at the rope anchor."};
 await ChatMessage.create({speaker:ChatMessage.getSpeaker({token:t}),content:esc(t.name)+" "+verb[action],
  flags:{[ID]:{ropeRequest:{scene:t.parent.id,token:t.id,id:w.id,action,capture:w.capture??null}}}});
}
async function attempt(w){
 const tokens=canvas.tokens.controlled.filter(o=>o.actor?.isOwner&&(pc(o.document)||(w.state==="hanging"&&o.document.id===w.target&&creature(o.document))));
 if(tokens.length!==1)return ui.notifications.warn("Select one character.");
 const t=tokens[0].document,a=t.actor;
 if(w.state==="hanging")return ropeDialog(w,t);
 if(held(t))return guard(t);
 if(!inReach(t,w))return ui.notifications.warn(w.controlBox?"Move within 5 ft of the control box.":w.kind==="plate"?"Move within 5 ft of a plate.":"Move within 5 ft of the anchor.");
 if(!game.users.activeGM)return ui.notifications.warn("A GM must be online.");
 if(canReload(w)){
  const {error}=supplies(a,w);
  if(error)return ui.notifications.warn(error);
  const label=skillName(w.reloadSkill)+" DC "+w.reloadDC;
  const confirm=await dialog("Reload tripwire","<p>"+esc(label)+" &mdash; 50 ft of rope on success.</p><p>Tools: "+esc(kitName(w))+"</p>",[{action:"reload",label:"Reload"}]);
  if(confirm!=="reload"||!inReach(t,w))return;
  const data={speaker:ChatMessage.getSpeaker({token:t,actor:a}),flavor:"Reload tripwire - "+esc(label),
   flags:{[ID]:{tripwireAttempt:{scene:t.parent.id,token:t.id,id:w.id,method:"reload",state:w.state,count:w.reloadCount??0}}}};
  return a.rollSkill({skill:w.reloadSkill},{configure:true,options:{chooseAbility:false}},{data});
 }
 if(w.state!=="armed")return;
 const spell=a.items.find(dispel);
 const method=await dialog(w.kind==="plate"?"Pressure plate":w.magic?"Magical tripwire":"Mechanical tripwire",
  "<p>"+esc(t.name)+(w.kind==="plate"?" &mdash; Disable all linked plates?</p>":" &mdash; Disarm at the anchor?</p>"),w.magic?
  [{action:"arcana",label:"Intelligence (Arcana)"},...(spell?[{action:"dispel",label:"Cast Dispel Magic"}]:[])]:
  [{action:"tools",label:"Dexterity (Thieves' Tools)"}]);
 if(!method||!inReach(t,w)||!wires(t.parent).some(x=>x.id===w.id&&x.state===w.state&&visible(x)))return;
 const data={speaker:ChatMessage.getSpeaker({token:t,actor:a}),flags:{[ID]:{tripwireAttempt:{scene:t.parent.id,token:t.id,id:w.id,method,state:w.state}}}};
 const config={configure:true,options:{chooseAbility:false}};
 if(method==="tools"){
  if(!tools(a))return ui.notifications.warn("Thieves' tools are required.");
  return a.rollToolCheck({tool:"thief",ability:"dex"},config,{data});
 }
 if(method==="arcana")return a.rollSkill({skill:"arc",ability:"int"},config,{data});
 if(method==="dispel"&&spell){
  const ability=a.spellcastingAbility;
  if(!ability)return ui.notifications.warn("Set a spellcasting ability first.");
  if(!spell.system.activities?.some(activity=>activity.canUse))return ui.notifications.warn("No usable Dispel Magic activity.");
  if(!await spell.use())return;
  data.flavor="Dispel Magic - Tripwire";
  return a.rollAbilityCheck({ability},config,{data});
 }
}

async function assistPit(w){
 const selected=canvas.tokens.controlled.filter(o=>creature(o.document)&&o.actor.isOwner);
 if(selected.length!==1)return ui.notifications.warn("Select one character.");
 const t=selected[0].document;
 if(!game.users.activeGM)return ui.notifications.warn("A GM must be online.");
 const victims=w.victims.map(v=>t.parent.tokens.get(v.id)).filter(Boolean);
 if(victims.some(o=>o.id===t.id)||!victims.length){
  const actions=[];
  let content;
  if(victims.length){
   if(canFly(t))actions.push({action:"fly",label:"Fly out"});
   if(w.depth<=10)actions.push({action:"str",label:"Strength"},{action:"dex",label:"Dexterity"});
   if(!actions.length)return ui.notifications.warn("This pit is too deep to climb unassisted. Another character can lower a rope.");
   content=w.depth+" ft below the rim."+(w.depth<=10?" Climb DC 10.":"");
  }else{
   if(held(t)||inside(w,center(t))||rimDistance(w,center(t))*units(t.parent)>5)return ui.notifications.warn("Stand outside within 5 ft of the rim.");
   const {wood,shovel}=coverMaterials(t.actor);
   if(!wood||!shovel)return ui.notifications.warn("Covering a pit requires a shovel and 1 accessible Wood.");
   actions.push({action:"cover",label:"Cover pit"});
   content="Survival DC "+(w.coverDC??15)+". Success consumes 1 Wood and resets the trap.";
  }
  const action=await dialog("Pitfall","<p>"+content+"</p>",actions);
  if(action)await ChatMessage.create({speaker:ChatMessage.getSpeaker({token:t}),content:esc(t.name)+(action==="cover"?" attempts to cover the pit.":action==="fly"?" flies out of the pit.":" attempts to climb out."),
   flags:{[ID]:{ropeRequest:{scene:t.parent.id,token:t.id,id:w.id,action}}}});
  return;
 }
 if(held(t)||!canAssist(w,t,center(t)))return ui.notifications.warn("Stand outside within 5 ft of the rim with accessible rope.");
 const victim=await dialog("Lower rope",'<select name="victim">'+victims.map(o=>'<option value="'+o.id+'">'+esc(o.name)+'</option>').join("")+'</select>',
  [{action:"assist",label:"Help climb out",callback:(_e,b)=>b.form.elements.victim.value}]);
 if(victim)await ChatMessage.create({speaker:ChatMessage.getSpeaker({token:t}),content:esc(t.name)+" lowers a rope.",
  flags:{[ID]:{ropeRequest:{scene:t.parent.id,token:t.id,id:w.id,action:"climb",victim}}}});
}
function paintPit(w,a,b,project){
 const x=Math.min(a.x,b.x),y=Math.min(a.y,b.y),width=Math.abs(a.x-b.x),height=Math.abs(a.y-b.y);
 const open=w.state==="open",manage=game.user.isGM&&!preview().length&&!(open&&canvas.tokens?.controlled?.some(o=>w.victims.some(v=>v.id===o.document.id)));
 const g=document.createElementNS(layer.namespaceURI,"g");
 if(!open){
  g.innerHTML='<rect x="'+x+'" y="'+y+'" width="'+width+'" height="'+height+'" fill="none" stroke="#ffcb50" stroke-width="2.5" stroke-dasharray="8 4"/>'+wireWarning(a,b,"#ffcb50");
  if(pulses.delete(w.id)){
   const badge=g.lastElementChild,inner=document.createElementNS(layer.namespaceURI,"g");
   inner.innerHTML=badge.innerHTML;badge.replaceChildren(inner);warning(inner);
  }
 }else{
  for(const v of w.victims){
   const t=canvas.scene.tokens.get(v.id);
   if(!t||(!game.user.isGM&&(t.hidden||!t.object?.visible)))continue;
   const p=project(center(t)),bottom=project({x:center(t).x,y:t.y+t.height*canvas.scene.grid.size});
   if(!p||!bottom)continue;
   const badge=document.createElementNS(layer.namespaceURI,"g");
   badge.setAttribute("transform","translate("+p.x+" "+bottom.y+")");
   badge.innerHTML='<rect x="-34" y="-10" width="68" height="20" rx="6" fill="#091726" stroke="#75ceff"/><text text-anchor="middle" y="4" font-size="12" font-weight="bold" fill="#def6ff">&#8595; '+Number(w.depth)+' ft</text>';
   layer.append(badge);
  }
  g.innerHTML='<g transform="translate('+(x+width/2)+' '+y+')"><circle r="16" fill="#122c40" stroke="#78e4ff" stroke-width="2"/><path d="M-6 -10V10M6 -10V10M-6 -6H6M-6 0H6M-6 6H6" stroke="#dcf9ff" stroke-width="2.5"/></g>';
 }
 if(g.lastElementChild&&!drawing&&(manage||open)){
  const icon=g.lastElementChild;
  icon.style.cssText="pointer-events:all;cursor:pointer";
  const title=document.createElementNS(layer.namespaceURI,"title");
  title.textContent=manage?"Edit pitfall":open&&w.victims.length?"Climb, fly or lower rope":"Cover pit";icon.append(title);
  icon.addEventListener("click",e=>{e.stopPropagation();(manage?editPit(canvas.scene,w):assistPit(w)).catch(report);});
 }
 layer.append(g);
}
let layer,frame,drawing,baseView,needsPaint=false;
function paint(panOnly){
 if(!canvas.ready)return;
 const project=frameProjector(canvas);
 const origin=project({x:0,y:0}),axis=project({x:100,y:100});
 const view=origin&&axis&&{x:origin.x,y:origin.y,dx:axis.x-origin.x,dy:axis.y-origin.y,level:canvas.level?.id};
 if(panOnly&&layer&&view&&baseView&&baseView.level===view.level&&
    Math.abs(view.dx-baseView.dx)<1e-7&&Math.abs(view.dy-baseView.dy)<1e-7){
  layer.style.transform="translate("+ (view.x-baseView.x)+"px,"+(view.y-baseView.y)+"px)";
  return;
 }
 baseView=view;
 layer?.remove();layer=null;
 const list=wires(canvas.scene).filter(w=>visible(w)&&sameLevel(canvas.scene,w,canvas.level?.id));
 if(drawing?.a)list.push(drawing);
 if(!list.length)return;
 layer=document.createElementNS("http://www.w3.org/2000/svg","svg");
 layer.style.cssText="position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:50;overflow:hidden";
 for(const w of list){
  const a=project(w.a),b=project(w.b);
  if(!a||!b)continue;
  if(w.kind==="plate"){
   const gmEdit=game.user.isGM&&!preview().length;
   const click=!drawing&&(gmEdit||w.state==="armed")?()=> (gmEdit?edit(canvas.scene,w):attempt(w)).catch(report):null;
   paintPlates(layer,w,project,click,pulses.delete(w.id)?warning:null);
   continue;
  }
  if(w.kind==="pit"){paintPit(w,a,b,project);continue;}
  const color=w.state==="disarmed"?"#70d7b3":broken(w)?"#ff6856":"#ffcc52";
  const group=document.createElementNS(layer.namespaceURI,"g");
  const line='x1="'+a.x+'" y1="'+a.y+'" x2="'+b.x+'" y2="'+b.y+'"';
  const elapsed=performance.now()-(snaps.get(w.id)??-Infinity);
  if(elapsed>=snapDuration)snaps.delete(w.id);
  group.innerHTML=(snapped(w)?snappedLine(a,b,elapsed):'<line '+line+' stroke="#101923" stroke-width="5"/><line '+line+' stroke="#554d46" stroke-width="2.5"/><line '+line+' stroke="#282322" stroke-width="2" stroke-dasharray="3 5"/>'+
   '<circle cx="'+b.x+'" cy="'+b.y+'" r="4" fill="#8796a3" stroke="#111"/>'+wireWarning(a,b,color))+
   '<g transform="translate('+a.x+' '+a.y+')"><rect x="-16" y="-16" width="32" height="32" rx="5" fill="#132739" stroke="'+color+'" stroke-width="2"/>'+
   '<g fill="'+color+'">'+Array.from({length:8},(_,i)=>'<rect x="-2" y="-12" width="4" height="6" transform="rotate('+i*45+')"/>').join("")+
   '<circle r="9"/></g><circle r="4" fill="#132739"/></g>';
  if(w.state==="hanging"&&!isLifting(w.id)){
   const victim=canvas.scene.tokens.get(w.target);
   const pos=victim&&project(center(victim));
   if(pos&&(game.user.isGM||(!victim.hidden&&victim.object?.visible!==false))){
    const cord=document.createElementNS(layer.namespaceURI,"g");
    cord.setAttribute("transform","translate("+pos.x+" "+pos.y+") scale("+(canvas.scene.grid.size*(canvas.stage?.scale?.x??1)/100)+")");
    cord.innerHTML='<ellipse cy="56" rx="36" ry="10" fill="#000" opacity=".36"/>'+knot();
    if(victim.actor?.isOwner&&canvas.tokens.controlled.some(o=>o.document.id===victim.id)){
     cord.style.cssText="pointer-events:visiblePainted;cursor:pointer";
     cord.addEventListener("click",e=>{e.stopPropagation();attempt(w).catch(report);});
    }
    layer.append(cord);
   }
  }
  if(pulses.has(w.id)){
   const symbol=group.lastElementChild?.previousElementSibling;
   if(symbol){
    const inner=document.createElementNS(layer.namespaceURI,"g");
    inner.innerHTML=symbol.innerHTML;symbol.replaceChildren(inner);warning(inner);
   }
   pulses.delete(w.id);
  }
  if(w!==drawing&&!drawing&&(w.state==="armed"||w.state==="hanging"||canReload(w)||(game.user.isGM&&!preview().length))){
   const anchor=group.lastElementChild;
   anchor.style.cssText="pointer-events:all;cursor:pointer";
   const title=document.createElementNS(layer.namespaceURI,"title");
   title.textContent=canReload(w)&&(!game.user.isGM||preview().length)?"Reload tripwire":game.user.isGM?w.name+" - "+w.state:"Disarm tripwire";
   anchor.append(title);
   anchor.addEventListener("click",e=>{e.stopPropagation();(game.user.isGM&&!preview().length?edit(canvas.scene,w):attempt(w)).catch(report);});
  }
  layer.append(group);
  if(snapped(w)&&elapsed<snapDuration&&group.firstElementChild){
   const start=snaps.get(w.id);
   function recoil(now){
    if(!group.isConnected||snaps.get(w.id)!==start)return;
    group.firstElementChild.outerHTML=snappedLine(a,b,now-start);
    if(now-start<snapDuration)requestAnimationFrame(recoil);
    else snaps.delete(w.id);
   }
   requestAnimationFrame(recoil);
  }
 }
 document.body.append(layer);
}
function redraw(panOnly=false){
 if(panOnly!==true)needsPaint=true;
 if(!frame)frame=requestAnimationFrame(()=>{frame=null;const full=needsPaint;needsPaint=false;paint(!full);});
}
function draw(s,settings){
 drawing?.stop();
 const cover=document.createElement("div"),abort=new AbortController();
 cover.style.cssText="position:fixed;inset:0;cursor:crosshair;z-index:99999;touch-action:none";
 document.body.append(cover);
 function stop(){abort.abort();cover.remove();drawing=null;redraw();}
 if(settings.kind==="plate"){
  const size=s.grid.size,origin={x:canvas.dimensions.sceneX,y:canvas.dimensions.sceneY};
  const point=e=>clientToMap(canvas,{x:e.clientX,y:e.clientY},canvasView(canvas));
  let start,selecting=false,placingBox=!!settings.id;
  drawing={stop,kind:"plate",plates:[],size};
  const done=document.createElement("button");
  done.type="button";done.disabled=true;
  done.style.cssText="position:fixed;top:64px;left:50%;transform:translateX(-50%);width:auto;background:#132739;color:white;padding:8px 16px";
  done.textContent=placingBox?"Click to place the control box":"Drag across the affected squares";
  if(placingBox)done.style.pointerEvents="none";
  cover.append(done);
  const update=e=>{
   const p=point(e);
   if(!start||!p||selecting)return;
   const end={x:p.x-Math.sign(p.x-start.x)*.001,y:p.y-Math.sign(p.y-start.y)*.001};
   Object.assign(drawing,bounds(cell(start,size,origin),cell(end,size,origin),size));redraw();
  };
  cover.onpointerdown=e=>{
   if(e.button!==0||e.target===done)return;
   const p=point(e);if(!p)return;
   if(placingBox){
    const {a,b,plates}=settings.id?settings:drawing;
    const controlBox={x:p.x-a.x,y:p.y-a.y};
    stop();
    if(settings.id){
     change(s,list=>{
      const current=list.find(w=>w.id===settings.id&&w.kind==="plate");
      if(!current)return false;
      current.controlBox=controlBox;
      return true;
     }).then(()=>scan(s));
    }else{
     place(s,{...settings,a,b,size,plates,controlBox,state:"armed",seen:[]},canvas.level).then(()=>{
      ui.notifications.info(settings.name+" placed.");
      if(canvas.scene===s)refresh(s,false);
      scan(s);
     }).catch(report);
    }
    return;
   }
   if(!selecting){start=p;update(e);return;}
   togglePlate(drawing,cell(p,size,origin));
   done.disabled=!drawing.plates.length;
   done.textContent=done.disabled?"Select pressure squares":"Place control box (Enter)";
   redraw();
  };
  cover.onpointermove=update;
  cover.onpointerup=e=>{
   if(!start||selecting||e.button!==0)return;
   update(e);selecting=true;done.textContent="Click squares to toggle pressure plates";
  };
  done.onclick=()=>{
   if(!drawing?.plates?.length)return;
   placingBox=true;done.disabled=true;done.style.pointerEvents="none";
   done.textContent="Click to place the control box";
  };
  window.addEventListener("keydown",e=>{
   if(e.key==="Escape"||e.key==="Enter"){
    e.preventDefault();e.stopPropagation();
    if(e.key==="Escape")stop();else done.click();
   }
  },{signal:abort.signal,capture:true});
  cover.oncontextmenu=e=>{e.preventDefault();stop();};
  ui.notifications.info(placingBox?"Click anywhere to position the control box. Esc cancels.":"Drag the area, click trigger squares, then press Enter and click to place the control box. Esc cancels.");
  return;
 }
 const pit=settings.kind==="pit";
 drawing={stop,kind:settings.kind};
 const pos=e=>{
  const p=clientToMap(canvas,{x:e.clientX,y:e.clientY},canvasView(canvas));
  return pit&&drawing?.a&&p?squareEnd(drawing.a,p):p;
 };
 window.addEventListener("keydown",e=>{if(e.key==="Escape"){e.preventDefault();stop();}},{signal:abort.signal,capture:true});
 cover.oncontextmenu=e=>{e.preventDefault();stop();};
 cover.onpointermove=e=>{if(drawing?.a){drawing.b=pos(e)??drawing.b;redraw();}};
 function finish(b){
  const a=drawing.a;
  if(!b||Math.hypot(b.x-a.x,b.y-a.y)<5)return;
  stop();
  const wire={...settings,a,b,id:foundry.utils.randomID(),state:"armed",seen:[]};
  place(s,wire,canvas.level).then(()=>{
   ui.notifications.info(wire.name+" placed. "+(pit?"Click the warning to edit.":"Click the gearbox to edit."));
   if(canvas.scene===s)refresh(s,false);
   scan(s);
  }).catch(report);
 }
 cover.onpointerdown=e=>{
  if(e.button!==0)return;
  if(drawing.a)return finish(pos(e));
  drawing.a=drawing.b=pos(e);
 };
 cover.onpointerup=e=>{if(e.button===0&&drawing?.a)finish(pos(e));};
 ui.notifications.info(pit?"Drag from a corner to size the square pit. Esc cancels.":"Click the anchor, then the far end, or drag between them. Esc cancels.");
}
async function editPit(s,w){
 const result=await dialog("Pitfall"+(w?" - "+w.state:""),pitForm(w??{name:"Pitfall "+(wires(s).filter(x=>x.kind==="pit").length+1)},(label,html)=>'<div class="form-group"><label>'+label+'</label>'+html+'</div>',esc),
  [{action:"save",label:w?"Save":"Draw pitfall",callback:(_e,b)=>readPit(new FormData(b.form))},
   ...(w?[{action:"reset",label:"Cover & hide"},{action:"delete",label:"Delete"}]:[])],bindPit);
 if(!result||canvas.scene!==s)return;
 if(!w)return draw(s,result);
 if(result==="delete"&&!await foundry.applications.api.DialogV2.confirm({window:{title:"Delete pitfall"},content:"<p>Remove "+esc(w.name)+"?</p>",rejectClose:false}))return;
 await change(s,list=>{
  const i=list.findIndex(x=>x.id===w.id);
  if(i<0)return false;
  if(list[i].victims.some(v=>s.tokens.get(v.id)))throw Error("Rescue the occupants before changing the pit.");
  if(result==="delete")list.splice(i,1);
  else Object.assign(list[i],result==="reset"?{state:"armed",seen:[],spotted:[],victims:[]}:result);
  return true;
 });
 scan(s);
}
async function edit(s,w,plate=w?.kind==="plate"){
 if(w?.kind==="pit")return editPit(s,w);
 if(w?.state==="hanging"){
  const result=await dialog("Rope snare","<p>Captured at "+Number(w.height)+" ft above the starting elevation.</p>",[{action:"lower",label:"Lower safely"}]);
  if(result==="lower")await change(s,async list=>{
   const current=list.find(x=>x.id===w.id&&x.state==="hanging"&&x.target===w.target);
   if(!current)return false;
   await release(current,s,true);return true;
  });
  return;
 }
 const v=w??{...(plate?{kind:"plate",payload:"darts",damage:"2d6",damageType:"piercing",condition:"poisoned",resist:"con"}:{}),name:(plate?"Pressure plate ":"Tripwire ")+(wires(s).length+1),passiveRange:15,activeRange:15,passiveDC:15,activeDC:15,disarmDC:15,dispelDC:15,sound:CONFIG.sounds?.notification??""};
 const field=(label,html)=>'<div class="form-group"><label>'+label+'</label>'+html+'</div>';
 const number=(label,key)=>field(label,'<input type="number" required min="0" name="'+key+'" value="'+v[key]+'">');
 const audio=(label,key)=>field(label,'<div class="form-fields"><input type="text" name="'+key+'" value="'+esc(v[key]??"")+'" placeholder="'+(key==="sound"?"Silent":"Use reveal sound")+'"><button type="button" data-browse-sound="'+key+'" title="Browse audio"><i class="fas fa-folder-open"></i></button><button type="button" data-preview-sound="'+key+'" title="Preview sound"><i class="fas fa-play"></i></button></div>');
 const content='<div style="max-height:60vh;overflow:auto;padding-right:8px">'+field("Name",'<input name="label" required maxlength="70" value="'+esc(v.name)+'">')+
  field("Type",'<select name="kind"><option value="mechanical">Mechanical</option><option value="magic" '+(v.magic?"selected":"")+'>Magical</option></select>')+
  number("Passive range (ft)","passiveRange")+number("Passive Perception DC","passiveDC")+
  number("Active range (ft)","activeRange")+number("Perception / Investigation DC","activeDC")+
  number("Disarm DC","disarmDC")+number("Dispel Magic DC","dispelDC")+
  field("Trigger on failed attempt",'<input type="checkbox" name="onFail" '+(v.onFail?"checked":"")+'>')+
  (plate?"":reloadFields(v,field,esc))+audio("Reveal sound","sound")+audio("Trigger sound","triggerSound")+settingsHTML(v,field,esc)+'</div>';
 const result=await dialog((plate?"Pressure plate":"Tripwire")+(w?" - "+w.state:""),content,[
  {action:"save",label:w?"Save":plate?"Draw Area":"Draw Tripwire",callback:(_e,b)=>{
   const f=new FormData(b.form),settings={...readSettings(f),...(plate?{kind:"plate"}:reloadSettings(f)),name:f.get("label").trim()||(plate?"Pressure plate":"Tripwire"),magic:f.get("kind")==="magic",onFail:f.has("onFail"),sound:safeShopAudioPath(b.form.elements.sound.value)};
   for(const k of ["passiveRange","activeRange","passiveDC","activeDC","disarmDC","dispelDC"])settings[k]=Number(f.get(k));
   return settings;
  }},...(plate&&w?[{action:"box",label:w.controlBox?"Move Box":"Add Box"}]:[]),...(w?[{action:"reset",label:"Rearm & Hide"},{action:"delete",label:"Delete"}]:[])],bindSound);
 if(!result||s!==canvas.scene)return;
 if(!w)return draw(s,result);
 if(result==="box"&&plate)return draw(s,w);
 if(result==="delete"&&!await foundry.applications.api.DialogV2.confirm({window:{title:plate?"Delete pressure plates":"Delete tripwire"},content:"<p>Remove "+esc(w.name)+"?</p>",rejectClose:false}))return;
 await change(s,list=>{
  const i=list.findIndex(x=>x.id===w.id);
  if(i<0||list[i].state==="hanging")return false;
  if(result==="delete")list.splice(i,1);
  else Object.assign(list[i],result==="reset"?{state:"armed",seen:[],spotted:[],target:null}:result);
  return true;
 });
 scan(s);
}
export async function configureTraps(){
 if(!gm()||!canvas.ready)return ui.notifications.warn("Open a scene as the active GM.");
 const s=canvas.scene,list=wires(s);
 const id=await dialog("Configure Traps",list.length?'<select name="trap">'+list.map(w=>'<option value="'+w.id+'">'+esc(w.name)+" - "+w.state+'</option>').join("")+'</select>':"<p>Choose a trap to place.</p>",[
  {action:"new",label:"New Tripwire"},{action:"pit",label:"New Pitfall"},{action:"plate",label:"Pressure Plate"},...(list.length?[{action:"edit",label:"Edit Selected",callback:(_e,b)=>b.form.elements.trap.value}]:[])]);
 if(id==="plate"&&canvas.scene===s){
  if(s.grid.type!==1)return ui.notifications.warn("Pressure plates require a square grid.");
  return edit(s,null,true);
 }
 if(id==="pit"&&canvas.scene===s)return editPit(s);
 if(id&&canvas.scene===s)return edit(s,list.find(w=>w.id===id));
}

const pulses=new Set(),masked=new WeakSet();
function mask(tile){
 if(!tile?.document?.flags?.[ID]?.tripwire||!tile.mesh)return;
 if(tile.document.flags[ID].tripwire.kind==="pit")return;
 if(tile.document.flags[ID].tripwire.kind==="plate"||!game.user.isGM||preview().length||snapped(tile.document.flags[ID].tripwire)){
  if(tile.mesh.renderable)masked.add(tile.mesh);
  tile.mesh.renderable=false;
 }else if(masked.delete(tile.mesh))tile.mesh.renderable=true;
}
Hooks.on("refreshTile",mask);
Hooks.on("drawTile",mask);
Hooks.on("controlToken",()=>{
 if(canvas.ready)queueMicrotask(()=>{if(canvas.ready)refresh(canvas.scene,false);});
});
const snaps=new Map();
let known=new Set(),armed=new Set(),pending=new Set();
function refresh(s,notify){
 const here=wires(s).filter(w=>sameLevel(s,w,canvas.level?.id));
 for(const w of here)mask(s.tiles.get(w.id)?.object);
 const found=here.filter(visible);
 const triggered=here.filter(w=>broken(w)&&armed.has(w.id));
 const resolved=here.filter(w=>["triggered","hanging"].includes(w.state)&&(armed.has(w.id)||pending.has(w.id)));
 pending=new Set(here.filter(w=>w.state==="sprung").map(w=>w.id));
 armed=new Set(here.filter(w=>w.state==="armed").map(w=>w.id));
 redraw();
 if(notify)for(const w of triggered){
  if(w.kind==="plate")animatePlates(w,p=>mapToClient(canvas,p));
  else snaps.set(w.id,performance.now());
  void playCue(w.triggerSound||w.sound);
 }
 if(notify)for(const w of resolved)if(w.kind!=="plate")animateTrap(w,s,redraw);
 if(notify&&(!game.user.isGM||preview().length))for(const w of found){
  if(w.state==="armed"&&!known.has(w.id))pulses.add(w.id);
 }
 if(notify&&!game.user.isGM)for(const w of found)if(w.state==="armed"&&!known.has(w.id)){
  ui.notifications.warn(w.kind==="plate"?"Pressure plate detected!":w.kind==="pit"?"Pitfall detected!":"Tripwire detected!");
  void playCue(w.sound);
 }
 known=new Set(found.map(w=>w.id));
}
const positions=new WeakMap();
function remember(t){positions.set(t,{x:t.x,y:t.y});}
Hooks.on("canvasReady",()=>{
 const s=canvas.scene;
 indexScene(s);
 for(const t of s.tokens)remember(t);
 refresh(s,false);
 const level=canvas.level;
 chain=chain.then(async()=>{
  if(gm())await restorePits(s,wires(s));
  await migrate(s,level);
 }).catch(report).finally(()=>{
  if(canvas.scene===s){refresh(s,false);scan(s);}
 });
});
Hooks.on("canvasTearDown",()=>{indexScene(null);baseView=null;needsPaint=false;drawing?.stop();cancelAnimationFrame(frame);frame=null;layer?.remove();layer=null;known.clear();armed.clear();pending.clear();snaps.clear();pulses.clear();clearTrapAnimations();});
Hooks.on("canvasPan",()=>{if(layer||drawing)redraw(true);});
for(const hook of ["createTile","updateTile","deleteTile"])Hooks.on(hook,tile=>{
 if(tile.parent!==canvas.scene)return;
 const w=hook==="deleteTile"?null:wireFromTile(tile);
 if(!w&&!tile.flags?.[ID]?.tripwire&&!index.has(tile.id))return;
 if(indexedScene===tile.parent){
  if(w)index.set(tile.id,w);else index.delete(tile.id);
  snapshot=null;
 }
 refresh(tile.parent,true);
});
const moved=new WeakMap();
Hooks.on("moveToken",(t,m)=>{
 remember(t);moved.delete(t);
 if(lowering.has(t))return;
 return checkMovement(t,m);
});
Hooks.on("updateToken",(t,delta)=>{
 if(!("x" in delta||"y" in delta))return;
 const origin=positions.get(t);
 remember(t);
 if(lowering.has(t))return;
 if(inPit(t)){redraw();return;}
 if(!gm()||!creature(t)||!wires(t.parent).length)return;
 // Plain document position edits can bypass the movement workflow.
 const fallback={origin,destination:positions.get(t)};
 moved.set(t,fallback);
 setTimeout(()=>{if(moved.get(t)===fallback){moved.delete(t);checkMovement(t,fallback);}},100);
});
Hooks.on("createToken",t=>{remember(t);return checkMovement(t);});
Hooks.on("createChatMessage",rolled);
Hooks.on("updateChatMessage",(msg,delta)=>{if(delta.rolls&&!msg.getFlag(ID,"tripwireAttempt")&&!msg.getFlag(ID,"ropeRequest"))rolled(msg);});
