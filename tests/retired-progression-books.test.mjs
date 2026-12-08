import assert from "node:assert/strict";
import {BOOKS} from "../scripts/skill-catalogue.mjs";
import {bundledCandidates} from "../scripts/bundled-progression-features.mjs";
const names=new Set(BOOKS.map(b=>b.name));
for(const name of ["Bardic Versatility","Martial Versatility","Sorcerous Versatility","Primal Companion"])assert.equal(names.has(name),false);
for(const name of ["Shadow Martyr","Chronal Shift","Adjust Density","Primal Awareness","Deft Explorer"])assert.equal(names.has(name),true);
assert.deepEqual(bundledCandidates("Ranger's Companion"),[]);
assert.ok(bundledCandidates("Channel Divinity").some(b=>b.name==="Inspiring Smite"));
