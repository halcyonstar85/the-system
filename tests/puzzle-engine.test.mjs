import test from "node:test";
import assert from "node:assert/strict";
import {createPuzzle,puzzleMove,toggleSignal,cipherFeedback,circuitNetworkSolved,rotateMask,publicPuzzle} from "../scripts/puzzle-engine.mjs";
test("signal puzzles are solvable by reversing generated moves",()=>{const p=createPuzzle("signal","easy",()=>0);assert.equal(p.solved,false);assert.equal(puzzleMove(p,0).solved,true);});
test("cipher feedback counts duplicates once and omits the secret from player data",()=>{assert.deepEqual(cipherFeedback([1,1,2],[1,2,2]),{exact:2,misplaced:0});const p=createPuzzle("cipher","easy",()=>0);assert.equal(publicPuzzle(p).secret,undefined);assert.equal(puzzleMove(p,[0,0,0]).solved,true);});
test("circuit accepts only a connected network with no exposed ends",()=>{assert.equal(circuitNetworkSolved([2,12,2,9],2,0,2),true);assert.equal(circuitNetworkSolved([2,12,2,rotateMask(9)],2,0,2),false);});
