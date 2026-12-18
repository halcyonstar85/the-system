// Authored challenge progress is shared by the physical console and the GM tracker.
export function challengeProgress(challenge,raw={}){
 const total=challenge.order.length,solved=raw?.solved===true;
 const n=Number.isSafeInteger(raw?.progress)?raw.progress:0;
 return {progress:solved?total:Math.max(0,Math.min(total-1,n)),attempts:Math.max(0,Number.isSafeInteger(raw?.attempts)?raw.attempts:0),solved};
}
export function challengeView(ch,state){
 const progress=challengeProgress(ch,state);
 return {id:ch.id,name:ch.name,prompt:ch.prompt,controls:[...ch.controls],total:ch.order.length,...progress,...(progress.solved?{message:ch.success}:{})};
}
export function challengeInput(ch,raw,move,expected){
 const state=challengeProgress(ch,raw);
 if(state.solved)return {state,kind:"solved",message:ch.success};
 if(expected&&(expected.progress!==state.progress||expected.attempts!==state.attempts))return {state,kind:"stale",message:"The console changed. Review its progress and try again."};
 if(!Number.isInteger(move)||move<0||move>=ch.controls.length)throw Error("Choose a valid puzzle control.");
 if(move!==ch.order[state.progress])return {state:{progress:0,attempts:state.attempts+1,solved:false},kind:"failure",message:ch.failure,loud:/clang|noise|loud/i.test(ch.failure)};
 const progress=state.progress+1,solved=progress===ch.order.length;
 return {state:{...state,progress,solved},kind:solved?"success":"step",message:solved?ch.success:"The mechanism accepts the action."};
}
export function authoredPuzzleStats(challenges,states,tiles,expeditionId){
 const placed=new Set((tiles??[]).filter(t=>t?.expeditionId===expeditionId).map(t=>t.challengeId));
 const rows=(challenges??[]).map(ch=>({challenge:ch,placed:placed.has(ch.id),state:challengeProgress(ch,states?.[ch.id])}));
 return {rows,total:rows.length,placed:rows.filter(r=>r.placed).length,solved:rows.filter(r=>r.state.solved).length};
}
