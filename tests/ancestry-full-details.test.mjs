import test from "node:test";
import assert from "node:assert/strict";
import {fullAncestryDetails,ancestryBenefits} from "../scripts/ancestry-tooltip.mjs";
test("full race records preserve complete descriptions and linked abilities",async()=>{
 const long="A complete racial feature. ".repeat(45)+"FINAL RULE";
 const system={movement:{walk:30},advancement:[{type:"ItemGrant",configuration:{items:[{uuid:"Feature.1"},{uuid:"Missing"}]}}]};
 const docs={"Race.1":{toObject:()=>({system}),description:long},"Feature.1":{name:"Secondary Arms",description:long}};
 const record=await fullAncestryDetails({uuid:"Race.1",name:"Thri-kreen"},{fetch:async id=>docs[id],describe:doc=>doc.description});
 assert.equal(record.description,long);assert.equal(record.features[0].description,long);assert.equal(record.features[1].missing,true);assert.equal(record.stats[0].value,"Walk 30 ft");
});
test("full advancement hints are not truncated like tooltip previews",()=>{
 const long="Choose an option. ".repeat(40)+"END";
 const system={advancement:[{type:"Trait",name:"Languages",hint:long,configuration:{}}]};
 assert.equal(ancestryBenefits(system,{full:true}).features[0].description,long);
 assert.ok(ancestryBenefits(system).features[0].description.length<long.length);
});
