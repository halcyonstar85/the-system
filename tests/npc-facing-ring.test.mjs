import test from "node:test";
import assert from "node:assert/strict";
globalThis.Hooks={on(){},once(){}};
const {npcRingColor,ringEligible,facingQuarters,facingAngle,facingRingDimensions}=await import("../scripts/npc-facing-ring.mjs");
test("disposition and secret handling",()=>{assert.equal(npcRingColor(-1),0xf05252);assert.equal(npcRingColor(0),0xf2d34f);assert.equal(npcRingColor(1),0x52d983);assert.equal(npcRingColor(-2),null);assert.equal(npcRingColor(-2,true),0xf2d34f);});
test("four distinct quadrants and Foundry south-facing default",()=>{const q=facingQuarters();assert.deepEqual(q.map(x=>x.side),["front","left","rear","right"]);assert.equal(q[0].middle,Math.PI/2);assert.equal(facingAngle(90),Math.PI);for(const x of q)assert.ok(x.end-x.start<Math.PI/2);});
test("ring is outside normal token portrait and smaller than turn marker",()=>{const d=facingRingDimensions(100,100);assert.ok(d.radius>50&&d.radius<75);assert.equal(facingRingDimensions(200,200).radius,d.radius*2);});
test("only live NPCs and visible dispositions",()=>{const t={actor:{type:"npc",system:{attributes:{hp:{value:5}}}},document:{disposition:-1}};assert.equal(ringEligible(t),true);assert.equal(ringEligible({...t,actor:{type:"character"}}),false);assert.equal(ringEligible({...t,document:{disposition:-1,hidden:true}}),false);assert.equal(ringEligible({...t,combatant:{defeated:true}}),false);t.actor.system.attributes.hp.value=0;assert.equal(ringEligible(t),false);});
