// Mechanics for the mosaic, resonator and scales. Moves are checked on the GM.
const draw = (rng, count) => Math.floor(rng()*count);

export function adjacentMosaic(tile, blank, size) {
 return Math.abs(tile%size-blank%size)+Math.abs(Math.floor(tile/size)-Math.floor(blank/size))===1;
}

export function createMosaic(difficulty, rng) {
 const n = difficulty==="hard"?4:3;
 const board = Array.from({length:n*n},(_,index)=>(index+1)%(n*n));
 let blank = board.length-1;
 const route = [];
 for(let i=0;i<({easy:8,normal:18,hard:32}[difficulty])||board.every((value,index)=>value===(index+1)%board.length);i++){
  const choices = board.map((_,index)=>index).filter(index=>adjacentMosaic(index,blank,n)&&index!==route[0]);
  const next = choices[draw(rng,choices.length)];
  board[blank]=board[next];
  board[next]=0;
  route.unshift(blank);
  blank=next;
 }
 return {type:"mosaic",n,board,blank,route,solved:false};
}

export function slideMosaic(state, index) {
 if(!Number.isInteger(index)||index<0||index>=state.board.length||!adjacentMosaic(index,state.blank,state.n))throw Error("Choose a tile next to the empty space.");
 const board=state.board.slice();
 board[state.blank]=board[index];
 board[index]=0;
 const route=index===state.route[0]?state.route.slice(1):[state.blank,...state.route];
 return {...state,board,blank:index,route,solved:board.every((value,i)=>value===(i+1)%board.length)};
}

export function createEcho(goal, rng) {
 return {type:"echo",n:2,goal,stage:2,step:0,lastMiss:false,pattern:Array.from({length:goal},()=>draw(rng,4)),solved:false};
}

export function echoMove(state, rune) {
 if(!Number.isInteger(rune)||rune<0||rune>3)throw Error("Choose one of the four runes.");
 if(rune!==state.pattern[state.step])return {...state,step:0,lastMiss:true};
 const step=state.step+1;
 if(step<state.stage)return {...state,step,lastMiss:false};
 if(state.stage===state.goal)return {...state,step,lastMiss:false,solved:true};
 return {...state,stage:state.stage+1,step:0,lastMiss:false};
}

export function balanceTotals(weights, placements) {
 const sums=[0,0,0];
 for(const [index,weight] of weights.entries())sums[placements[index]]+=weight;
 return {left:sums[1],right:sums[2]};
}

export function createBalance(count, rng) {
 // Split the same target between two distinct sets, then mix in spare weights.
 const left=Array.from({length:count-1},()=>2+draw(rng,5));
 left.push(2+draw(rng,4));
 const capacity=left.reduce((sum,weight)=>sum+weight,0);
 let remaining=capacity;
 const right=left.map((_,index)=>{
  const slots=count-index-1;
  const low=Math.max(1,remaining-slots*9),high=Math.min(9,remaining-slots);
  const weight=low+draw(rng,high-low+1);
  remaining-=weight;
  return weight;
 });
 const pieces=[...left.map(weight=>({weight,pan:1})),...right.map(weight=>({weight,pan:2})),
  ...Array.from({length:2},()=>({weight:1+draw(rng,9),pan:0}))];
 for(let i=pieces.length-1;i>0;i--){
  const j=draw(rng,i+1);
  [pieces[i],pieces[j]]=[pieces[j],pieces[i]];
 }
 return {type:"balance",n:count,target:capacity,weights:pieces.map(p=>p.weight),solution:pieces.map(p=>p.pan),
  placements:pieces.map(()=>0),solved:false};
}

export function moveCounterweight(state, index) {
 if(!Number.isInteger(index)||index<0||index>=state.weights.length)throw Error("Choose a counterweight.");
 const placements = state.placements.slice();
 placements[index]=(placements[index]+1)%3;
 const {left,right}=balanceTotals(state.weights,placements);
 return {...state,placements,solved:left===state.target&&right===state.target};
}
