import assert from "node:assert/strict";
import {nodeUseKey,nodePeriod,resourceRecord,resourceUsed,reserveRecord,completeRecord,legacyResourceUsed} from "../scripts/shared-resource-uses.mjs";
const node={id:"node.1",uses:2},records={},scene={id:"s",getFlag:()=>records},actor=used=>({getFlag:()=>({claims:{"node:s:node.1:5":used}})});
assert.equal(legacyResourceUsed(scene,node,5,[actor(1),actor(1)]),2);
assert.equal(legacyResourceUsed(scene,node,6,[actor(1),actor(1)]),0);
assert.equal(nodeUseKey(node).includes("."),false);
const start=resourceRecord(scene,node,5),pending=reserveRecord(start,"r1","Actor.a");
assert.throws(()=>reserveRecord(pending,"r2","Actor.b"));
assert.throws(()=>completeRecord(pending,{id:"r2",spent:true}));
records[nodeUseKey(node)]=completeRecord(pending,{id:"r1",spent:true});
assert.equal(resourceUsed(scene,node,5),1);
records[nodeUseKey(node)]=completeRecord(reserveRecord(resourceRecord(scene,node,5),"r2","Actor.b"),{id:"r2",spent:true});
assert.equal(resourceUsed(scene,node,5),2);assert.equal(resourceUsed(scene,node,6),2);
const preserved=completeRecord(reserveRecord(resourceRecord(scene,node,6),"r3","Actor.a"),{id:"r3",spent:false});assert.equal(preserved.used,2);
assert.equal(nodePeriod({...node,renew:"once"},6),"once");

records[nodeUseKey(node)]={period:"5",used:2,pending:null};assert.equal(resourceRecord(scene,node,99).used,2);assert.equal(nodePeriod(node,99),"once");
