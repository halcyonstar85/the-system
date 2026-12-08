import test from "node:test";
import assert from "node:assert/strict";
import {stationProfessions,craftingAccess} from "../scripts/crafting-stations.mjs";
import {stationFootprintHit,stationOptions} from "../scripts/station-interaction.mjs";
test("forge supports both blacksmithing and mining; furnace and campfire are specific",()=>{
 assert.deepEqual(stationProfessions("blacksmithing"),["blacksmithing","mining"]);
 assert.deepEqual(stationProfessions("mining"),["mining"]);
 assert.deepEqual(stationProfessions("campfire"),["cooking"]);
 assert.deepEqual(stationProfessions("jewelcrafting"),["enchanting"]);
 assert.deepEqual(stationProfessions("missing"),[]);
});
test("selector options include training status and only real recipe professions",()=>{
 const professions={blacksmithing:{name:"Blacksmithing"},mining:{name:"Mining"}};
 assert.deepEqual(stationOptions("blacksmithing",professions,{mining:{}},()=>true).map(o=>[o.key,o.learned]),[["blacksmithing",false],["mining",true]]);
 assert.deepEqual(stationOptions("blacksmithing",professions,{},k=>k==="mining").map(o=>o.key),["mining"]);
});
test("normal and rotated station footprints",()=>{
 const d={x:100,y:100,width:200,height:80};
 assert.equal(stationFootprintHit({x:290,y:140},d),true);
 assert.equal(stationFootprintHit({x:310,y:140},d),false);
 assert.equal(stationFootprintHit({x:200,y:230},d,{rotation:90}),true);
 assert.equal(stationFootprintHit({x:290,y:140},d,{rotation:90}),false);
});
test("clicking a station does not bypass existing crafting authorization",()=>{
 const ctx={sceneId:"scene",safe:true,combat:false,stations:[{id:"forge",type:"blacksmithing",name:"Forge"}]};
 assert.equal(craftingAccess({profession:"mining"},ctx).allowed,true);
 assert.equal(craftingAccess({profession:"mining"},{...ctx,combat:true}).allowed,false);
 assert.equal(craftingAccess({profession:"mining"},{...ctx,safe:false}).allowed,false);
 assert.equal(craftingAccess({profession:"enchanting"},ctx).allowed,false);
});
