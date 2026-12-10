import test from "node:test";
import assert from "node:assert/strict";
import {explorerContents,EXPLORER_CONTENTS,positiveXPChanges} from "../scripts/playtest-rewards.mjs";
test("Explorer pack uses legacy components, ten torches and rations, and one rope",()=>{const docs=EXPLORER_CONTENTS.map(r=>({name:r.names[0],type:"equipment",system:{source:{rules:"2014"}}}));const list=explorerContents([{...docs[0],system:{source:{rules:"2024"}}},...docs]);assert.equal(list.length,7);assert.equal(list[3].q,10);assert.equal(list[4].q,10);assert.equal(list[6].q,1);assert.equal(list[0].source,docs[0]);assert.throws(()=>explorerContents(docs.slice(1)),/component unavailable/);});
test("XP feedback shows only positive actual gains",()=>{assert.deepEqual(positiveXPChanges({character:100,mining:9,fishing:20},{character:150,mining:11,fishing:10,cooking:0}),[{key:"character",amount:50},{key:"mining",amount:2}]);});
