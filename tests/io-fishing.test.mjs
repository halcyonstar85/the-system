import test from "node:test";
import assert from "node:assert/strict";
import {parseCatch,lunkerMultiplier,tableResult} from "../scripts/io-fishing.mjs";
test("parses compendium catch record and exact lunker requirements",()=>{const r=parseCatch({description:"@UUID[Compendium.test.Item.fish]{Example Fish} <br> Fishing DC: 21<br>Attempts: 5, Successes: 3"});assert.equal(r.dc,21);assert.equal(r.attempts,5);assert.equal(r.successes,3);assert.equal(r.name,"Example Fish");assert.equal(lunkerMultiplier(5,3),2);});
test("table ranges are inclusive",()=>{const rows=[{range:[1,35]},{range:[36,45]},{range:[46,100]}];assert.equal(tableResult({results:rows},35),rows[0]);assert.equal(tableResult({results:rows},46),rows[2]);});
