import test from "node:test";
import assert from "node:assert/strict";
import {nodeRankVisible} from "../scripts/resource-markers.mjs";
const plant={profession:"harvesting"},ore={profession:"mining"},empty={learned:{harvesting:{talents:{}},mining:{talents:{}}}};
test("GM controlling an untrained character sees no resource ranks",()=>{for(const node of [plant,ore]){assert.equal(nodeRankVisible(node,empty,true),false);assert.equal(nodeRankVisible(node,empty,false),false);}});
test("GM inspection is only available without a selected token",()=>{for(const node of [plant,ore]){assert.equal(nodeRankVisible(node,null,true,false),true);assert.equal(nodeRankVisible(node,null,true,true),false);assert.equal(nodeRankVisible(node,null,false,false),false);}});
test("rank visibility requires the corresponding talent for any controlled actor",()=>{for(const gm of [true,false]){const botany={learned:{harvesting:{talents:{"2-0":1}}}};const mining={learned:{mining:{talents:{"0-0":1}}}};assert.equal(nodeRankVisible(plant,botany,gm),true);assert.equal(nodeRankVisible(ore,botany,gm),false);assert.equal(nodeRankVisible(ore,mining,gm),true);assert.equal(nodeRankVisible(plant,mining,gm),false);}});
