import test from "node:test";
import assert from "node:assert/strict";
globalThis.Hooks={on(){},once(){}};
const {TRAINER_RING_COLOR,isTrainerToken,ringPresentation,npcRingColor,ringEligible,activeRingCombatant,facingQuarters,facingAngle,facingRingDimensions}=await import("../scripts/npc-facing-ring.mjs");
test("disposition and secret handling",()=>{assert.equal(npcRingColor(-1),0xf05252);assert.equal(npcRingColor(0),0xf2d34f);assert.equal(npcRingColor(1),0x52d983);assert.equal(npcRingColor(-2),null);assert.equal(npcRingColor(-2,true),0xf2d34f);});
test("four distinct quadrants and Foundry south-facing default",()=>{const q=facingQuarters();assert.deepEqual(q.map(x=>x.side),["front","left","rear","right"]);assert.equal(q[0].middle,Math.PI/2);assert.equal(facingAngle(90),Math.PI);for(const x of q)assert.ok(x.end-x.start<Math.PI/2);});
test("thicker ring and halo stay within previous outer clearance",()=>{for(const size of [25,100,200,400]){const d=facingRingDimensions(size,size);assert.ok(d.radius>size*.5&&d.radius<size*.75);assert.ok(d.width>size*.025);assert.ok(d.innerRadius-d.innerWidth/2>size*.5);assert.ok(d.radius+d.glow/2<=size*.66);const marker=Math.hypot(d.markerHalfWidth,d.radius-d.width*.18)+d.glow*.58/2;assert.ok(marker<size*.68);assert.ok(d.radius-d.width*.18+d.markerDepth+d.glow*.58/2<size*.68);}assert.equal(facingRingDimensions(200,200).radius,facingRingDimensions(100,100).radius*2);});
const t=()=>({actor:{type:"npc",system:{attributes:{hp:{value:5}}}},document:{id:"token-a",parent:{id:"scene-a"},disposition:-1}});
const combat=(extra={},row={})=>({started:true,active:true,scene:{id:"scene-a"},combatants:new Map([["combatant-a",{tokenId:"token-a",...row}]]),...extra});
test("only started active encounter participants on the matching scene",()=>{const token=t();assert.equal(ringEligible(token,false,null),false);assert.equal(ringEligible(token,false,combat({started:false})),false);assert.equal(ringEligible(token,false,combat({active:false})),false);assert.equal(ringEligible(token,false,combat({scene:{id:"scene-b"}})),false);assert.equal(ringEligible(token,false,combat({}, {tokenId:"token-b"})),false);assert.equal(ringEligible(token,false,combat({scene:null},{sceneId:"scene-b"})),false);assert.ok(activeRingCombatant(token,combat()));assert.equal(ringEligible(token,false,combat()),true);});
test("only live NPCs and visible dispositions during combat",()=>{const token=t();const c=combat();assert.equal(ringEligible({...token,actor:{type:"character"}},false,c),false);assert.equal(ringEligible({...token,document:{...token.document,hidden:true}},false,c),false);assert.equal(ringEligible({...token,document:{...token.document,hidden:true}},true,c),true);assert.equal(ringEligible(token,false,combat({},{defeated:true})),false);assert.equal(ringEligible({...token,isPreview:true},false,c),false);token.actor.system.attributes.hp.value=0;assert.equal(ringEligible(token,false,c),false);});

test("blue trainer rings persist outside combat and override disposition inside combat",()=>{
 const token=t();token.actor.flags={"the-system":{professionTrainer:{enabled:true}}};
 assert.equal(ringPresentation(token,false,null).color,TRAINER_RING_COLOR);
 assert.equal(ringPresentation(token,false,combat()).color,TRAINER_RING_COLOR);
 assert.equal(ringPresentation(token,false,null,false).color,TRAINER_RING_COLOR);
 token.actor.flags["the-system"].professionTrainer.enabled=false;
 assert.equal(ringPresentation(token,false,null),null);
 assert.equal(ringPresentation(token,false,combat()).color,0xf05252);
});
test("trainer designation reads world actor for unlinked tokens",()=>{
 const token=t();token.document.actorId="trainer";
 const actors=new Map([["trainer",{getFlag:()=>({enabled:true})}]]);
 assert.equal(isTrainerToken(token,actors),true);
 assert.equal(isTrainerToken(token,new Map()),false);
});
test("trainer rings do not expose hidden, secret, preview or defeated NPCs",()=>{
 const token=t();token.actor.flags={"the-system":{professionTrainer:{enabled:true}}};
 assert.equal(ringEligible({...token,document:{...token.document,hidden:true}},false,null),false);
 assert.equal(ringEligible({...token,document:{...token.document,disposition:-2}},false,null),false);
 assert.equal(ringEligible({...token,isPreview:true},false,null),false);
 assert.equal(ringEligible(token,false,combat({},{defeated:true})),false);
 token.actor.system.attributes.hp.value=0;assert.equal(ringEligible(token,false,null),false);
});
