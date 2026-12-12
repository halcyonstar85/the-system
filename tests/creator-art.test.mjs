import test from "node:test";
import assert from "node:assert/strict";
import {creatorArtwork,creatorPrototypeToken,syncCreatorRingSubject,legacyCreatorRingRepair} from "../scripts/creator-art.mjs";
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

test("new character tokens use native ring and background without uploads",()=>{
 const art=creatorArtwork("modules/the-system/assets/race-portraits/human.webp");
 assert.deepEqual(creatorPrototypeToken(art),{actorLink:true,texture:{src:art.token,fit:"contain"},ring:{enabled:true,colors:{ring:null,background:null},subject:{texture:null,scale:1}}});
 assert.deepEqual(creatorPrototypeToken({token:null}),{actorLink:true});
 const custom=creatorPrototypeToken(creatorArtwork("world/custom.webp"));
 assert.equal(custom.ring.enabled,true);
 assert.equal(custom.ring.subject.texture,null);
});
test("manual token images clear stale bundled subjects and respect explicit overrides",()=>{
 const current=creatorPrototypeToken(creatorArtwork("modules/the-system/assets/race-portraits/human.webp"));
 current.ring.subject={texture:current.texture.src,scale:2/3};
 const flat={"prototypeToken.texture.src":"world/custom.webp"};
 syncCreatorRingSubject(current,flat,"prototypeToken.");
 assert.equal(flat["prototypeToken.ring.subject.texture"],null);
 assert.equal(flat["prototypeToken.ring.subject.scale"],1);
 const nested={texture:{src:"world/other.webp"}};
 syncCreatorRingSubject(current,nested);
 assert.deepEqual(nested.ring.subject,{texture:null,scale:1});
 const explicit={texture:{src:"world/other.webp"},ring:{subject:{texture:"world/chosen.webp"}}};
 syncCreatorRingSubject(current,explicit);
 assert.equal(explicit.ring.subject.texture,"world/chosen.webp");
 const unrelated={name:"New Name"};
 syncCreatorRingSubject(current,unrelated);
 assert.deepEqual(unrelated,{name:"New Name"});
});

test("legacy creator ring repair targets only the old clipped configuration",()=>{
 const current=creatorPrototypeToken(creatorArtwork("modules/the-system/assets/race-portraits/rock-gnome.webp"));
 assert.equal(legacyCreatorRingRepair(current),null);
 current.ring.subject={texture:current.texture.src,scale:2/3};
 assert.deepEqual(legacyCreatorRingRepair(current),{"texture.fit":"contain","ring.subject.texture":null,"ring.subject.scale":1});
 assert.deepEqual(legacyCreatorRingRepair(current,"prototypeToken."),{"prototypeToken.texture.fit":"contain","prototypeToken.ring.subject.texture":null,"prototypeToken.ring.subject.scale":1});
 current.ring.subject.scale=1;
 assert.equal(legacyCreatorRingRepair(current),null);
 current.ring.subject.scale=2/3;
 current.ring.subject.texture="world/custom.webp";
 assert.equal(legacyCreatorRingRepair(current),null);
 current.ring.subject.texture=current.texture.src;
 current.ring.enabled=false;
 assert.equal(legacyCreatorRingRepair(current),null);
});
