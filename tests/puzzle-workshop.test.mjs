import test from "node:test";
import assert from "node:assert/strict";
import {existsSync} from "node:fs";
import {PUZZLE_TYPES,createPuzzle,publicPuzzle,puzzleMove,assistanceHint} from "../scripts/puzzle-engine.mjs";
import {adjacentMosaic,balanceTotals} from "../scripts/puzzle-mechanics.mjs";
import {puzzleArtwork,usesDefaultPuzzleMarker,puzzleBoard} from "../scripts/puzzle-presentation.mjs";
import {validateAdventure} from "../scripts/expedition-import-format.mjs";

test("every mosaic starts scrambled and supported hints solve it after a detour",()=>{
 for(const difficulty of ["easy","normal","hard"])for(let seed=0;seed<25;seed++){
  let counter=seed+1;
  const rng=()=>((counter=counter*48271%2147483647)/2147483647);
  let state=createPuzzle("mosaic",difficulty,rng);
  assert.equal(publicPuzzle(state).route,undefined);
  assert.equal(state.solved,false);
  assert.throws(()=>puzzleMove(state,state.blank),/next to/);
  const index=state.board.findIndex((_,i)=>adjacentMosaic(i,state.blank,state.n)&&i!==state.route[0]);
  if(index>=0)state=puzzleMove(state,index);
  for(let tries=0;tries<40&&!state.solved;tries++)state=puzzleMove(state,assistanceHint(state).index);
  assert.equal(state.solved,true);
 }
});

test("echo reveals the current sequence only and extends it after a perfect replay",()=>{
 let state=createPuzzle("echo","easy",()=>.6);
 assert.equal(publicPuzzle(state).pattern,undefined);
 assert.deepEqual(publicPuzzle(state).preview,[2,2]);
 assert.throws(()=>puzzleMove(state,4),/four runes/);
 state=puzzleMove(state,2);
 assert.equal(state.step,1);
 state=puzzleMove(state,0);
 assert.equal(state.step,0);
 assert.equal(state.lastMiss,true);
 assert.equal(assistanceHint(state).index,2);
 while(!state.solved)state=puzzleMove(state,publicPuzzle(state).preview[state.step]);
 assert.equal(state.step,5);
});

test("the two counterweight pans must both reach the target",()=>{
 for(const difficulty of ["easy","normal","hard"])for(let attempt=0;attempt<20;attempt++){
  let state=createPuzzle("balance",difficulty);
  assert.equal(publicPuzzle(state).solution,undefined);
  assert.throws(()=>puzzleMove(state,-1),/counterweight/);
  const solution=state.solution;
  for(const [index,pan] of solution.entries()){
   for(let i=0;i<pan&&!state.solved;i++)state=puzzleMove(state,index);
  }
  assert.deepEqual(balanceTotals(state.weights,state.placements),{left:state.target,right:state.target});
  assert.equal(state.solved,true);
 }
 const fresh=createPuzzle("balance","normal",()=>0);
 assert.match(assistanceHint(fresh).text,/left pan|right pan/);
});

test("every puzzle renders with its own bundled artwork, including the broken crate",()=>{
 for(const type of Object.keys(PUZZLE_TYPES)){
  const state=publicPuzzle(createPuzzle(type,"easy",()=>0));
  const path=new URL("../"+puzzleArtwork(type).replace("modules/the-system/",""),import.meta.url);
  assert(existsSync(path),path.pathname);
  const board=puzzleBoard(state,{canMove:true,hints:[],guess:Array(state.n).fill(0),group:null,echoReady:true});
  assert.match(board,/<button/);
  for(const [,asset] of board.matchAll(/src="modules\/the-system\/(assets\/puzzles\/[^"]+)"/g)){
   assert(existsSync(new URL("../"+asset,import.meta.url)),asset);
  }
 }
 assert(existsSync(new URL("../assets/puzzles/crate-broken.webp",import.meta.url)));
 assert.equal(usesDefaultPuzzleMarker("modules/the-system/assets/professions/puzzle-marker.svg"),true);
 assert.equal(usesDefaultPuzzleMarker("worlds/lavstead/secret-rock.webp"),false);
});

test("the adventure importer accepts each workshop puzzle with its original type",()=>{
 for(const type of ["mosaic","echo","balance"]){
  const result=validateAdventure({schema:"tower-saga-expedition-v1",name:"Vault",biome:"Cavern",mission:"Open the vault",
   brief:"Open the vault.",event:"The floor shifts.",omen:"There is a creak.",
   layout:{width:16,height:12,rooms:[{id:1,x:1,y:1,w:6,h:6}],paths:[]},
   rooms:[{id:1,name:"Vault",text:"A stone door.",gm:"Attempt the lock."}],objectives:[{id:"resolve",text:"Open the door."}],
   puzzle:{name:"Vault mechanism",type,room:1,point:[3,3]}});
  assert.equal(result.puzzle.type,type);
 }
});

test("map appearance migrates to one beacon without resetting claims or changing custom artwork",async()=>{
 const {refreshPuzzleMarkers}=await import("../scripts/puzzles.mjs");
 const {PUZZLE_MAP_MARKER}=await import("../scripts/puzzle-presentation.mjs");
 assert(existsSync(new URL("../"+PUZZLE_MAP_MARKER.replace("modules/the-system/",""),import.meta.url)));
 const marker=(id,src,puzzle=true)=>({id,texture:{src},getFlag:(_scope,flag)=>
  flag==="puzzle"&&puzzle?{type:id,revision:"original"}:null});
 const scene={
  id:"ruins",tiles:[
   marker("signal",puzzleArtwork("signal")),
   marker("crate",puzzleArtwork("crate",true)),
   marker("circuit","modules/the-system/assets/professions/puzzle-marker.svg"),
   marker("echo","worlds/test/hidden.webp"),
   marker("balance",PUZZLE_MAP_MARKER),
   marker("mosaic",puzzleArtwork("mosaic"),false)
  ],
  async updateEmbeddedDocuments(type,updates){
   assert.equal(type,"Tile");
   assert.deepEqual(updates,["signal","crate","circuit"].map(_id=>({_id,"texture.src":PUZZLE_MAP_MARKER})));
   await Promise.resolve();
   for(const update of updates)this.tiles.find(tile=>tile.id===update._id).texture.src=update["texture.src"];
  }
 };
 const first=refreshPuzzleMarkers(scene);
 assert.equal(refreshPuzzleMarkers(scene),first);
 assert.equal(await first,3);
 assert.equal(await refreshPuzzleMarkers(scene),0);
});
