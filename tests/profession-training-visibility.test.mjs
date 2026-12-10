import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const source=readFileSync(new URL("../scripts/professions.mjs",import.meta.url),"utf8");
test("profession window does not expose the fishing training catalog",()=>{
 const tabs=source.match(/function professionTabs\(key\)\{[^\n]+/)[0];
 assert.doesNotMatch(tabs,/"Training"/);
 assert.doesNotMatch(source,/fishingTrainingHTML|w\.tab==="Training"/);
 assert.match(source,/if\(!tabs\.includes\(w\.tab\)\)w\.tab=defaultProfessionTab\(w\.selected\)/);
 assert.match(source,/async function trainFishing\(a\)/);
});
