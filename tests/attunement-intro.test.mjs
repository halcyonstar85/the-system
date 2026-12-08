import test from "node:test";
import assert from "node:assert/strict";
import {holdProgress,ATTUNEMENT_HOLD_MS} from "../scripts/attunement-intro.mjs";
test("hold requires full duration, clamps progress",()=>{assert.equal(holdProgress(100,50),0);assert.equal(holdProgress(100,100+ATTUNEMENT_HOLD_MS/2),.5);assert.equal(holdProgress(100,100+ATTUNEMENT_HOLD_MS-1)<1,true);assert.equal(holdProgress(100,100+ATTUNEMENT_HOLD_MS),1);assert.equal(holdProgress(100,9000),1);});
