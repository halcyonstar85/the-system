import test from "node:test";
import assert from "node:assert/strict";
import {readPuzzleFields} from "../scripts/puzzles.mjs";
test("reads item controls using namedItem even when collection properties collide",()=>{
 const controls={item:{value:"Compendium.world.rewards.Item.abc",type:"select-one"},rewardUuid:{value:"Item.xyz",type:"select-one"},hidden:{value:"on",type:"checkbox",checked:false},gold:{value:"25",type:"number"}};
 const form={elements:{item:()=>null,length:4,namedItem:k=>controls[k]??null}};
 assert.deepEqual(readPuzzleFields(form,["item","rewardUuid","hidden","gold"]),{item:"Compendium.world.rewards.Item.abc",rewardUuid:"Item.xyz",hidden:false,gold:"25"});
 assert.throws(()=>readPuzzleFields(form,["missing"]),/Puzzle form field missing/);
});
