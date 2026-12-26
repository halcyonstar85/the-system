import test from "node:test";
import assert from "node:assert/strict";
import {dropSource,validDropTarget,canDropItem,droppedItemData,settleLootClaim,nearbyGroundChest,createGroundDropQueue} from "../scripts/ground-loot.mjs";
test("drop preserves crafted metadata and charges while clearing ownership state",()=>{const src={_id:"x",type:"weapon",name:"Emberfang",system:{quantity:2,equipped:true,attuned:true,container:"bag",uses:{spent:1},rarities:["rare"]},flags:{"the-system":{craftedBy:{name:"Maker"},appliedRunes:["fire"]}}};assert.ok(canDropItem(src));const data=droppedItemData(src,1);assert.equal(data.system.quantity,1);assert.equal(data.system.equipped,false);assert.equal(data.system.attuned,false);assert.equal(data.system.container,null);assert.equal(data.system.uses.spent,1);assert.deepEqual(data.flags,src.flags);assert.equal(src.system.quantity,2);});
test("class features and filled containers cannot be moved",()=>{assert.equal(canDropItem({type:"feat",system:{quantity:1}}),false);const bag={_id:"bag",type:"container",system:{quantity:1}};assert.equal(canDropItem(bag,[bag,{system:{container:"bag"}}]),false);});
test("deposit receipt can be settled without duplicating rows; final withdrawal empties chest",()=>{const entry={id:"r",quantity:2},claim={direction:"deposit",entry},data={ground:true,rows:[],pending:claim};const next=settleLootClaim(data,claim);assert.equal(next.pending,null);assert.deepEqual(settleLootClaim(next,claim).rows,[entry]);assert.deepEqual(settleLootClaim(next,{row:"r",quantity:2}).rows,[]);});

const token={x:0,y:0,width:1,height:1,level:"one"};
const chest=(id,x,y,extra={})=>({id,x,y,width:72,height:72,flags:{"the-system":{lootChest:{ground:true,rows:[{quantity:1}]}}},...extra});
const scene=tiles=>({grid:{size:100,distance:5},tiles});
test("nearest ground chest within ten feet is reused; corpse and other level excluded",()=>{
 const near=chest("near",100,14),far=chest("far",180,14),other=chest("other",50,14,{levels:["two"]}),corpse=chest("corpse",50,14,{flags:{"the-system":{lootChest:{ground:false,rows:[{quantity:1}]}}}});
 assert.equal(nearbyGroundChest(token,scene([far,other,corpse,near])),near);
 assert.equal(nearbyGroundChest(token,scene([chest("outside",215,14),other,corpse])),null);
 assert.equal(nearbyGroundChest(token,scene([near]),{fading:()=>true}),null);
});
test("simultaneous ground drops serialize before chest creation",async()=>{
 const queue=createGroundDropQueue(),tiles=[];let count=0;
 await Promise.all([1,2,3].map(()=>queue("scene",async()=>{if(!nearbyGroundChest(token,scene(tiles))){await Promise.resolve();tiles.push(chest("new",100,14));count++;}})));
 assert.equal(count,1);
});
test("selected neutral unlinked character drops from its own bag",()=>{
 const item={id:"i",type:"loot",name:"Chalk",isOwner:true,actor:{id:"a",uuid:"Actor.a"}};
 const copy={...item,system:{quantity:2}};
 const actor={type:"character",uuid:"Scene.s.Token.t.Actor.a",isOwner:true,items:new Map([["i",copy]]),testUserPermission:u=>u.owner};
 const scene={id:"s"},token={actorId:"a",id:"t",actor,parent:scene,disposition:0};
 const other={...token,id:"b",actor:{...actor,uuid:"other"}};
 scene.tokens=[other,token];
 const user={active:true,owner:true};
 assert.throws(()=>dropSource(item,scene,[]),/just one/);
 assert.deepEqual(dropSource(item,scene,[{document:token}]),{selected:token,actor,source:copy});
 assert.ok(validDropTarget(actor,scene,token,user));
 assert.ok(!validDropTarget(actor,scene,other,user));
 assert.ok(!validDropTarget(actor,scene,token,{active:true}));
 assert.ok(!validDropTarget(actor,scene,{...token,hidden:true},user));
 actor.items.clear();
 assert.throws(()=>dropSource(item,scene,[token]),/separate inventory/);
});
test("linked token fallback and synthetic sheet isolation",()=>{
 const actor={type:"character",uuid:"Actor.a",id:"a",isOwner:true,items:new Map()};
 const item={actor,id:"i",type:"loot",name:"Chalk",isOwner:true};
 actor.items.set("i",item);
 const token={actor,actorId:"a",id:"t",disposition:1},scene={id:"s",tokens:[token]};
 assert.equal(dropSource(item,scene,[]).source,item);
 actor.isToken=true;actor.token={parent:scene,id:"other"};
 assert.throws(()=>dropSource(item,scene,[token]),/No visible/);
});
