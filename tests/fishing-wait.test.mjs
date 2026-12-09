import test from "node:test";
import assert from "node:assert/strict";
import {fishingWaitMs,waitForBite,usesFishingBait,fishingRetrieval,retrieveBeforeResult} from "../scripts/fishing-wait.mjs";
test("bite delay stays between three and twenty seconds",()=>{assert.equal(fishingWaitMs(()=>0),3000);assert.equal(fishingWaitMs(()=>1),20000);});
test("cancellation resolves before requesting any catch",async()=>{const session={};const wait=waitForBite(session,20000);assert.equal(session.phase,"waiting");session.cancel();assert.equal(await wait,false);assert.equal(session.phase,"cancelled");assert.equal(session.cancel,null);});
test("bite timer completes once",async()=>{const session={};assert.equal(await waitForBite(session,1),true);assert.equal(session.phase,"resolving");assert.equal(session.cancel,null);});
test("bait is spent on a hook including escapes, but not empty casts",()=>{for(const kind of ["fish","junk","escaped","manual"])assert.equal(usesFishingBait({kind}),true);for(const kind of ["nothing","cancelled"])assert.equal(usesFishingBait({kind}),false);assert.equal(fishingRetrieval({kind:"escaped"}),"miss");assert.equal(fishingRetrieval({kind:"fish"}),"splash");assert.equal(fishingRetrieval({kind:"nothing"}),"empty");});

test("successful catches reel in before reward summary, failures wait for acknowledgement",()=>{for(const kind of ["fish","junk"])assert.equal(retrieveBeforeResult({kind}),true);assert.equal(retrieveBeforeResult({kind:"manual",caught:true}),true);for(const kind of ["nothing","escaped","manual"])assert.equal(retrieveBeforeResult({kind}),false);});
