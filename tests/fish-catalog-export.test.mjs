import test from "node:test";
import assert from "node:assert/strict";
import {groupFishArtwork,collectFishCatalog} from "../scripts/fish-catalog-export.mjs";
test("generic and shared art marked, unique original art preserved",()=>{
 const rows=groupFishArtwork([{name:"Trout",sourceIcon:"generic",effectiveIcon:"modules/the-system/assets/illustrated/material-fish.svg"},{name:"Eel",sourceIcon:"a",effectiveIcon:"shared.webp"},{name:"Carp",sourceIcon:"b",effectiveIcon:"shared.webp"},{name:"Ray",sourceIcon:"ray.webp",effectiveIcon:"ray.webp"}]);
 assert.deepEqual(rows.map(r=>r.needsUniqueIcon),[true,true,true,false]);
});
test("actual catch rows deduplicated by UUID and unresolved references reported",async()=>{
 const tables=[{name:"River",results:[{uuid:"one",dc:10},{uuid:"junk",dc:null}]},{name:"Lake",results:[{uuid:"one",dc:11},{uuid:"missing",dc:12}]}];
 const report=await collectFishCatalog({tables,resolve:async uuid=>uuid==="one"?{documentName:"Item",id:"one",name:"Carp",img:"carp.webp",type:"loot"}:null,parse:r=>r,artwork:i=>i.img});
 assert.equal(report.summary.totalEntries,1);assert.deepEqual(report.fish[0].tables,["River","Lake"]);assert.equal(report.summary.unresolved,1);
});
