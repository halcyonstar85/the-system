import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {evaluateFishingRoll,postFishingRoll} from "../scripts/fishing-roll-chat.mjs";
test("fishing forces noninteractive evaluation without changing the formula or data",async()=>{
 class FakeRoll{constructor(formula,data){this.formula=formula;this.data=data;}async evaluate(options){this.options=options;this.total=17;return this;}}
 const roll=await evaluateFishingRoll("1d20 + @mod",{mod:3},FakeRoll);
 assert.equal(roll.total,17);assert.deepEqual(roll.data,{mod:3});assert.deepEqual(roll.options,{allowInteractive:false});
});
test("fishing posts rendered results, never structured roll data, and preserves GM whispers",async()=>{
 const actor={id:"actor"},roll={total:17,render:async()=>"<div>17</div>",toMessage(){throw Error("Animation path must never be used");}};
 const chat={getSpeaker:({actor})=>({actor:actor.id}),create:async data=>data};
 const publicMessage=await postFishingRoll(actor,roll,"Fishing Check",{chat});
 const hiddenMessage=await postFishingRoll(actor,roll,"Fishing Table",{chat,whisper:["gm"]});
 for(const message of [publicMessage,hiddenMessage]){assert.equal(message.content,"<div>17</div>");assert.equal(message.flags["dice-so-nice"].skip,true);assert.equal("rolls" in message,false);assert.equal("roll" in message,false);}
 assert.equal("whisper" in publicMessage,false);assert.deepEqual(hiddenMessage.whisper,["gm"]);
});
test("all fishing check paths use the nonanimated helper",()=>{
 const professions=readFileSync(new URL("../scripts/professions.mjs",import.meta.url),"utf8"),io=readFileSync(new URL("../scripts/io-fishing.mjs",import.meta.url),"utf8");
 assert.equal((professions.match(/await postFishingRoll\(/g)??[]).length,4);
 assert.equal((professions.match(/await evaluateFishingRoll\(/g)??[]).length,4);
 assert.match(professions,/await postFishingRoll\(a,r\.roll,r\.label\)/);
 assert.match(io,/await evaluateFishingRoll\(formula,\{mod\}\)/);
});
