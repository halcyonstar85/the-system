import {challengeView,challengeProgress,challengeInput} from "./expedition-challenge-model.mjs";
const ID="the-system",FLAG="expedition",CHALLENGE="expeditionChallenge";
const inFlight=new Set();
const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
export function lockExpedition(journal){if(inFlight.has(journal.id))throw Error("The expedition is processing another action. Try again shortly.");inFlight.add(journal.id);}
export function unlockExpedition(journal){inFlight.delete(journal.id);}
export function authoredPuzzleFlag(tile){return tile?.getFlag?.(ID,CHALLENGE)??null;}
export function authoredPuzzleTile(scene,plan,ch){return [...scene.tiles].find(t=>{const f=authoredPuzzleFlag(t);return f?.expeditionId===plan.id&&f?.challengeId===ch.id;});}
export function authoredPuzzleTileData(plan,ch,grid,elevation,sort){
 const src="modules/the-system/assets/professions/puzzle-marker.svg";
 return {name:ch.name,x:grid.x+ch.point[0]*grid.size,y:grid.y+ch.point[1]*grid.size,width:grid.size,height:grid.size,anchorX:0,anchorY:0,elevation,sort,hidden:false,locked:false,texture:{src},flags:{[ID]:{expeditionEntity:"challenge:"+ch.id,[CHALLENGE]:{expeditionId:plan.id,challengeId:ch.id,name:ch.name}}}};
}
// The journal is authoritative. Tile flags expose a locator, never the solution.
export async function operateAuthoredChallenge(journal,id,request,{lockHeld=false}={}){
 if(!game.user.isGM||game.users.activeGM&&game.users.activeGM.id!==game.user.id)throw Error("An active GM is required.");
 if(request?.action==="start"){
  const p=journal.getFlag(ID,FLAG),ch=p?.challenges?.find(c=>c.id===id);if(!ch)throw Error("Expedition puzzle unavailable.");
  return challengeView(ch,p.challengeState?.[id]);
 }
 if(request?.action!=="move")throw Error("Unknown puzzle action.");
 if(!lockHeld)lockExpedition(journal);
 try{
  const p=journal.getFlag(ID,FLAG),ch=p?.challenges?.find(c=>c.id===id);if(!ch)throw Error("Expedition puzzle unavailable.");
  if(!["active","cleared"].includes(p.status))throw Error("This expedition is no longer accepting actions.");
  const result=challengeInput(ch,p.challengeState?.[id],request.move,request.expected),view={...challengeView(ch,result.state),message:result.message,kind:result.kind,loud:!!result.loud};
  if(["stale","solved"].includes(result.kind))return view;
  const prefix="flags."+ID+"."+FLAG+".",patch={[prefix+"challengeState."+id]:result.state,[prefix+"log"]:[ch.name+": "+result.message,...p.log??[]].slice(0,100)};
  if(result.kind==="success"&&ch.objective){const {updateExpeditionObjective}=await import("./quests.mjs");await updateExpeditionObjective(p.id,ch.objective,true);patch[prefix+"objectiveState."+ch.objective]=true;}
  if(result.loud){patch[prefix+"noise"]="Loud";patch[prefix+"challengeNoiseTurn"]=p.turn;}
  await journal.update(patch);
  return view;
 }finally{if(!lockHeld)unlockExpedition(journal);}
}
export async function resolveAuthoredPuzzle(tile,request){
 const f=authoredPuzzleFlag(tile),scene=tile?.parent,j=game.journal.get(scene?.getFlag(ID,"expeditionJournal")),p=j?.getFlag(ID,FLAG);
 if(!f||!p||p.sceneId!==scene.id||p.id!==f.expeditionId||authoredPuzzleTile(scene,p,{id:f.challengeId})?.id!==tile.id)throw Error("The puzzle is not linked to an active expedition.");
 return operateAuthoredChallenge(j,f.challengeId,request);
}
const open=new Set();
export async function openAuthoredPuzzle(actor,tile,request){
 const key=actor.uuid+":"+tile.uuid;if(open.has(key))return;
 open.add(key);
 try{
  const state=await request(actor,tile,{action:"start"});
  if(state.solved){await foundry.applications.api.DialogV2.wait({classes:["ts-holographic-dialog","ts-puzzle-dialog"],window:{title:state.name},content:"<p>"+esc(state.message)+"</p>",buttons:[{action:"close",label:"Close"}],rejectClose:false});return;}
  const choice=await foundry.applications.api.DialogV2.wait({classes:["ts-holographic-dialog","ts-puzzle-dialog"],window:{title:state.name},position:{width:440},modal:false,rejectClose:false,content:"<p>"+esc(state.prompt)+"</p><p>Accepted actions: "+state.progress+" / "+state.total+"</p><label>Control<select name='control'>"+state.controls.map((x,i)=>"<option value='"+i+"'>"+esc(x)+"</option>").join("")+"</select></label>",buttons:[{action:"perform",label:"Activate Control",callback:(_e,b)=>Number(b.form.elements.namedItem("control").value)},{action:"close",label:"Close",callback:()=>null}],close:()=>null});
  if(!Number.isInteger(choice))return;
  const result=await request(actor,tile,{action:"move",move:choice,expected:{progress:state.progress,attempts:state.attempts}});
  if(result.kind==="failure"||result.kind==="stale")ui.notifications.warn(result.message);else ui.notifications.info(result.message);
  // One click is one interaction, not an automatic dungeon-turn advance.
  if(result.solved)await foundry.applications.api.DialogV2.wait({classes:["ts-holographic-dialog","ts-puzzle-dialog"],window:{title:state.name},content:"<h3>Puzzle complete</h3><p>"+esc(result.message)+"</p>",buttons:[{action:"close",label:"Close"}],rejectClose:false});
 }finally{open.delete(key);}
}

