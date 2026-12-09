import {PUZZLE_TYPES,DIFFICULTIES,createPuzzle,puzzleMove,publicPuzzle,assistanceHint,puzzleRewardConfig,whackRound,crateCheck} from "./puzzle-engine.mjs";
import {placeNewTile,moveMapTile} from "./map-placement.mjs";
import {tileContains,tileBounds} from "./map-geometry.mjs";
import {withinLootRange} from "./corpse-loot-tables.mjs";
const ID="the-system",FLAG="puzzle",ICON="modules/the-system/assets/professions/puzzle-marker.svg";
const cfg=t=>t?.getFlag?.(ID,FLAG),esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const opt=(o,v)=>Object.entries(o).map(([k,n])=>'<option value="'+esc(k)+'" '+(v===k?"selected":"")+'>'+esc(n)+'</option>').join("");
const field=(n,h)=>'<div class="form-group"><label>'+esc(n)+'</label><div class="form-fields">'+h+'</div></div>';
const input=(n,v,type="text")=>'<input name="'+n+'" type="'+type+'" value="'+esc(v)+'">';
const check=(n,v)=>'<input type="checkbox" name="'+n+'" '+(v?"checked":"")+'>';
const int=(v,min,max)=>{const n=Number(v);if(!Number.isSafeInteger(n)||n<min||n>max)throw Error("Invalid puzzle setting.");return n;};
async function dialog(title,content,keys,label="Continue"){
 return foundry.applications.api.DialogV2.wait({classes:["ts-holographic-dialog","ts-puzzle-dialog"],window:{title},position:{width:510},content,buttons:[{action:"ok",label,callback:(_e,b)=>Object.fromEntries(keys.map(k=>[k,b.form.elements[k]?.type==="checkbox"?b.form.elements[k].checked:b.form.elements[k]?.value]))},{action:"cancel",label:"Cancel",callback:()=>null}],close:()=>null});
}
const physical=["weapon","equipment","consumable","tool","loot","container","backpack"];
const CRATE_ICON="modules/the-system/assets/professions/crate-marker.svg",BROKEN_CRATE_ICON="modules/the-system/assets/professions/crate-broken-marker.svg",WHACK_ICON="modules/the-system/assets/professions/whack-marker.svg";
const puzzleIcon=type=>type==="crate"?CRATE_ICON:type==="whack"?WHACK_ICON:ICON;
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
 for(const p of packs.filter(p=>choice.pack==="all"||choice.pack===p.collection)){try{const index=await p.getIndex({fields:["type"]});for(const d of index)add(d,p.title,d.uuid??"Compendium."+p.collection+".Item."+d._id);}catch(error){console.warn(ID,"Reward source unavailable",p.collection,error);}}
 rows.sort((a,b)=>a[1].localeCompare(b[1]));if(!rows.length)throw Error("No matching inventory items.");
 const found=await dialog("Select Puzzle Reward",field("Item",'<select name="item">'+opt(Object.fromEntries(rows.slice(0,300)),rows[0][0])+'</select>')+(rows.length>300?"<p>Showing first 300 matches. Narrow the search for more.</p>":""),["item"],"Select Reward");return found?.item??null;
}
export async function configurePuzzle(){
 if(!game.user.isGM||!canvas.scene)throw Error("Open a scene as GM.");
 const scene=canvas.scene,tiles=[...scene.tiles].filter(cfg);
 const choice=await dialog("Puzzle Manager",field("Puzzle",'<select name="tile">'+opt({new:"Create new puzzle",...Object.fromEntries(tiles.map(t=>[t.id,cfg(t).name]))},"new")+'</select>')+field("Action",'<select name="action">'+opt({edit:"Create / edit",move:"Move on map",reset:"Reset claims",delete:"Delete puzzle"},"edit")+'</select>'),["tile","action"]);
 if(!choice)return;
 const tile=scene.tiles.get(choice.tile),old=cfg(tile);
 if(choice.action!=="edit"&&!old)throw Error("Select an existing puzzle.");
 if(choice.action==="move")return moveMapTile(scene,tile);
 if(choice.action==="delete"||choice.action==="reset"){
  if(!await foundry.applications.api.DialogV2.confirm({window:{title:choice.action==="delete"?"Delete Puzzle?":"Reset Puzzle Rewards?"},content:"<p>"+(choice.action==="delete"?"Remove this puzzle tile.":"Allow characters to earn its reward again.")+"</p>"}))return;
  if(choice.action==="delete")await tile.delete();else await tile.update({["flags."+ID+"."+FLAG]:{...old,revision:foundry.utils.randomID()},...(old.type==="crate"?{"texture.src":CRATE_ICON}:{})});
  return;
 }
 const previous=puzzleRewardConfig(old??{});
 const p=await dialog("Puzzle Configuration",field("Name",input("name",old?.name??""))+field("Minigame",'<select name="type">'+opt(PUZZLE_TYPES,old?.type??"signal")+'</select>')+field("Difficulty",'<select name="difficulty">'+opt({easy:"Easy",normal:"Normal",hard:"Hard"},old?.difficulty??"normal")+'</select>')+field("Mode",'<select name="mode">'+opt(modes,old?.mode??"auto")+'</select>')+field("Whack-a-mole hits (0 = difficulty default)",input("whackHits",old?.whackHits??0,"number"))+field("Crate Strength DC (0 = difficulty default)",input("crateDC",old?.crateDC??0,"number"))+field("Group assistance skill",'<select name="skill">'+opt(skills,old?.skill??"inv")+'</select>')+field("Group assistance DC",input("dc",old?.dc??12,"number"))+field("Group reward recipients",'<select name="recipients">'+opt({all:"All joined characters",leader:"Leader only"},old?.recipients??"all")+'</select>')+field("Reward",'<select name="rewardMode">'+opt(rewardModes,previous.mode)+'</select>')+field("Gold reward (GP)",input("gold",previous.gold||10,"number"))+field("Item quantity",input("quantity",previous.quantity,"number"))+field("Hidden from players",check("hidden",tile?.hidden??false)),["name","type","difficulty","mode","whackHits","crateDC","skill","dc","recipients","rewardMode","gold","quantity","hidden"],"Continue");
 if(!p)return;if(!Object.hasOwn(PUZZLE_TYPES,p.type)||!Object.hasOwn(DIFFICULTIES,p.difficulty)||!Object.hasOwn(modes,p.mode)||!Object.hasOwn(rewardModes,p.rewardMode)||!Object.hasOwn(skills,p.skill)||!["all","leader"].includes(p.recipients))throw Error("Invalid puzzle settings.");
 let item="";
 if(["item","both"].includes(p.rewardMode)){
  if(previous.item){const existing=await fromUuid(previous.item);const keep=await dialog("Reward Item",field("Current reward",'<span>'+esc(existing?.name??previous.item)+'</span>')+field("Selection",'<select name="action">'+opt({keep:"Keep current reward",change:"Choose another item"},"keep")+'</select>'),["action"]);if(!keep)return;if(keep.action==="keep")item=previous.item;}
  if(!item){item=await selectRewardItem("");if(!item)return;}
  const doc=await fromUuid(item);if(doc?.documentName!=="Item"||doc.actor||!physical.includes(doc.type))throw Error("Select a world or compendium inventory item.");
 }
 const data={name:p.name.trim()||PUZZLE_TYPES[p.type],type:p.type,difficulty:p.difficulty,mode:p.mode==="auto"?(p.type==="crate"?"group":"individual"):p.mode,whackHits:int(p.whackHits,0,100),crateDC:int(p.crateDC,0,35),skill:p.skill,dc:int(p.dc,1,35),recipients:p.recipients,rewardMode:p.rewardMode,gold:["gold","both"].includes(p.rewardMode)?int(p.gold,0,100000):0,item,quantity:int(p.quantity,1,10000),revision:old?.revision??foundry.utils.randomID()};
 if(old&&JSON.stringify([old.type,old.difficulty,old.mode??"individual",old.whackHits??0,old.crateDC??0])!==JSON.stringify([data.type,data.difficulty,data.mode,data.whackHits,data.crateDC])){if(!await foundry.applications.api.DialogV2.confirm({window:{title:"Reset Puzzle?"},content:"<p>Changing challenge settings resets existing attempts and reward claims.</p>"}))return;data.revision=foundry.utils.randomID();}
 if(canvas.scene?.id!==scene.id)throw Error("Scene changed.");
 if(tile)await tile.update({hidden:p.hidden,...(old.type!==data.type||old.revision!==data.revision?{"texture.src":puzzleIcon(data.type)}:{}),["flags."+ID+"."+FLAG]:data});else{const g=Number(scene.grid?.size)||100;await placeNewTile(scene,{width:g,height:g,hidden:p.hidden,texture:{src:puzzleIcon(data.type)},flags:{[ID]:{[FLAG]:data}}},data.name);}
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
   if(p.type==="crate")await t.update({["flags."+ID+".puzzleCompletion"]:completion,"texture.src":BROKEN_CRATE_ICON});else await t.setFlag(ID,"puzzleCompletion",completion);sessions.delete(key);
   return claimGroup(a,t,p,completion,atomic);
  }
  const reward=await grantPuzzleReward(a,p,claim,atomic);sessions.delete(key);return {completed:true,reward};
 }finally{locks.delete(key);}
}
const open=new Set();
const instructions={signal:"Illuminate every panel. Each click toggles that panel and its orthogonal neighbors.",circuit:"Rotate each segment to restore one continuous circuit. Every segment must connect, with no exposed ends.",cipher:"Discover the hidden sequence. Exact = correct symbol and position; misplaced = correct symbol, wrong position.",whack:"Bop the glowing targets before they move. Misses do not remove hits!",crate:"Make a Strength ability check to smash the crate."};
const symbols=["◆","●","▲","■","✦","⬡"];
function circuitGraphic(mask){const dirs=[[1,24,0],[2,48,24],[4,24,48],[8,0,24]];return '<svg viewBox="0 0 48 48" width="48" height="48" aria-hidden="true">'+dirs.filter(([bit])=>mask&bit).map(([,x,y])=>'<path d="M24 24L'+x+' '+y+'" stroke="currentColor" stroke-width="4" fill="none"/>').join("")+'<circle cx="24" cy="24" r="4" fill="currentColor"/></svg>';}
async function showPuzzleCompletion(response){
 const r=response.reward??{gold:0,item:null};
 const description=response.broken?"This crate has already been smashed.":response.already?"You have already completed this puzzle.":r.gold||r.item?"Rewards acquired":"You solved the puzzle!";
 await foundry.applications.api.DialogV2.wait({classes:["ts-holographic-dialog","ts-puzzle-dialog"],window:{title:"Puzzle Complete"},content:'<div class="ts-puzzle-reward"><h2>◆ CHALLENGE CLEARED</h2><p>'+description+'</p>'+(r.gold?'<div>'+r.gold+' GP</div>':"")+(r.item?'<div><img src="'+esc(r.item.img)+'">'+esc(r.item.name)+' × '+r.item.quantity+'</div>':"")+'</div>',buttons:[{action:"ok",label:"Continue"}]});
}
export async function openPuzzle(a,t,request){
 if(!puzzleInRange(a,t))throw Error("Move within two grid squares of the puzzle.");
 const key=a.uuid+":"+t.uuid;if(open.has(key))return;open.add(key);
 try{
  let response=await request(a,t,{action:"start"}),guess=[];
  if(response.completed){await showPuzzleCompletion(response);return;}
  const root=document.createElement("section");root.className="ts-puzzle-window";document.body.append(root);
  let busy=false,closed=false,poll,targetTimer;
  const close=()=>{closed=true;clearInterval(poll);clearTimeout(targetTimer);root.remove();};
  const hook=Hooks.on("canvasTearDown",close);
  try{
   await new Promise(resolve=>{
    const finish=()=>{close();resolve();};
    async function apply(next){response=next;if(next.completed){finish();await showPuzzleCompletion(next);}else if(next.closed)finish();else render();}
    function render(){
     if(closed){resolve();return;}
     const s=response.state,g=response.group,canMove=!g||g.isLeader;guess=guess.length===s.n?guess:Array(s.n).fill(0);
     const hints=g?.hints??[];
     const grid=s.type==="whack"?'<strong class="ts-whack-count">'+s.hits+' / '+s.goal+' TARGETS HIT</strong><div class="ts-whack-meter"><b style="width:'+(100*s.hits/s.goal)+'%"></b></div><div class="ts-puzzle-grid ts-whack-grid" style="--n:3">'+Array.from({length:9},(_,i)=>'<button data-move="'+i+'" class="'+(i===s.target?"active-target":"empty-target")+'" aria-label="'+(i===s.target?"Bop target":"Empty hole")+'" '+(!canMove||i!==s.target?"disabled":"")+'>'+(i===s.target?'✦':'·')+'</button>').join("")+'</div>':s.type==="crate"?'<div class="ts-crate-challenge"><img src="'+CRATE_ICON+'" alt="Wooden crate"><strong>Strength DC '+s.dc+'</strong>'+(g?.credits?'<small>Assistance bonus: +'+Math.min(6,g.credits*2)+'</small>':"")+'<button data-smash '+(!canMove?"disabled":"")+'>Smash Crate</button></div>':s.type==="cipher"?'<div class="ts-puzzle-cipher">'+guess.map((v,i)=>'<button data-guess="'+i+'" aria-label="Cycle symbol '+(i+1)+'" '+(!canMove?"disabled":"")+'>'+symbols[v]+'</button>').join("")+'</div><button data-submit '+(!canMove?"disabled":"")+'>Submit Guess</button><div class="ts-puzzle-history">'+s.history.map(h=>'<div>'+h.guess.map(v=>symbols[v]).join(" ")+' · '+h.exact+' exact · '+h.misplaced+' misplaced</div>').join("")+'</div><small>'+s.history.length+' / '+s.limit+' attempts</small>':'<div class="ts-puzzle-grid" style="--n:'+s.n+'">'+s.board.map((v,i)=>'<button data-move="'+i+'" aria-label="Panel '+(i+1)+'" '+(!canMove?"disabled":"")+' class="'+(s.type==="signal"&&v?"lit":"")+(s.type==="circuit"&&(i===s.source||i===s.target)?" endpoint":"")+(hints.some(h=>h.index===i)?" hint":"")+'">'+(s.type==="signal"?(v?"◆":"◇"):circuitGraphic(v))+'</button>').join("")+'</div>';
     const groupHTML=g?'<aside class="ts-puzzle-group"><b>Group challenge · Leader: '+esc(g.leader)+'</b><div>'+g.members.map(m=>'<span>'+esc(m.name)+(m.assisted?(m.success?" ✓":" · checked"):"")+'</span>').join("")+'</div><small>'+g.credits+(s.type==="whack"?" bonus hit(s) available":s.type==="crate"?" Strength assistance credit(s)":" assistance hint"+(g.credits===1?"":"s")+" available")+'</small>'+(g.isLeader?((s.type==="whack"||s.type==="crate")?"":'<button data-hint '+(g.credits&&!s.failed&&!s.solved?"":"disabled")+'>Use Assistance Hint</button>')+'<button data-leave '+(s.solved?"disabled":"")+'>End Group Attempt</button>':'<button data-assist '+(g.assisted||s.failed||s.solved?"disabled":"")+'>Assist · '+esc(skills[cfg(t)?.skill??"inv"])+' DC '+(cfg(t)?.dc??12)+'</button>')+'</aside>':"";
     const hintHTML=hints.length?'<div class="ts-puzzle-hints">'+hints.map(h=>'<p>'+esc(h.text)+(h.value!==undefined?" "+symbols[h.value]:"")+'</p>').join("")+'</div>':"";
     clearTimeout(targetTimer);
     root.innerHTML='<header><b>◆ '+esc(cfg(t)?.name??"Puzzle")+'</b><button data-close aria-label="Close">×</button></header><main><small>THE SYSTEM · '+esc(PUZZLE_TYPES[s.type])+'</small><p>'+esc(instructions[s.type])+'</p>'+groupHTML+hintHTML+(s.solved?'<button data-claim '+(!canMove?"disabled":"")+'>Finalize Challenge</button>':s.failed?'<p>'+(s.type==="crate"?"The crate held! Strength check: "+s.total+(s.bonus?" + "+s.bonus:"")+" / DC "+s.dc:"Attempt failed.")+'</p>'+(canMove?'<button data-retry>Try Again</button>':'<p>Waiting for the leader to retry.</p>'):grid)+'</main>';
     if(s.type==="whack"&&canMove&&!s.solved&&!s.failed&&!busy)targetTimer=setTimeout(async()=>{
      if(closed||busy)return;busy=true;try{await apply(await request(a,t,{action:"advanceTarget",session:response.session,round:s.round}));}catch(err){ui.notifications.warn(err.message);finish();}finally{busy=false;if(!closed)render();}
     },s.interval);
    }
    root.addEventListener("click",async event=>{
     const b=event.target.closest("button");if(!b)return;if(b.hasAttribute("data-close")){if(!busy)finish();return;}if(busy||b.disabled)return;
     if(b.hasAttribute("data-guess")){const i=Number(b.dataset.guess);guess[i]=(guess[i]+1)%6;render();return;}
     let action=b.hasAttribute("data-retry")?"start":b.hasAttribute("data-smash")?"smash":b.hasAttribute("data-assist")?"assist":b.hasAttribute("data-hint")?"hint":b.hasAttribute("data-leave")?"leave":b.hasAttribute("data-claim")?"claim":b.hasAttribute("data-move")||b.hasAttribute("data-submit")?"move":null;
     if(!action)return;
     busy=true;for(const el of root.querySelectorAll("button"))el.disabled=true;
     try{if(action==="start")guess=[];await apply(await request(a,t,{action,session:response.session,round:response.state.round,move:b.hasAttribute("data-submit")?guess.slice():Number(b.dataset.move)}));}
     catch(err){ui.notifications.warn(err.message);}
     finally{busy=false;if(!closed)render();}
    });
    if(response.group&&!(response.state.type==="whack"&&response.group.isLeader))poll=setInterval(async()=>{if(busy||closed)return;busy=true;try{const next=await request(a,t,{action:"status",session:response.session});if(JSON.stringify(next)!==JSON.stringify(response))await apply(next);}catch(error){if(!String(error.message).includes("processing")){ui.notifications.warn(error.message);finish();}}finally{busy=false;}},2500);
    const observer=new MutationObserver(()=>{if(!root.isConnected){observer.disconnect();resolve();}});observer.observe(document.body,{childList:true});render();
   });
  }finally{Hooks.off("canvasTearDown",hook);close();}
 }finally{open.delete(key);}
}
