import test from "node:test";
import assert from "node:assert/strict";
globalThis.Hooks={on(){}};
const {centerSpawnPosition,isCreatorSpawnRequest,spawnCreatedActor}=await import("../scripts/creator-spawn.mjs");
test("center coordinates use scene bounds, not canvas padding, and account for token size",()=>{
 assert.deepEqual(centerSpawnPosition({x:200,y:100,width:1000,height:800},{width:100,height:100}),{x:650,y:450});
});
test("subsequent tokens spawn nearby without overlap",()=>{
 const bounds={x:0,y:0,width:1000,height:1000},size={width:100,height:100};
 const first=centerSpawnPosition(bounds,size);
 const second=centerSpawnPosition(bounds,size,[{...first,...size}]);
 assert.equal(Math.abs(first.x-second.x)+Math.abs(first.y-second.y),100);
});
test("only finalized, owned characters trigger placement",()=>{
 const flags={creatorSpawn:{status:"pending",userId:"player"},draft:false,nativeAdvancementComplete:true};
 const actor={type:"character",getFlag:(_id,key)=>flags[key],testUserPermission:u=>u.id==="player"};
 const change={flags:{"the-system":{creatorSpawn:flags.creatorSpawn}}};
 assert.equal(isCreatorSpawnRequest(actor,change,"player",{id:"player"}),true);
 assert.equal(isCreatorSpawnRequest(actor,change,"other",{id:"other"}),false);
 flags.draft=true;assert.equal(isCreatorSpawnRequest(actor,change,"player",{id:"player"}),false);
});
test("linked, visible token uses the actor prototype and is not duplicated",async t=>{
 const previous=globalThis.game;
 t.after(()=>{if(previous===undefined)delete globalThis.game;else globalThis.game=previous;});
 const flags={draft:false,nativeAdvancementComplete:true};
 const tokens=[],actor={id:"a",getFlag:(_id,key)=>flags[key],getTokenDocument:async()=>({width:1,height:1,toObject:()=>({_id:"prototype",texture:{src:"portrait.webp"}})})};
 globalThis.game={actors:new Map([[actor.id,actor]])};
 const scene={grid:{size:100},dimensions:{sceneX:200,sceneY:100,sceneWidth:1000,sceneHeight:800},tokens,createEmbeddedDocuments:async(type,docs)=>{assert.equal(type,"Token");const token={...docs[0],id:"spawned"};tokens.push(token);return [token];}};
 const token=await spawnCreatedActor(actor,scene);assert.equal(token.actorId,"a");assert.equal(token.actorLink,true);assert.equal(token.hidden,false);assert.equal(token.texture.src,"portrait.webp");assert.equal(token._id,undefined);
 assert.equal(await spawnCreatedActor(actor,scene),token);assert.equal(tokens.length,1);
});
