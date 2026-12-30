import {PUZZLE_TYPES,DIFFICULTIES,createPuzzle,puzzleMove,publicPuzzle,assistanceHint,puzzleRewardConfig,whackRound,crateCheck} from "./puzzle-engine.mjs";
import {placeNewTile,moveMapTile} from "./map-placement.mjs";
import {tileContains,tileBounds} from "./map-geometry.mjs";
import {withinLootRange} from "./corpse-loot-tables.mjs";
import {puzzleArtwork,usesDefaultPuzzleMarker,PUZZLE_MAP_MARKER,instructions,puzzleBoard,puzzleRune} from "./puzzle-presentation.mjs";
const ID="the-system",FLAG="puzzle";
const cfg=t=>t?.getFlag?.(ID,FLAG),esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const opt=(o,v)=>Object.entries(o).map(([k,n])=>'<option value="'+esc(k)+'" '+(v===k?"selected":"")+'>'+esc(n)+'</option>').join("");
const field=(n,h)=>'<div class="form-group"><label>'+esc(n)+'</label><div class="form-fields">'+h+'</div></div>';
const input=(n,v,type="text")=>'<input name="'+n+'" type="'+type+'" value="'+esc(v)+'">';
const check=(n,v)=>'<input type="checkbox" name="'+n+'" '+(v?"checked":"")+'>';
const int=(v,min,max)=>{const n=Number(v);if(!Number.isSafeInteger(n)||n<min||n>max)throw Error("Invalid puzzle setting.");return n;};
// HTMLFormControlsCollection has built-in properties such as "item" and
// "length". Always use namedItem, not property access, to read form controls.
export function readPuzzleFields(form,keys){
 return Object.fromEntries(keys.map(k=>{
  const control=form?.elements?.namedItem(k);
  if(!control||typeof control.value!=="string")throw Error("Puzzle form field missing: "+k);
  return [k,control.type==="checkbox"?control.checked:control.value];
 }));
}
async function dialog(title,content,keys,label="Continue"){
 return foundry.applications.api.DialogV2.wait({classes:["ts-holographic-dialog","ts-puzzle-dialog"],window:{title},position:{width:510},content,buttons:[{action:"ok",label,callback:(_e,b)=>readPuzzleFields(b.form,keys)},{action:"cancel",label:"Cancel",callback:()=>null}],close:()=>null});
}
const physical=["weapon","equipment","consumable","tool","loot","container","backpack"];
const modes={auto:"Automatic — shared crate, individual minigame",individual:"Individual — separate puzzle per character",group:"Group — one leader, assistance checks"};
const rewardModes={none:"None — completion popup only",gold:"Gold",item:"Compendium item",both:"Gold and compendium item"};
const skills={inv:"Investigation",arc:"Arcana",his:"History",ins:"Insight",nat:"Nature",per:"Persuasion",prc:"Perception",rel:"Religion",sle:"Sleight of Hand",sur:"Survival",ath:"Athletics",acr:"Acrobatics",med:"Medicine",ani:"Animal Handling",dec:"Deception",itm:"Intimidation",prf:"Performance",ste:"Stealth"};
async function selectRewardItem(current){
 const packs=[...game.packs].filter(p=>p.documentName==="Item").sort((a,b)=>a.title.localeCompare(b.title));
 const choice=await dialog("Find Puzzle Reward",field("Source",'<select name="pack">'+opt({all:"All item compendiums and world items",world:"World items",...Object.fromEntries(packs.map(p=>[p.collection,p.title]))},"all")+'</select>')+field("Search item name",input("search",""))+field("Or paste item UUID",input("uuid",current??"")),["pack","search","uuid"],"Find Reward");
 if(!choice)return null;if(choice.uuid.trim())return choice.uuid.trim();
 const term=choice.search.trim().toLowerCase();if(choice.pack==="all"&&!term)throw Error("Enter a search term or select a compendium.");
 const rows=[],add=(d,label,uuid)=>{if(physical.includes(d.type)&&String(d.name).toLowerCase().includes(term))rows.push([uuid,d.name+" · "+label]);};
 if(choice.pack==="all"||choice.pack==="world")for(const d of game.items)add(d,"World Items",d.uuid);
 for(const p of packs.filter(p=>choice.pack==="all"||choice.pack===p.collection)){try{const index=await p.getIndex({fields:["type"]});for(const d of index)add(d,p.title,typeof p.getUuid==="function"?p.getUuid(d._id):"Compendium."+p.collection+".Item."+d._id);}catch(error){console.warn(ID,"Reward source unavailable",p.collection,error);}}
 rows.sort((a,b)=>a[1].localeCompare(b[1]));if(!rows.length)throw Error("No matching inventory items.");
 const found=await dialog("Select Puzzle Reward",field("Item",'<select name="rewardUuid">'+opt(Object.fromEntries(rows.slice(0,300)),rows[0][0])+'</select>')+(rows.length>300?"<p>Showing first 300 matches. Narrow the search for more.</p>":""),["rewardUuid"],"Select Reward");if(!found)return null;if(!found.rewardUuid||!rows.some(([uuid])=>uuid===found.rewardUuid))throw Error("Select a valid reward item.");return found.rewardUuid;
}
function defaultMarkerUpdate(tile){
 const src=tile.texture?.src;
 return src!==PUZZLE_MAP_MARKER&&usesDefaultPuzzleMarker(src)?{"texture.src":PUZZLE_MAP_MARKER}:{};
}

const pendingMarkerRefreshes=new Map();
export function refreshPuzzleMarkers(scene){
 if(pendingMarkerRefreshes.has(scene.id))return pendingMarkerRefreshes.get(scene.id);
 const updates=[...scene.tiles].flatMap(tile=>{
  if(!cfg(tile))return [];
  const update=defaultMarkerUpdate(tile);
  return update["texture.src"]?[{_id:tile.id,...update}]:[];
 });
 if(!updates.length)return Promise.resolve(0);
 const task=scene.updateEmbeddedDocuments("Tile",updates).then(()=>updates.length)
  .finally(()=>pendingMarkerRefreshes.delete(scene.id));
 pendingMarkerRefreshes.set(scene.id,task);
 return task;
}

globalThis.Hooks?.on("canvasReady",()=>{
 if(!game.user?.isGM||game.users?.activeGM&&game.users.activeGM.id!==game.user.id||!canvas.scene)return;
 void refreshPuzzleMarkers(canvas.scene).catch(error=>console.warn(ID,"Could not refresh puzzle markers.",error));
});

export async function configurePuzzle(){
 if(!game.user.isGM||!canvas.scene)throw Error("Open a scene as GM.");
 const scene=canvas.scene,tiles=[...scene.tiles].filter(cfg);
 const choice=await dialog("Puzzle Manager",field("Puzzle",'<select name="tile">'+opt({new:"Create new puzzle",...Object.fromEntries(tiles.map(t=>[t.id,cfg(t).name]))},"new")+'</select>')+field("Action",'<select name="action">'+opt({edit:"Create / edit",move:"Move on map",reset:"Reset claims",art:"Refresh scene puzzle markers",delete:"Delete puzzle"},"edit")+'</select>'),["tile","action"]);
 if(!choice)return;
 if(choice.action==="art"){
  const changed=await refreshPuzzleMarkers(scene);
  ui.notifications.info(changed?"Puzzle markers refreshed.":"Puzzle markers are up to date.");
  return;
 }
 const tile=scene.tiles.get(choice.tile),old=cfg(tile);
 if(choice.action!=="edit"&&!old)throw Error("Select an existing puzzle.");
 if(choice.action==="move")return moveMapTile(scene,tile);
 if(choice.action==="delete"||choice.action==="reset"){
  if(!await foundry.applications.api.DialogV2.confirm({window:{title:choice.action==="delete"?"Delete Puzzle?":"Reset Puzzle Rewards?"},content:"<p>"+(choice.action==="delete"?"Remove this puzzle tile.":"Allow characters to earn its reward again.")+"</p>"}))return;
  if(choice.action==="delete")await tile.delete();else await tile.update({["flags."+ID+"."+FLAG]:{...old,revision:foundry.utils.randomID()},...defaultMarkerUpdate(tile)});
  return;
 }
 const previous=puzzleRewardConfig(old??{});
 let draft={name:old?.name??"",type:old?.type??"signal",difficulty:old?.difficulty??"normal",mode:old?.mode??"auto",whackHits:old?.whackHits??0,crateDC:old?.crateDC??0,skill:old?.skill??"inv",dc:old?.dc??12,recipients:old?.recipients??"all",rewardMode:previous.mode,gold:previous.gold||10,quantity:previous.quantity,hidden:tile?.hidden??false},item=previous.item||"",itemName="",notice="";
 // Return to the populated form if the reward browser is cancelled, an item
 // is unavailable, or the GM cancels map placement. Only Cancel here discards.
 while(true){
  if(canvas.scene?.id!==scene.id)throw Error("Scene changed.");
  const selected=await dialog("Puzzle Configuration",'<section class="ts-puzzle-config">'+(notice?'<p role="alert">'+esc(notice)+'</p>':"")+field("Name",input("name",draft.name))+field("Minigame",'<select name="type">'+opt(PUZZLE_TYPES,draft.type)+'</select>')+field("Difficulty",'<select name="difficulty">'+opt({easy:"Easy",normal:"Normal",hard:"Hard"},draft.difficulty)+'</select>')+field("Mode",'<select name="mode">'+opt(modes,draft.mode)+'</select>')+'<div class="ts-puzzle-opt-whack">'+field("Sparks to catch (0 = difficulty default)",input("whackHits",draft.whackHits,"number"))+'</div><div class="ts-puzzle-opt-crate">'+field("Crate Strength DC (0 = difficulty default)",input("crateDC",draft.crateDC,"number"))+'</div><details><summary>Group Assistance</summary>'+field("Group assistance skill",'<select name="skill">'+opt(skills,draft.skill)+'</select>')+field("Group assistance DC",input("dc",draft.dc,"number"))+field("Group reward recipients",'<select name="recipients">'+opt({all:"All joined characters",leader:"Leader only"},draft.recipients)+'</select>')+'</details>'+field("Reward",'<select name="rewardMode">'+opt(rewardModes,draft.rewardMode)+'</select>')+field("Gold reward (GP)",input("gold",draft.gold,"number"))+field("Item quantity",input("quantity",draft.quantity,"number"))+(item?field("Selected reward",'<span>'+esc(itemName||item)+'</span>')+field("Change reward item",check("changeReward",false)):"")+field("Hidden from players",check("hidden",draft.hidden))+'</section>',["name","type","difficulty","mode","whackHits","crateDC","skill","dc","recipients","rewardMode","gold","quantity","hidden",...(item?["changeReward"]:[])],tile?"Save Puzzle":"Continue to Placement");
  if(!selected)return;
  draft={...draft,...selected};const p=draft;notice="";
  try{
   if(!Object.hasOwn(PUZZLE_TYPES,p.type)||!Object.hasOwn(DIFFICULTIES,p.difficulty)||!Object.hasOwn(modes,p.mode)||!Object.hasOwn(rewardModes,p.rewardMode)||!Object.hasOwn(skills,p.skill)||!["all","leader"].includes(p.recipients))throw Error("Invalid puzzle settings.");
   const needsItem=["item","both"].includes(p.rewardMode);
   const data={name:p.name.trim()||PUZZLE_TYPES[p.type],type:p.type,difficulty:p.difficulty,mode:p.mode==="auto"?(p.type==="crate"?"group":"individual"):p.mode,whackHits:int(p.whackHits,0,100),crateDC:int(p.crateDC,0,35),skill:p.skill,dc:int(p.dc,1,35),recipients:p.recipients,rewardMode:p.rewardMode,gold:["gold","both"].includes(p.rewardMode)?int(p.gold,0,100000):0,item:"",quantity:int(p.quantity,1,10000),revision:old?.revision??foundry.utils.randomID()};
   if(needsItem){
    if(!item||p.changeReward){const chosen=await selectRewardItem("");p.changeReward=false;if(!chosen){notice="Reward selection canceled. Your puzzle settings are preserved.";continue;}item=chosen;itemName="";}
    let doc;try{doc=await fromUuid(item);}catch{}
    if(doc?.documentName!=="Item"||doc.actor||!physical.includes(doc.type)){item="";itemName="";throw Error("The selected reward is not an available inventory item. Choose another item.");}
    item=doc.uuid||item;itemName=doc.name;data.item=item;
   }
   if(old&&JSON.stringify([old.type,old.difficulty,old.mode??"individual",old.whackHits??0,old.crateDC??0])!==JSON.stringify([data.type,data.difficulty,data.mode,data.whackHits,data.crateDC])){
    if(!await foundry.applications.api.DialogV2.confirm({window:{title:"Reset Puzzle?"},content:"<p>Changing challenge settings resets existing attempts and reward claims.</p>"})){notice="Reset canceled. Your puzzle settings are preserved.";continue;}data.revision=foundry.utils.randomID();
   }
   if(canvas.scene?.id!==scene.id)throw Error("Scene changed.");
   if(tile){
    await tile.update({hidden:p.hidden,...defaultMarkerUpdate(tile),["flags."+ID+"."+FLAG]:data});
    ui.notifications.info("Puzzle updated: "+data.name);return;
   }
   const g=Number(scene.grid?.size)||100;
   ui.notifications.info("Click the map to place "+data.name+".");
   const created=await placeNewTile(scene,{width:g,height:g,hidden:p.hidden,texture:{src:PUZZLE_MAP_MARKER},flags:{[ID]:{[FLAG]:data}}},data.name);
   if(!created){notice="Placement canceled. Your puzzle settings and reward are preserved.";continue;}
   ui.notifications.info("Puzzle placed: "+data.name);return created;
  }catch(error){
   console.warn(ID,"Puzzle configuration",error);
   if(canvas.scene?.id!==scene.id)throw error;
   notice=error.message||String(error);ui.notifications.warn(notice);
  }
 }
}
export function puzzleInRange(a,t,user=game.user){
 if(!t||t.documentName!=="Tile"||!t.parent?.tiles?.get(t.id)||!cfg(t)||t.hidden&&!user.isGM)return false;
 const b=tileBounds(t);return !!b&&[...t.parent.tokens].some(k=>k.actor?.uuid===a?.uuid&&!k.hidden&&(user.isGM||k.disposition===1)&&withinLootRange(k,{...b,tile:true},Number(t.parent.grid?.size)||100));
}
export function hitPuzzle(a,point){
 for(const t of canvas.scene?.tiles??[]){if(!cfg(t)||!tileContains(t,point)||!puzzleInRange(a,t))continue;if(!game.user.isGM&&canvas.visibility?.tokenVision&&!canvas.visibility.testVisibility(point,{tolerance:2}))continue;return {profession:"puzzle",tileUuid:t.uuid};}return null;
}
const sessions=new Map(),locks=new Set();
const claimKey=(t,p)=>"puzzle:"+t.parent.id+":"+t.id+":"+p.revision;
const claimed=(a,claim)=>a.getFlag(ID,"shopReceipts")?.[claim]===true;
function groupView(session,a,user){
 return {session:session.id,state:publicPuzzle(session.state),group:{leader:session.leaderName,isLeader:session.leader===a.uuid&&session.leaderUser===user.id,members:Object.values(session.members).map(m=>({name:m.name,assisted:m.assisted,success:m.success})),assisted:!!session.members[a.uuid]?.assisted,credits:session.credits,hints:session.hints}};
}
async function grantPuzzleReward(a,p,claim,atomic){
 const r=puzzleRewardConfig(p),reward={gold:r.gold,item:null};
 if(claimed(a,claim))return {already:true};
 let data;
 if(r.item){const doc=await fromUuid(r.item);if(doc?.documentName!=="Item"||!physical.includes(doc.type)||doc.actor)throw Error("Puzzle reward item unavailable. Ask the GM.");data=doc.toObject();for(const k of ["_id","_stats","ownership","folder","sort"])delete data[k];data.system.quantity=1;if("container" in data.system)data.system.container=null;if("equipped" in data.system)data.system.equipped=false;if("attuned" in data.system)data.system.attuned=false;reward.item={name:doc.name,img:doc.img,quantity:r.quantity};}
 try{await atomic(a,tx=>{if(claimed(a,claim))throw Error("Reward already claimed.");if(r.gold)tx.credit("gp",r.gold);if(data)tx.add(data,r.quantity);tx.shopReceipt(claim);});}
 catch(error){if(!claimed(a,claim))throw error;}
 if(!claimed(a,claim))throw Error("Reward not verified. Ask the GM before retrying.");
 return reward;
}
async function claimGroup(a,t,p,completion,atomic){
 if(!completion.members.includes(a.uuid))throw Error("This group challenge has already been completed.");
 if(!completion.recipients.includes(a.uuid))return {completed:true,reward:{gold:0,item:null},noReward:true};
 const reward=await grantPuzzleReward(a,completion.reward,claimKey(t,p),atomic);
 return {completed:true,reward:reward.already?{gold:0,item:null}:reward,already:!!reward.already};
}
export async function resolvePuzzleAction(a,t,user,request,atomic){
 if(!user?.active||a?.type!=="character"||!a.testUserPermission(user,"OWNER")||!puzzleInRange(a,t,user)||user.viewedScene&&user.viewedScene!==t.parent.id)throw Error("Select your character near the puzzle.");
 const p=cfg(t),claim=claimKey(t,p),group=p.mode==="group",key=group?t.uuid+":group":a.uuid+":"+t.uuid;
 if(locks.has(key))throw Error("Puzzle is processing. Try again.");
 locks.add(key);
 try{
  const complete=t.getFlag(ID,"puzzleCompletion");
  if(group&&complete?.revision===p.revision){if(p.type==="crate"&&!complete.members.includes(a.uuid))return {completed:true,already:true,broken:true,reward:{gold:0,item:null}};return claimGroup(a,t,p,complete,atomic);}
  if(!group&&claimed(a,claim))return {completed:true,reward:{gold:0,item:null},already:true};
  let session=sessions.get(key);
  const valid=session&&session.revision===p.revision&&session.config===JSON.stringify(p)&&Date.now()<session.expires;
  if(request.action==="start"){
   if(!valid||session.state.failed&&(!group||p.type==="crate"||session.leader===a.uuid&&session.leaderUser===user.id)){
    session={id:foundry.utils.randomID(24),revision:p.revision,config:JSON.stringify(p),expires:Date.now()+3600000,state:createPuzzle(p.type,p.difficulty,Math.random,p),leader:a.uuid,leaderUser:user.id,leaderName:a.name,members:{[a.uuid]:{name:a.name,user:user.id,assisted:false}},credits:0,hints:[]};sessions.set(key,session);
   }
   if(group){if(!session.members[a.uuid])session.members[a.uuid]={name:a.name,user:user.id,assisted:false};return groupView(session,a,user);}
   return {session:session.id,state:publicPuzzle(session.state)};
  }
  if(!valid||session.id!==request.session)throw Error("Puzzle attempt expired. Reopen the puzzle.");
  const leader=session.leader===a.uuid&&session.leaderUser===user.id;
  if(group&&!session.members[a.uuid])throw Error("Join the group puzzle first.");
  if(request.action==="status"&&group)return groupView(session,a,user);
  if(request.action==="leave"&&group&&leader&&!session.state.solved){sessions.delete(key);return {closed:true};}
  if(request.action==="assist"&&group){
   const member=session.members[a.uuid];
   if(leader||session.leader===a.uuid||member.assisted||member.user!==user.id||session.state.failed||session.state.solved)throw Error("Assistance is unavailable.");
   const rolls=await a.rollSkill({skill:p.skill??"inv"},{configure:false,options:{chooseAbility:false}},{data:{flavor:"Puzzle assistance · "+p.name+" · DC "+(p.dc??12)}}),roll=Array.isArray(rolls)?rolls[0]:rolls;
   if(!Number.isFinite(roll?.total))throw Error("Assistance check cancelled.");
   if(JSON.stringify(cfg(t))!==JSON.stringify(p)||!puzzleInRange(a,t,user))throw Error("Puzzle changed or character moved away.");
   member.assisted=true;member.success=roll.total>=(p.dc??12);if(member.success)session.credits++;
   return groupView(session,a,user);
  }
  if(group&&!leader)throw Error("Only the group leader can solve the puzzle.");
  if(request.action==="hint"&&group){
   if(session.state.type==="whack"||session.state.type==="crate")throw Error("Assistance is applied automatically.");
   if(session.credits<1||session.state.failed||session.state.solved)throw Error("No assistance hints available.");
   const hint=assistanceHint(session.state,session.hints);if(!hint)throw Error("No further hints available.");
   session.credits--;session.hints=session.state.type==="cipher"?[...session.hints,hint]:[hint];return groupView(session,a,user);
  }
  if(!["move","claim","smash","advanceTarget"].includes(request.action))throw Error("Invalid puzzle action.");
  if(!session.state.solved){
   if(session.state.failed)throw Error("Start another attempt.");
   if(session.state.type==="crate"){
    if(request.action!=="smash")throw Error("Make a Strength check.");
    const rolls=await a.rollAbilityCheck({ability:"str"},{configure:false},{data:{flavor:"Smash "+esc(p.name)+" · DC "+session.state.dc}}),roll=Array.isArray(rolls)?rolls[0]:rolls;
    if(!Number.isFinite(roll?.total))throw Error("Strength check cancelled.");
    if(!puzzleInRange(a,t,user)||JSON.stringify(cfg(t))!==JSON.stringify(p))throw Error("Puzzle changed or character moved away.");
    session.state=crateCheck(session.state,roll.total,group?session.credits:0);
   }else if(session.state.type==="whack"){
    if(!["move","advanceTarget"].includes(request.action))throw Error("Hit the active target.");
    const before=session.state;
    session.state=whackRound(before,{kind:request.action==="advanceTarget"?"advance":"hit",round:request.round,index:request.move},{credits:group?session.credits:0});
    session.credits-=Math.max(0,session.state.hits-before.hits-1);
   }else{
    if(request.action!=="move")throw Error("Solve the puzzle first.");
    session.state=puzzleMove(session.state,request.move);if(session.state.type!=="cipher")session.hints=[];
   }
  }
  if(!session.state.solved)return group?groupView(session,a,user):{session:session.id,state:publicPuzzle(session.state)};
  if(!puzzleInRange(a,t,user)||JSON.stringify(cfg(t))!==JSON.stringify(p))throw Error("Puzzle changed. Reopen it.");
  if(group){
   const members=Object.keys(session.members),recipients=p.recipients==="leader"?[a.uuid]:members;
   const completion={revision:p.revision,members,recipients,reward:{...puzzleRewardConfig(p),rewardMode:puzzleRewardConfig(p).mode}};
   // Persist the solved group before granting rewards; each participant can
   // safely retry a missing payout using the actor's transaction receipt.
   await t.setFlag(ID,"puzzleCompletion",completion);sessions.delete(key);
   return claimGroup(a,t,p,completion,atomic);
  }
  const reward=await grantPuzzleReward(a,p,claim,atomic);sessions.delete(key);return {completed:true,reward};
 }finally{locks.delete(key);}
}
const open=new Set();

async function showPuzzleCompletion(response,type){
 const reward=response.reward??{gold:0,item:null};
 const description=response.broken?"This crate has already been smashed.":response.already?"You have already completed this puzzle.":
  reward.gold||reward.item?"Rewards acquired.":"You solved the puzzle.";
 await foundry.applications.api.DialogV2.wait({classes:["ts-holographic-dialog","ts-puzzle-dialog"],window:{title:"Puzzle Complete"},
  content:'<div class="ts-puzzle-reward"><img class="ts-puzzle-reward-art" src="'+puzzleArtwork(type,type==="crate")+'" alt=""><p>'+description+'</p>'+
   (reward.gold?'<div>'+reward.gold+' GP</div>':"")+
   (reward.item?'<div><img src="'+esc(reward.item.img)+'" alt="">'+esc(reward.item.name)+' × '+reward.item.quantity+'</div>':"")+'</div>',
  buttons:[{action:"ok",label:"Continue"}]});
}

function groupControls(group,state,puzzle){
 if(!group)return "";
 const physical=state.type==="whack"||state.type==="crate",ended=state.solved||state.failed;
 const assistance=state.type==="whack"?"bonus hits":state.type==="crate"?"Strength assistance credits":"hints available";
 const members=group.members.map(member=>'<span>'+esc(member.name)+(member.assisted?(member.success?" ✓":" · checked"):"")+'</span>').join("");
 return '<details class="ts-puzzle-group" data-puzzle-group><summary>Group · '+esc(group.leader)+' leads</summary><div>'+members+'</div>'+
  '<small>'+group.credits+' '+assistance+'</small><div class="ts-puzzle-actions">'+
  (group.isLeader?
   (physical?"":'<button data-hint '+(group.credits&&!ended?"":"disabled")+'>Use Hint</button>')+
   '<button data-leave '+(state.solved?"disabled":"")+'>End Group Attempt</button>':
   '<button data-assist '+(group.assisted||ended?"disabled":"")+'>Assist · '+esc(skills[puzzle?.skill??"inv"])+' DC '+(puzzle?.dc??12)+'</button>')+
  '</div></details>';
}

export async function openPuzzle(a,t,request){
 if(!puzzleInRange(a,t))throw Error("Move within two grid squares of the puzzle.");
 const key=a.uuid+":"+t.uuid;
 if(open.has(key))return;
 open.add(key);
 try{
  const puzzle=cfg(t);
  let response=await request(a,t,{action:"start"}),guess=[];
  if(response.completed){await showPuzzleCompletion(response,puzzle.type);return;}
  const previouslyFocused=document.activeElement;
  const root=document.createElement("section");
  root.className="ts-puzzle-window";
  root.dataset.puzzle=response.state.type;
  root.tabIndex=-1;
  root.setAttribute("role","dialog");
  root.setAttribute("aria-label",puzzle.name);
  document.body.append(root);
  let busy=false,closed=false,poll,targetTimer,echoTimer,echoCue=null,echoPlaying=false,echoReadyStage=0,echoText=false;
  const close=()=>{
   if(closed)return;
   const restore=root.contains(document.activeElement);
   closed=true;
   clearInterval(poll);
   clearTimeout(targetTimer);
   clearTimeout(echoTimer);
   root.remove();
   if(restore)previouslyFocused?.focus?.();
  };
  const hook=Hooks.on("canvasTearDown",close);
  try{
   await new Promise(resolve=>{
    const finish=()=>{close();resolve();};
    // A leader closing the window ends the group attempt, so others are not left locked out.
    // A broken crate stays broken, as before.
    const dismiss=()=>{
     const state=response.state;
     if(!closed&&response.group?.isLeader&&!state.solved&&!(state.failed&&state.type==="crate"))request(a,t,{action:"leave",session:response.session}).catch(error=>console.debug(ID,"Group puzzle already ended",error.message));
     finish();
    };
    async function apply(next){
     const stageChanged=next.state?.stage!==response.state?.stage;
     response=next;
     if(stageChanged){echoText=false;echoReadyStage=0;}
     if(next.completed){finish();await showPuzzleCompletion(next,puzzle.type);}
     else if(next.closed)finish();
    }
    function render(){
     if(closed){resolve();return;}
     const s=response.state,g=response.group,canMove=!g||g.isLeader;
     if(guess.length!==s.n)guess=Array(s.n).fill(0);
     const hints=g?.hints??[],active=document.activeElement,focused=root.contains(active)?[...active.attributes].find(attr=>attr.name.startsWith("data-")):null;
     const content=root.querySelector("main");
     const scroll=content?.scrollTop??0,groupOpen=root.querySelector("[data-puzzle-group]")?.open??(!!g&&!g.isLeader);
     const description=PUZZLE_TYPES[s.type];
     const hintHTML=hints.length?'<div class="ts-puzzle-hints" role="status">'+hints.map(h=>'<p>'+esc(h.text)+(h.value!==undefined?" "+puzzleRune(h.value):"")+'</p>').join("")+'</div>':"";
     const retry=s.type==="crate"?"The crate held. Strength "+s.total+(s.bonus?" + "+s.bonus:"")+" against DC "+s.dc+".":"The lock rejected this attempt.";
     const grid=puzzleBoard(s,{canMove,hints,guess,group:g,echoCue,echoPlaying,echoReady:echoReadyStage===s.stage,echoText});
     const interaction=s.solved?'<button data-claim class="ts-puzzle-primary" '+(!canMove?"disabled":"")+'>Finalize Challenge</button>':
      s.failed?'<p>'+retry+'</p>'+(canMove?'<button data-retry class="ts-puzzle-primary">Try Again</button>':'<p>Waiting for the leader to retry.</p>'):grid;
     clearTimeout(targetTimer);
     root.innerHTML='<header><div class="ts-puzzle-emblem"><img src="'+puzzleArtwork(s.type)+'" alt=""></div><div><h2>'+esc(puzzle.name||description)+'</h2>'+
      (puzzle.name&&puzzle.name!==description?'<small>'+esc(description)+'</small>':"")+
      '</div><button data-close aria-label="Close">×</button></header><main><p class="ts-puzzle-instructions">'+esc(instructions[s.type])+
      '</p>'+hintHTML+interaction+groupControls(g,s,puzzle)+'</main>';
     root.querySelector("main").scrollTop=scroll;
     const groupDetails=root.querySelector("[data-puzzle-group]");
     if(groupDetails)groupDetails.open=groupOpen;
     if(focused)[...root.querySelectorAll("button")].find(el=>!el.disabled&&el.getAttribute(focused.name)===focused.value)?.focus({preventScroll:true});
     if(s.type==="whack"&&canMove&&!s.solved&&!s.failed&&!busy)targetTimer=setTimeout(async()=>{
      if(closed||busy)return;
      busy=true;
      try{await apply(await request(a,t,{action:"advanceTarget",session:response.session,round:s.round}));}
      catch(error){ui.notifications.warn(error.message);finish();}
      finally{busy=false;if(!closed)render();}
     },s.interval);
    }
    function playEcho(){
     const {stage,preview}=response.state;
     echoText=false;
     echoPlaying=true;
     let index=0;
     const next=()=>{
      echoCue=preview[index++];
      if(echoCue==null){echoPlaying=false;echoReadyStage=stage;render();return;}
      render();
      echoTimer=setTimeout(()=>{echoCue=null;render();echoTimer=setTimeout(next,160);},540);
     };
     next();
    }
    root.addEventListener("keydown",event=>{
     if(event.key==="Escape"&&!busy){event.preventDefault();event.stopPropagation();dismiss();}
    });
    root.addEventListener("click",async event=>{
     const button=event.target.closest("button");
     if(!button)return;
     if(button.hasAttribute("data-close")){if(!busy)dismiss();return;}
     if(busy||button.disabled)return;
     if(button.hasAttribute("data-play")){playEcho();return;}
     if(button.hasAttribute("data-show")){
      echoReadyStage=response.state.stage;
      echoText=!echoText;
      render();
      return;
     }
     if(button.hasAttribute("data-guess")){
      const i=Number(button.dataset.guess);
      guess[i]=(guess[i]+1)%6;
      render();
      return;
     }
     const action=button.hasAttribute("data-retry")?"start":button.hasAttribute("data-smash")?"smash":
      button.hasAttribute("data-assist")?"assist":button.hasAttribute("data-hint")?"hint":
      button.hasAttribute("data-leave")?"leave":button.hasAttribute("data-claim")?"claim":
      button.hasAttribute("data-move")||button.hasAttribute("data-submit")?"move":null;
     if(!action)return;
     busy=true;
     const controls=[...root.querySelectorAll("button:not(:disabled)")];
     for(const el of controls)el.disabled=true;
     try{
      if(action==="start")guess=[];
      await apply(await request(a,t,{action,session:response.session,round:response.state.round,
       move:button.hasAttribute("data-submit")?guess.slice():Number(button.dataset.move)}));
     }catch(error){ui.notifications.warn(error.message);}
     finally{
      busy=false;
      if(!closed){for(const el of controls)el.disabled=false;button.focus({preventScroll:true});render();}
     }
    });
    if(response.group&&!(response.state.type==="whack"&&response.group.isLeader))poll=setInterval(async()=>{
     if(busy||closed)return;
     busy=true;
     let changed=false;
     try{
      const next=await request(a,t,{action:"status",session:response.session});
      changed=JSON.stringify(next)!==JSON.stringify(response);
      if(changed)await apply(next);
     }catch(error){
      if(!String(error.message).includes("processing")){ui.notifications.warn(error.message);finish();}
     }finally{busy=false;if(changed&&!closed)render();}
    },2500);
    const observer=new MutationObserver(()=>{if(!root.isConnected){observer.disconnect();resolve();}});
    observer.observe(document.body,{childList:true});
    render();
    root.focus();
   });
  }finally{Hooks.off("canvasTearDown",hook);close();}
 }finally{open.delete(key);}
}
