import test from "node:test";
import assert from "node:assert/strict";
import {creatorArtwork,initializeCreatorToken} from "../scripts/creator-art.mjs";
test("new characters get close-up portrait and token without changing full-body equipment artwork",()=>{
 const source="modules/the-system/assets/race-portraits/drow-half-elf.webp";
 const art=creatorArtwork(source);
 assert.deepEqual(art,{portrait:"modules/the-system/assets/race-busts/drow-half-elf.svg",token:"modules/the-system/assets/race-busts/drow-half-elf.svg",equipment:source});
});
test("unbundled and missing art retain safe fallbacks",()=>{
 assert.deepEqual(creatorArtwork("world/custom.webp"),{portrait:"world/custom.webp",token:"world/custom.webp",equipment:"world/custom.webp"});
 assert.deepEqual(creatorArtwork("modules/the-system/assets/race-portraits/unknown.webp"),{portrait:"modules/the-system/assets/race-portraits/unknown.webp",token:"modules/the-system/assets/race-portraits/unknown.webp",equipment:"modules/the-system/assets/race-portraits/unknown.webp"});
 assert.deepEqual(creatorArtwork(undefined),{portrait:null,token:null,equipment:null});
});

test("creator artwork module preserves the existing token initialization export",()=>{
 assert.equal(typeof initializeCreatorToken,"function");
});
