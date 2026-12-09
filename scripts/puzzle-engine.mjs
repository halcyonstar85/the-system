// Deterministic, solvable puzzles; the GM validates moves against the same rules.
export const PUZZLE_TYPES={signal:"Signal Synchronization",circuit:"Circuit Restoration",cipher:"Cipher Lock"};
export const DIFFICULTIES={easy:3,normal:4,hard:5};
const rand=(rng,n)=>Math.floor(rng()*n);
export function toggleSignal(board,n,i){
 if(!Number.isInteger(i)||i<0||i>=n*n)throw Error("Invalid panel.");
 const next=board.slice(),x=i%n,y=Math.floor(i/n);
 for(const [dx,dy] of [[0,0],[1,0],[-1,0],[0,1],[0,-1]])if(x+dx>=0&&x+dx<n&&y+dy>=0&&y+dy<n){const j=(y+dy)*n+x+dx;next[j]=1-next[j];}
 return next;
}
export function rotateMask(mask,turns=1){for(let i=0;i<turns;i++)mask=((mask<<1)&15)|(mask>>3);return mask;}
export function circuitSolved(board,n){
 if(board[0]&1||board.at(-1)&4)return false;
 const seen=new Set([0]),queue=[0],dirs=[[0,-1,1,4],[1,0,2,8],[0,1,4,1],[-1,0,8,2]];
 while(queue.length){const i=queue.shift(),x=i%n,y=Math.floor(i/n);for(const [dx,dy,bit,opp] of dirs){if(!(board[i]&bit))continue;const nx=x+dx,ny=y+dy;if(nx<0||nx>=n||ny<0||ny>=n)return false;const j=ny*n+nx;if(!(board[j]&opp))return false;if(!seen.has(j)){seen.add(j);queue.push(j);}}}
 return seen.size===n*n&&seen.has(n*n-1);
}
export function cipherFeedback(secret,guess){
 let exact=0;const a=[],b=[];for(let i=0;i<secret.length;i++){if(secret[i]===guess[i])exact++;else{a.push(secret[i]);b.push(guess[i]);}}
 let misplaced=0;for(const x of b){const i=a.indexOf(x);if(i>=0){misplaced++;a.splice(i,1);}}return {exact,misplaced};
}
export function createPuzzle(type,difficulty,rng=Math.random){
 const n=DIFFICULTIES[difficulty];if(!n||!Object.hasOwn(PUZZLE_TYPES,type))throw Error("Invalid puzzle settings.");
 if(type==="signal"){
  let board=Array(n*n).fill(1);for(let i=0;i<n*n;i++)board=toggleSignal(board,n,rand(rng,n*n));if(board.every(Boolean))board=toggleSignal(board,n,0);
  return {type,n,board,solved:false};
 }
 if(type==="circuit"){
  // Generate a continuous serpentine circuit visiting every cell. Add a
  // randomly chosen reflection for variation, then scramble each rotation.
  const path=[];const flip=rand(rng,2);
  for(let y=0;y<n;y++)for(let j=0;j<n;j++){const x=(y%2===0)!==!!flip?j:n-1-j;path.push(y*n+x);}
  const board=Array(n*n).fill(0);
  for(let j=1;j<path.length;j++){const a=path[j-1],b=path[j],d=b-a;const [one,two]=d===1?[2,8]:d===-1?[8,2]:d===n?[4,1]:[1,4];board[a]|=one;board[b]|=two;}
  // The source is the first cell of the path, not necessarily top-left.
  const source=path[0],target=path.at(-1);
  let scrambled=board.map(m=>rotateMask(m,rand(rng,4)));
  if(circuitNetworkSolved(scrambled,n,source,target))scrambled[source]=rotateMask(scrambled[source]);
  return {type,n,board:scrambled,source,target,solved:false};
 }
 return {type,n,secret:Array.from({length:n},()=>rand(rng,6)),history:[],limit:n+5,solved:false};
}
export function circuitNetworkSolved(board,n,source,target){
 const seen=new Set([source]),queue=[source],dirs=[[0,-1,1,4],[1,0,2,8],[0,1,4,1],[-1,0,8,2]];
 while(queue.length){const i=queue.shift(),x=i%n,y=Math.floor(i/n);for(const [dx,dy,bit,opp] of dirs){if(!(board[i]&bit))continue;const nx=x+dx,ny=y+dy;if(nx<0||nx>=n||ny<0||ny>=n)return false;const j=ny*n+nx;if(!(board[j]&opp))return false;if(!seen.has(j)){seen.add(j);queue.push(j);}}}
 return seen.size===n*n&&seen.has(target);
}
export function puzzleMove(state,move){
 if(state.solved||state.failed)throw Error("This attempt has ended.");
 const next={...state};
 if(state.type==="signal"){next.board=toggleSignal(state.board,state.n,move);next.solved=next.board.every(Boolean);}
 else if(state.type==="circuit"){
  if(!Number.isInteger(move)||move<0||move>=state.n*state.n)throw Error("Invalid circuit segment.");
  next.board=state.board.slice();next.board[move]=rotateMask(next.board[move]);next.solved=circuitNetworkSolved(next.board,state.n,state.source,state.target);
 }else{
  if(!Array.isArray(move)||move.length!==state.n||move.some(v=>!Number.isInteger(v)||v<0||v>5))throw Error("Invalid cipher.");
  const feedback=cipherFeedback(state.secret,move);next.history=[...state.history,{guess:move.slice(),...feedback}];next.solved=feedback.exact===state.n;next.failed=!next.solved&&next.history.length>=state.limit;
 }
 return next;
}
export function publicPuzzle(state){const {secret,...publicState}=state;return publicState;}
