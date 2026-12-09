import {PUZZLE_TYPES,DIFFICULTIES,createPuzzle,puzzleMove,publicPuzzle} from "./puzzle-engine.mjs";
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
  if(choice.action==="delete")await tile.delete();else await tile.setFlag(ID,FLAG,{...old,revision:foundry.utils.randomID()});
  return;
 }
 const p=await dialog("Puzzle Configuration",field("Name",input("name",old?.name??""))+field("Minigame",'<select name="type">'+opt(PUZZLE_TYPES,old?.type??"signal")+'</select>')+field("Difficulty",'<select name="difficulty">'+opt({easy:"Easy",normal:"Normal",hard:"Hard"},old?.difficulty??"normal")+'</select>')+field("Gold reward (GP)",input("gold",old?.gold??10,"number"))+field("Reward item UUID (optional)",input("item",old?.item??""))+field("Item quantity",input("quantity",old?.quantity??1,"number"))+field("Hidden from players",check("hidden",tile?.hidden??false)),["name","type","difficulty","gold","item","quantity","hidden"],tile?"Save Puzzle":"Place Puzzle");
 if(!p)return;if(!Object.hasOwn(PUZZLE_TYPES,p.type)||!Object.hasOwn(DIFFICULTIES,p.difficulty))throw Error("Invalid puzzle type.");
 const item=p.item.trim();if(item){const doc=await fromUuid(item);if(doc?.documentName!=="Item"||doc.actor||!["weapon","equipment","consumable","tool","loot","container","backpack"].includes(doc.type))throw Error("Use a world or compendium inventory item UUID.");}
 const data={name:p.name.trim()||PUZZLE_TYPES[p.type],type:p.type,difficulty:p.difficulty,gold:int(p.gold,0,100000),item,quantity:int(p.quantity,1,10000),revision:old?.revision??foundry.utils.randomID()};
 if(canvas.scene?.id!==scene.id)throw Error("Scene changed.");
 if(tile)await tile.update({hidden:p.hidden,["flags."+ID+"."+FLAG]:data});else{const g=Number(scene.grid?.size)||100;await placeNewTile(scene,{width:g,height:g,hidden:p.hidden,texture:{src:ICON},flags:{[ID]:{[FLAG]:data}}},data.name);}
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
export async function resolvePuzzleAction(a,t,user,request,atomic){
 if(!user?.active||a?.type!=="character"||!a.testUserPermission(user,"OWNER")||!puzzleInRange(a,t,user)||user.viewedScene&&user.viewedScene!==t.parent.id)throw Error("Select your character near the puzzle.");
 const p=cfg(t),claim=claimKey(t,p),key=user.id+":"+a.uuid+":"+t.uuid;
 if(a.getFlag(ID,"shopReceipts")?.[claim])throw Error("This character has already claimed the puzzle reward.");
 if(locks.has(key))throw Error("Puzzle is processing.");
 locks.add(key);
 try{
  if(request.action==="start"){
   const existing=sessions.get(key);
   if(existing&&existing.revision===p.revision&&Date.now()<existing.expires&&!existing.state.failed)return {session:existing.id,state:publicPuzzle(existing.state)};
   const session={id:foundry.utils.randomID(24),revision:p.revision,expires:Date.now()+3600000,state:createPuzzle(p.type,p.difficulty)};
   sessions.set(key,session);return {session:session.id,state:publicPuzzle(session.state)};
  }
  const session=sessions.get(key);
  if(request.action!=="move"||!session||session.id!==request.session||session.revision!==p.revision||Date.now()>session.expires)throw Error("Puzzle attempt expired. Reopen the puzzle.");
  // A solved attempt can retry a failed reward write without another move.
  if(!session.state.solved)session.state=puzzleMove(session.state,request.move);
  if(!session.state.solved)return {session:session.id,state:publicPuzzle(session.state)};
  const reward={gold:p.gold,item:null};
  let data;
  if(p.item){const doc=await fromUuid(p.item);if(!doc||doc.documentName!=="Item")throw Error("Puzzle reward item unavailable. Ask the GM.");data=doc.toObject();for(const k of ["_id","_stats","ownership","folder","sort"])delete data[k];data.system.quantity=1;if("container" in data.system)data.system.container=null;if("equipped" in data.system)data.system.equipped=false;if("attuned" in data.system)data.system.attuned=false;reward.item={name:doc.name,img:doc.img,quantity:p.quantity};}
  if(!puzzleInRange(a,t,user)||JSON.stringify(cfg(t))!==JSON.stringify(p))throw Error("Puzzle changed. Reopen it.");
  try{await atomic(a,tx=>{if(a.getFlag(ID,"shopReceipts")?.[claim])throw Error("Reward already claimed.");if(p.gold)tx.credit("gp",p.gold);if(data)tx.add(data,p.quantity);tx.shopReceipt(claim);});}
  catch(error){if(!a.getFlag(ID,"shopReceipts")?.[claim])throw error;}
  if(!a.getFlag(ID,"shopReceipts")?.[claim])throw Error("Reward not verified. Ask the GM before retrying.");
  sessions.delete(key);return {state:publicPuzzle(session.state),reward};
 }finally{locks.delete(key);}
}
const open=new Set();
const instructions={signal:"Illuminate every panel. Each click toggles that panel and its orthogonal neighbors.",circuit:"Rotate each segment to restore one continuous circuit. Every segment must connect, with no exposed ends.",cipher:"Discover the hidden sequence. Exact = correct symbol and position; misplaced = correct symbol, wrong position."};
const symbols=["◆","●","▲","■","✦","⬡"];
function circuitGraphic(mask){const dirs=[[1,24,0],[2,48,24],[4,24,48],[8,0,24]];return '<svg viewBox="0 0 48 48" width="48" height="48" aria-hidden="true">'+dirs.filter(([bit])=>mask&bit).map(([,x,y])=>'<path d="M24 24L'+x+' '+y+'" stroke="currentColor" stroke-width="4" fill="none"/>').join("")+'<circle cx="24" cy="24" r="4" fill="currentColor"/></svg>';}
export async function openPuzzle(a,t,request){
 if(!puzzleInRange(a,t))throw Error("Move within two grid squares of the puzzle.");
 const key=a.uuid+":"+t.uuid;if(open.has(key))return;open.add(key);
 try{
  let response=await request(a,t,{action:"start"}),guess=[];
  const root=document.createElement("section");root.className="ts-puzzle-window";document.body.append(root);
  let busy=false,closed=false;
  const close=()=>{closed=true;root.remove();};
  const hook=Hooks.on("canvasTearDown",close);
  try{
   await new Promise(resolve=>{
    const finish=()=>{close();resolve();};
    function render(){
     if(closed){resolve();return;}
     const s=response.state;guess=guess.length===s.n?guess:Array(s.n).fill(0);
     const grid=s.type==="cipher"?'<div class="ts-puzzle-cipher">'+guess.map((v,i)=>'<button data-guess="'+i+'" aria-label="Cycle symbol '+(i+1)+'">'+symbols[v]+'</button>').join("")+'</div><button data-submit>Submit Guess</button><div class="ts-puzzle-history">'+s.history.map(h=>'<div>'+h.guess.map(v=>symbols[v]).join(" ")+' · '+h.exact+' exact · '+h.misplaced+' misplaced</div>').join("")+'</div><small>'+s.history.length+' / '+s.limit+' attempts</small>':'<div class="ts-puzzle-grid" style="--n:'+s.n+'">'+s.board.map((v,i)=>'<button data-move="'+i+'" aria-label="Panel '+(i+1)+'" class="'+(s.type==="signal"&&v?"lit":"")+(s.type==="circuit"&&(i===s.source||i===s.target)?" endpoint":"")+'">'+(s.type==="signal"?(v?"◆":"◇"):circuitGraphic(v))+'</button>').join("")+'</div>';
     root.innerHTML='<header><b>◆ '+esc(cfg(t)?.name??"Puzzle")+'</b><button data-close aria-label="Close">×</button></header><main><small>THE SYSTEM · '+esc(PUZZLE_TYPES[s.type])+'</small><p>'+esc(instructions[s.type])+'</p>'+ (s.failed?'<p>Attempt failed.</p><button data-retry>Try Again</button>':grid)+'</main>';
    }
    root.addEventListener("click",async e=>{
     const b=e.target.closest("button");if(!b)return;if(b.hasAttribute("data-close")){if(!busy)finish();return;}if(busy)return;
     if(b.hasAttribute("data-guess")){const i=Number(b.dataset.guess);guess[i]=(guess[i]+1)%6;render();return;}
     if(!b.hasAttribute("data-move")&&!b.hasAttribute("data-submit")&&!b.hasAttribute("data-retry"))return;
     busy=true;for(const el of root.querySelectorAll("button"))el.disabled=true;
     try{
      if(b.hasAttribute("data-retry")){response=await request(a,t,{action:"start"});guess=[];}else response=await request(a,t,{action:"move",session:response.session,move:b.hasAttribute("data-submit")?guess.slice():Number(b.dataset.move)});
      if(response.reward){const r=response.reward;finish();await foundry.applications.api.DialogV2.wait({classes:["ts-holographic-dialog","ts-puzzle-dialog"],window:{title:"Puzzle Complete"},content:'<div class="ts-puzzle-reward"><h2>◆ CHALLENGE CLEARED</h2><p>Rewards acquired</p>'+(r.gold?'<div>'+r.gold+' GP</div>':"")+(r.item?'<div><img src="'+esc(r.item.img)+'">'+esc(r.item.name)+' × '+r.item.quantity+'</div>':"")+'</div>',buttons:[{action:"ok",label:"Continue"}]});return;}
     }catch(err){ui.notifications.warn(err.message);}
     finally{busy=false;if(!closed)render();}
    });
    // Close the promise when the scene changes as well.
    const observer=new MutationObserver(()=>{if(!root.isConnected){observer.disconnect();resolve();}});observer.observe(document.body,{childList:true});render();
   });
  }finally{Hooks.off("canvasTearDown",hook);close();}
 }finally{open.delete(key);}
}
