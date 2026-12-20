import {createMosaic,slideMosaic,createEcho,echoMove,createBalance,moveCounterweight} from "./puzzle-mechanics.mjs";

// Deterministic, solvable puzzles; the GM validates moves against the same rules.
export const PUZZLE_TYPES={signal:"Signal Synchronization",circuit:"Circuit Restoration",cipher:"Cipher Lock",whack:"Whack-a-Mole",crate:"Smashable Crate",mosaic:"Runic Mosaic",echo:"Echo Sequence",balance:"Counterweight Lock"};
export const DIFFICULTIES={easy:3,normal:4,hard:5};
const rand=(rng,n)=>Math.floor(rng()*n);
export const WHACK_RULES={easy:{goal:8,interval:3000},normal:{goal:12,interval:2300},hard:{goal:16,interval:1600}};
export const CRATE_DC={easy:10,normal:13,hard:16};
export function whackRound(s,m,{now=Date.now(),rng=Math.random,credits=0}={}){
 if(s.type!=="whack"||s.solved||s.failed)throw Error("Challenge is not active.");
 if(!m||!["advance","hit"].includes(m.kind))throw Error("Invalid target action.");
 if(m.round!==s.round)return s;
 if(m.kind==="advance"&&now-s.shownAt<s.interval)return s;
 if(m.kind==="hit"&&(!Number.isInteger(m.index)||m.index!==s.target))return s;
 const hits=Math.min(s.goal,s.hits+(m.kind==="hit"?1+Math.max(0,Math.floor(credits)):0));
 return {...s,hits,solved:hits>=s.goal,round:s.round+1,target:hits>=s.goal?-1:(s.target+1+rand(rng,8))%9,shownAt:now};
}
export function crateCheck(s,total,credits=0){
 if(s.type!=="crate"||s.solved||s.failed||!Number.isFinite(total))throw Error("Invalid Strength check.");
 const bonus=Math.min(6,Math.max(0,Math.floor(Number(credits)||0))*2),solved=total+bonus>=s.dc;
 return {...s,solved,failed:!solved,total,bonus};
}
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
export function createPuzzle(type,difficulty,rng=Math.random,settings={}){
 const n=DIFFICULTIES[difficulty];if(!n||!Object.hasOwn(PUZZLE_TYPES,type))throw Error("Invalid puzzle settings.");
 if(type==="whack"){const rule=WHACK_RULES[difficulty];return {type,n:3,goal:settings.whackHits||rule.goal,interval:rule.interval,hits:0,target:rand(rng,9),round:0,shownAt:Date.now(),solved:false};}
 if(type==="crate")return {type,n:1,dc:settings.crateDC||CRATE_DC[difficulty],solved:false};
 if(type==="mosaic")return createMosaic(difficulty,rng);
 if(type==="echo")return createEcho(n+2,rng);
 if(type==="balance")return createBalance(n-1,rng);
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
  return {type,n,board:scrambled,source,target,solution:board,solved:false};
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
 if(state.type==="whack")return whackRound(state,move);
 if(state.type==="crate")throw Error("A Strength check is required.");
 if(state.type==="mosaic")return slideMosaic(state,move);
 if(state.type==="echo")return echoMove(state,move);
 if(state.type==="balance")return moveCounterweight(state,move);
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
export function publicPuzzle(state){const {secret,solution,shownAt,route,pattern,...publicState}=state;return pattern?{...publicState,preview:pattern.slice(0,state.stage)}:publicState;}

// Solve the remaining Lights Out difference over GF(2), without exposing a full solution.
export function signalHint(board,n){
 const count=n*n,rows=Array.from({length:count},(_,i)=>Array.from({length:count+1},(_,j)=>j===count?1-board[i]:Number(i===j||Math.abs(i%n-j%n)+Math.abs(Math.floor(i/n)-Math.floor(j/n))===1)));
 const pivots=[];let r=0;
 for(let c=0;c<count;c++){const k=rows.findIndex((row,i)=>i>=r&&row[c]);if(k<0)continue;[rows[r],rows[k]]=[rows[k],rows[r]];for(let i=0;i<count;i++)if(i!==r&&rows[i][c])for(let j=c;j<=count;j++)rows[i][j]^=rows[r][j];pivots.push(c);r++;}
 for(let i=0;i<r;i++)if(rows[i][count])return pivots[i];
 return null;
}
export function assistanceHint(state,previous=[]){
 if(state.type==="whack"||state.type==="crate")return null;
 if(state.type==="signal"){const index=signalHint(state.board,state.n);return index===null?null:{index,text:"Toggle panel "+(index+1)+"."};}
 if(state.type==="circuit"){const index=state.board.findIndex((m,i)=>m!==state.solution[i]);if(index<0)return null;let turns=1;while(turns<4&&rotateMask(state.board[index],turns)!==state.solution[index])turns++;return {index,text:"Rotate segment "+(index+1)+" clockwise "+turns+" time"+(turns===1?"":"s")+"."};}
 if(state.type==="mosaic"){
  const index=state.route[0];
  return index==null?null:{index,text:"Slide the marked tile into the opening."};
 }
 if(state.type==="echo"){
  return {index:state.pattern[state.step],text:"The next rune is marked."};
 }
 if(state.type==="balance"){
  const index=state.placements.findIndex((pan,i)=>pan!==state.solution[i]);
  return index<0?null:{index,text:"Put the marked weight "+["back in the rack","on the left pan","on the right pan"][state.solution[index]]+"."};
 }
 const index=state.secret.findIndex((_,i)=>!previous.some(h=>h.index===i));return index<0?null:{index,value:state.secret[index],text:"Symbol "+(index+1)+" has been identified."};
}
export function puzzleRewardConfig(p){
 const mode=p.rewardMode??(p.item?(p.gold?"both":"item"):p.gold?"gold":"none");
 return {mode,gold:["gold","both"].includes(mode)?Number(p.gold)||0:0,item:["item","both"].includes(mode)?String(p.item??""):"",quantity:Number(p.quantity)||1};
}
