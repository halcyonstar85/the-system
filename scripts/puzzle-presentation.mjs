import {PUZZLE_TYPES} from "./puzzle-engine.mjs";
import {adjacentMosaic,balanceTotals} from "./puzzle-mechanics.mjs";

const ART = "modules/the-system/assets/puzzles/";
const LEGACY = "modules/the-system/assets/professions/";
const BROKEN_CRATE_ART = ART+"crate-broken.webp";
export const PUZZLE_MAP_MARKER = ART+"puzzle-beacon.webp";
export const puzzleArtwork = (type, broken=false) => broken&&type==="crate"?BROKEN_CRATE_ART:
 ART+(Object.hasOwn(PUZZLE_TYPES,type)?type:"signal")+".webp";

export function usesDefaultPuzzleMarker(src) {
 if(!src||[LEGACY+"puzzle-marker.svg",LEGACY+"crate-marker.svg",LEGACY+"crate-broken-marker.svg",LEGACY+"whack-marker.svg"].includes(src))return true;
 return src===PUZZLE_MAP_MARKER||src===BROKEN_CRATE_ART||Object.keys(PUZZLE_TYPES).some(type=>puzzleArtwork(type)===src);
}

export const instructions={
 signal:"Light every crystal. Touching one also toggles the crystals directly beside it.",
 circuit:"Rotate the pieces until every channel is connected and no ends are exposed.",
 cipher:"Set each tumbler, then test the combination. Exact symbols are in the right slots. Misplaced symbols belong elsewhere.",
 whack:"Catch the spark before it jumps. Misses leave your score intact.",
 crate:"Use a Strength check to break the crate.",
 mosaic:"Slide a tile into the opening to restore the pattern.",
 echo:"Watch the runes, then repeat their order. Each round adds one rune.",
 balance:"Bring both pans to the target. Each click moves a weight from the rack to the left pan, then right, then back to the rack."
};

const runes=[
 {glyph:"◆",name:"Amber diamond"},{glyph:"✦",name:"Blue star"},{glyph:"●",name:"Violet circle"},
 {glyph:"▲",name:"Green triangle"},{glyph:"■",name:"Red square"},{glyph:"⬡",name:"Silver hexagon"}
];
export const puzzleRune = index => {
 const rune=runes[index];
 return rune?'<span class="ts-puzzle-gem gem-'+index+'" aria-label="'+rune.name+'">'+rune.glyph+'</span>':"";
};
const labelled = (label) => ' aria-label="'+label+'"';
const disabled = state => state?" disabled":"";
const hinted = (hints,index) => hints.some(h=>h.index===index)?" hint":"";
const plate = (size,tiles,cls="") => '<div class="ts-puzzle-grid '+cls+'" style="--n:'+size+'">'+tiles.join("")+'</div>';
const dirs = [[1,24,0,"north"],[2,48,24,"east"],[4,24,48,"south"],[8,0,24,"west"]];

function circuitGraphic(mask){
 const paths=dirs.filter(([bit])=>mask&bit).map(([,x,y])=>"M24 24L"+x+" "+y).join("");
 return '<svg viewBox="0 0 48 48" aria-hidden="true"><path class="ts-channel-bed" d="'+paths+'"/><path class="ts-channel-fill" d="'+paths+'"/><circle cx="24" cy="24" r="5"/></svg>';
}

const renderers={
 signal(state,{canMove,hints}){
  const tiles=state.board.map((lit,index)=>'<button data-move="'+index+'" class="ts-signal-panel'+(lit?" lit":"")+hinted(hints,index)+'"'+
   labelled("Crystal "+(index+1)+", "+(lit?"lit":"dark"))+' aria-pressed="'+!!lit+'"'+disabled(!canMove)+
   '><img src="'+ART+'signal-gem.webp" alt=""></button>');
  const lit=state.board.filter(Boolean).length,total=state.board.length;
  return '<div class="ts-signal-instrument"><div class="ts-signal-console">'+plate(state.n,tiles,"ts-signal-matrix")+
   '</div><div class="ts-signal-monitor"><progress aria-label="Crystals lit" max="'+total+'" value="'+lit+'"></progress>'+
   '<span aria-live="polite">'+lit+' / '+total+' lit</span></div></div>';
 },
 circuit(state,{canMove,hints}){
  const tiles=state.board.map((mask,index)=>{
   const endpoint=index===state.source?"Source":index===state.target?"Terminal":"";
   const direction=dirs.filter(([bit])=>mask&bit).map(dir=>dir[3]).join(", ");
   return '<button data-move="'+index+'" class="ts-circuit-panel'+(endpoint?" endpoint":"")+hinted(hints,index)+'"'+
    labelled((endpoint||"Segment "+(index+1))+", connects "+direction)+disabled(!canMove)+'>'+circuitGraphic(mask)+'</button>';
  });
  return plate(state.n,tiles);
 },
 cipher(state,{canMove,guess}){
  const slots=guess.map((value,index)=>'<button data-guess="'+index+'"'+labelled("Tumbler "+(index+1)+", "+runes[value].name+", next symbol")+disabled(!canMove)+'>'+puzzleRune(value)+'</button>');
  const history=state.history.map(row=>'<li><span>'+row.guess.map(puzzleRune).join("")+'</span><span>'+row.exact+' exact · '+row.misplaced+' misplaced</span></li>');
  return '<div class="ts-puzzle-cipher">'+slots.join("")+'</div><button data-submit class="ts-puzzle-primary"'+disabled(!canMove)+'>Test Combination</button>'+
   (history.length?'<ol class="ts-puzzle-history" aria-label="Previous guesses">'+history.join("")+'</ol>':"")+
   '<small>'+state.history.length+' / '+state.limit+' attempts</small>';
 },
 whack(state,{canMove}){
  const tiles=Array.from({length:9},(_,index)=>{
   const target=index===state.target;
   return '<button data-move="'+index+'" class="'+(target?"active-target":"empty-target")+'"'+labelled(target?"Catch spark "+(index+1):"Empty socket "+(index+1))+
    disabled(!canMove||!target)+'>'+(target?'<img src="'+ART+'whack-spark.webp" alt="">':"")+'</button>';
  });
  return '<div class="ts-whack-progress"><strong>'+state.hits+' / '+state.goal+'</strong><progress aria-label="Sparks caught" max="'+state.goal+'" value="'+state.hits+'"></progress></div>'+plate(3,tiles,"ts-whack-grid");
 },
 crate(state,{canMove,group}){
  return '<div class="ts-crate-challenge"><img src="'+puzzleArtwork("crate")+'" alt=""><strong>Strength DC '+state.dc+'</strong>'+
   (group?.credits?'<small>Assistance +'+Math.min(6,group.credits*2)+'</small>':"")+
   '<button data-smash class="ts-puzzle-primary"'+disabled(!canMove)+'>Smash Crate</button></div>';
 },
 mosaic(state,{canMove,hints}){
  const tiles=state.board.map((value,index)=>{
   if(!value)return '<div class="ts-mosaic-empty" aria-label="Empty space"></div>';
   const x=(value-1)%state.n*100/(state.n-1),y=Math.floor((value-1)/state.n)*100/(state.n-1);
   const movable=adjacentMosaic(index,state.blank,state.n);
   return '<button data-move="'+index+'" class="ts-mosaic-tile'+hinted(hints,index)+'"'+labelled("Tile "+value)+disabled(!canMove||!movable)+
    ' style="--x:'+x+'%;--y:'+y+'%"><span>'+value+'</span></button>';
  });
  return '<div class="ts-mosaic-layout">'+plate(state.n,tiles,"ts-mosaic-grid")+'<figure><img src="'+ART+'mosaic-face.webp" alt="Restored floral pattern"><figcaption>Reference</figcaption></figure></div>';
 },
 echo(state,{canMove,hints,echoCue,echoPlaying,echoReady,echoText}){
  const tiles=Array.from({length:4},(_,index)=>'<button data-move="'+index+'" class="ts-echo-pad'+
   (echoCue===index?" cue":"")+hinted(hints,index)+'"'+labelled(runes[index].name)+
   disabled(!canMove||!echoReady||echoPlaying)+'>'+puzzleRune(index)+'</button>');
  const status=echoPlaying?"Watch the runes":state.lastMiss?"Try that sequence again":state.step+" / "+state.stage+" notes";
  return '<p class="ts-echo-status" aria-live="polite">'+status+'</p>'+plate(2,tiles,"ts-echo-grid")+
   (canMove?'<div class="ts-puzzle-actions"><button data-play'+disabled(echoPlaying)+'>Play Sequence</button>'+
    '<button data-show'+disabled(echoPlaying)+'>'+(echoText?"Hide Sequence":"Show Sequence")+'</button></div>':"")+
   (echoText?'<div class="ts-echo-sequence" aria-label="Sequence">'+state.preview.map(puzzleRune).join("")+'</div>':"");
 },
 balance(state,{canMove,hints}){
  const {left,right}=balanceTotals(state.weights,state.placements),positions=["Rack","Left","Right"];
  const weights=state.weights.map((value,index)=>'<button data-move="'+index+'" class="pan-'+state.placements[index]+hinted(hints,index)+'"'+
   labelled("Weight "+(index+1)+": "+value+", "+positions[state.placements[index]])+disabled(!canMove)+
   '><strong>'+value+'</strong><small>'+positions[state.placements[index]]+'</small></button>');
  const tilt=Math.max(-14,Math.min(14,(right-left)*2));
  return '<img class="ts-balance-art" src="'+puzzleArtwork("balance")+'" alt=""><div class="ts-balance-reading" style="--tilt:'+tilt+'deg"><div><small>Left Pan</small><strong>'+left+'</strong></div>'+
   '<div><small>Target</small><strong>'+state.target+'</strong></div><div><small>Right Pan</small><strong>'+right+'</strong></div></div>'+
   '<div class="ts-balance-weights">'+weights.join("")+'</div>';
 }
};

export function puzzleBoard(state,options){
 return renderers[state.type]?.(state,options)??"";
}
