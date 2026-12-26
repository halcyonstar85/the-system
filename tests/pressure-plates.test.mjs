import test from "node:test";
import assert from "node:assert/strict";
import {tileData,wireFromTile} from "../scripts/tripwire-rules.mjs";
import {cell,bounds,togglePlate,entries,nearPlate,canReachControl,boxPoint} from "../scripts/pressure-plates.mjs";
import {pitForm,readPit} from "../scripts/pitfalls.mjs";
import {autoRearms,resetAfterTrigger,readSettings,settingsHTML} from "../scripts/trap-effects.mjs";

const point=(x,y=50)=>({x,y});
function trap(payload){
 const w={kind:"plate",name:"Hall",payload,state:"armed",size:100,seen:[],plates:[],
  ...bounds(point(400,100),point(0,0),100),save:"dex",saveDC:14,passiveDC:14,passiveRange:5,condition:"none"};
 for(const x of [100,300])togglePlate(w,point(x,0));
 return w;
}
test("rectangular area, grid offset, multiple toggles and hidden tile round trip",()=>{
 const w=trap("darts");
 assert.deepEqual(cell(point(135,247),100,point(25,40)),point(125,240));
 togglePlate(w,point(500,0));togglePlate(w,point(0,0));togglePlate(w,point(0,0));
 assert.equal(w.plates.length,2);
 const data=tileData(w,{id:"level"});
 assert.equal(data.hidden,true);
 assert.deepEqual(wireFromTile({...data,id:"id"}),{...w,id:"id"});
 assert.ok(nearPlate(w,[point(50)],100));
 assert.ok(!nearPlate(w,[point(50)],99));
 const html=settingsHTML(w,(_,s)=>s,String);
 assert.match(html,/Poison darts/);assert.doesNotMatch(html,/Swinging logs/);
});
test("only entry counts, including crossing on a long path",()=>{
 const w=trap("blades");
 assert.equal(entries(w,[point(150),point(250)]),0);
 assert.equal(entries(w,[point(50),point(150),point(150),point(450)]),2);
 assert.equal(entries(w,[point(50,150),point(450,150)]),0);
 assert.equal(entries(w,[point(50,50),point(150,150)]),0);
 assert.equal(entries(w,[point(50),point(150),point(50),point(150)]),2);
 for(const payload of ["debris","darts"])assert.equal(entries(trap(payload),[point(50),point(450)]),1);
});
test("GM resolves each same-level target once per swing and spends single-use traps",async()=>{
 const hooks={},rolls=[],states=[],gm={id:"gm",isGM:true};
 globalThis.Hooks={once:()=>{},on:(k,f)=>hooks[k]=f};
 globalThis.game={user:gm,users:Object.assign([gm],{activeGM:gm})};
 globalThis.ChatMessage={getWhisperRecipients:()=>[],create:async()=>{},getSpeaker:()=>({})};
 globalThis.ui={notifications:{error:assert.fail}};
 globalThis.foundry={applications:{api:{DialogV2:{wait:async()=>"normal"}}}};
 await import("../scripts/tripwires.mjs?plates");
 const tile={...tileData(trap("blades"),{id:"floor"}),id:"plate"};
 const config=tile.flags["the-system"].tripwire;
 const scene={grid:{size:100,distance:5},tiles:Object.assign([tile],{get:()=>tile}),
  updateEmbeddedDocuments:async(_, [patch])=>{
   const state=patch["flags.the-system.tripwire.state"];
   if(state){states.push(state);config.state=state;}
   Object.assign(config,patch["flags.the-system.tripwire"]);
   return [tile];
  }};
 const token=(id,x,type="npc",level="floor")=>({id,name:id,x,y:0,parent:scene,width:1,height:1,level,
  actor:{type,id,system:{},rollSavingThrow:async()=>{rolls.push(id);return [{total:17}];}}});
 const mover=token("mover",600);
 scene.tokens=[mover,token("pc",200,"character"),token("npc",400),token("outside",500),token("other",200,"npc","above")];
 const cross=()=>hooks.moveToken(mover,{origin:point(0,0),destination:point(600,0)});
 await cross();
 assert.deepEqual(states,["sprung","armed","sprung","armed"]);
 assert.deepEqual(rolls,["mover","pc","npc","mover","pc","npc"]);
 for(const kind of ["debris","darts"]){
  config.state="armed";config.payload=kind;rolls.length=0;
  await cross();await cross();
  assert.equal(config.state,"triggered");
  assert.deepEqual(rolls,["mover","pc","npc"]);
 }
 config.state="armed";config.autoRearm=true;rolls.length=0;
 await cross();
 assert.equal(config.state,"armed");assert.equal(rolls.length,6);
 config.payload="blades";config.autoRearm=false;rolls.length=0;
 await cross();await cross();
 assert.equal(config.state,"triggered");assert.equal(rolls.length,3);
 config.state="disarmed";rolls.length=0;
 await cross();assert.equal(rolls.length,0);
 // Exercise the actual scene write path, including the transient sprung state.
 Object.assign(tile,tileData({a:point(200,0),b:point(200,200),state:"armed",payload:"alert",autoRearm:true,seen:[]}));
 tile.flags["the-system"].tripwire=config;
 Object.assign(config,{kind:"wire",state:"armed",payload:"alert",autoRearm:true});
 const writes=[];
 scene.updateEmbeddedDocuments=async(_, [patch])=>{
  Object.assign(config,patch["flags.the-system.tripwire"]);writes.push(config.state);return [tile];
 };
 ui.notifications.warn=()=>{};
 await cross();
 assert.deepEqual(writes,["sprung","triggered","armed"]);
 assert.equal(config.target,null);
});

test("GM drags area and toggles cells before saving",async()=>{
 const events={},frames=[],elements=[],notices=[];
 globalThis.Hooks={once:()=>{},on:(key,fn)=>events[key]=fn};
 const gm={isGM:true,id:"gm"};
 globalThis.game={user:gm,users:{activeGM:gm}};
 globalThis.ui={notifications:{info:text=>notices.push(text),warn:text=>notices.push(text),error:assert.fail}};
 globalThis.CONFIG={sounds:{}};
 globalThis.requestAnimationFrame=fn=>frames.push(fn);
 const flush=()=>{while(frames.length)frames.shift()();};
 globalThis.window={addEventListener(){}};
 const element=()=>({style:{},setAttribute(){},append(e){this.child=e;},addEventListener(){},remove(){this.removed=true;}});
 globalThis.document={body:{append:e=>elements.push(e)},createElement:element,
  createElementNS:()=>({...element(),lastElementChild:element(),append(e){this.child=e;}})};
 const tiles=Object.assign([],{get:id=>tiles.find(t=>t.id===id)});
 const scene={grid:{type:1,size:100},id:"s",tiles,tokens:[],createEmbeddedDocuments:async(type,[data])=>{
  assert.equal(type,"Tile");tiles.push({...data,id:"tile",parent:scene});return tiles;
 }};
 globalThis.canvas={scene,dimensions:{sceneX:10,sceneY:20},ready:true,level:{id:"L"},app:{canvas:{getBoundingClientRect:()=>({width:0,height:0})}},
  canvasCoordinatesFromClient:p=>p,clientCoordinatesFromCanvas:p=>p};
 globalThis.foundry={utils:{randomID:()=>"new"},applications:{api:{DialogV2:{wait:async opts=>opts.window.title==="Configure Traps"?"plate":{...trap("darts"),plates:[]}}}}};
 const {configureTraps}=await import("../scripts/tripwires.mjs?drawPlates");
 await configureTraps();
 const cover=elements.at(-1);
 const click=(clientX,clientY)=>cover.onpointerdown({button:0,clientX,clientY});
 click(15,25);
 cover.onpointerup({button:0,clientX:510,clientY:220});
 flush();
 assert.ok(cover.child.disabled);
 click(30,60);click(30,60);click(130,60);click(330,60);
 flush();
 assert.equal(tiles.length,0);
 cover.child.onclick();
 assert.equal(tiles.length,0);
 click(710,70);
 await new Promise(resolve=>setImmediate(resolve));
 flush();
 const w=wireFromTile(tiles[0]);
 assert.deepEqual(w.a,point(10,20));assert.deepEqual(w.b,point(510,220));
 assert.deepEqual(w.plates,trap("darts").plates);
 assert.deepEqual(boxPoint(w),point(710,70));
 assert.ok(canReachControl(w,point(610,70),100));
 assert.ok(!canReachControl(w,point(160,70),100));
 assert.ok(nearPlate(w,[point(710,70)],1));
 assert.equal(entries(w,[point(610,70),point(710,70)]),0);
 assert.ok(canReachControl(trap("darts"),point(150),100));
 scene.updateEmbeddedDocuments=async(_, [patch])=>{
  Object.assign(tiles[0].flags["the-system"].tripwire,patch["flags.the-system.tripwire"]);
  return tiles;
 };
 foundry.applications.api.DialogV2.wait=async opts=>opts.window.title==="Configure Traps"?"tile":"box";
 await configureTraps();
 elements.at(-1).onpointerdown({button:0,clientX:250,clientY:110});
 await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(boxPoint(wireFromTile(tiles[0])),point(250,110));
});

test("automatic rearming respects explicit choices, legacy blades and occupied traps",()=>{
 const field=(_,html)=>html;
 assert.match(settingsHTML(trap("blades"),field,String),/name="autoRearm" checked/);
 assert.match(pitForm({autoRearm:true},field,String),/name="autoRearm" checked/);
 for(const read of [readPit,readSettings]){
  assert.equal(read(new Map([["autoRearm","on"]])).autoRearm,true);
  assert.equal(read(new Map()).autoRearm,false);
 }
 assert.equal(autoRearms(trap("darts")),false);
 const armed={state:"armed",autoRearm:true},wire={...armed,state:"triggered",target:"t"};
 assert.ok(resetAfterTrigger(armed,wire));
 assert.equal(wire.target,null);
 assert.equal(resetAfterTrigger(armed,{...armed,state:"disarmed"}),false);
 const hanging={...armed,state:"hanging"};
 assert.equal(resetAfterTrigger(armed,hanging),false);
 assert.ok(resetAfterTrigger(hanging,{...hanging,state:"disarmed"}));
 const pit={...armed,kind:"pit",state:"open",victims:[{id:"t"}]};
 assert.equal(resetAfterTrigger(armed,pit),false);
 assert.ok(resetAfterTrigger(pit,{...pit,victims:[]}));
 assert.ok(resetAfterTrigger(armed,{...pit,victims:[]}));
});
