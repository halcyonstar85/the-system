import test from "node:test";
import assert from "node:assert/strict";
globalThis.Hooks??={once(){},on(){}};
const {registerGestureObserver,isGestureLayer,placeableAtGesturePress,nativePlaceableGestureDrag}=await import("../scripts/side-gestures.mjs");
test("one libWrapper registration preserves native interaction results and arguments",()=>{
 let registration,registrations=0,seen=[];
 const library={register(id,path,callback,type){
  registrations++;registration=callback;
  assert.equal(id,"the-system");
  assert.equal(path,"foundry.canvas.interaction.MouseInteractionManager.prototype.callback");
  assert.equal(type,"WRAPPER");
 }};
 assert.equal(registerGestureObserver(null),false);
 assert.equal(registerGestureObserver(library,(...args)=>seen.push(args)),true);
 assert.equal(registerGestureObserver(library),false);
 assert.equal(registrations,1);
 const manager={},event={},extra={};
 assert.equal(registration.call(manager,(...args)=>{assert.deepEqual(args,["dragLeftMove",event,extra]);return 42;},"dragLeftMove",event,extra),42);
 assert.deepEqual(seen,[[manager,"dragLeftMove",event]]);
 assert.equal(registration.call(manager,()=>false,"dragLeftMove",event),false);
 assert.equal(seen.length,1);
});
test("legacy template layers never access deprecated collections",()=>{
 class TemplateLayer{
  get placeables(){throw Error("Deprecated collection accessed");}
  get hover(){throw Error("Deprecated hover accessed");}
  get controlled(){throw Error("Deprecated controlled collection accessed");}
 }
 const layer=new TemplateLayer();
 assert.equal(isGestureLayer(layer),false);
 assert.equal(placeableAtGesturePress(layer,{x:0,y:0}),null);
 assert.equal(nativePlaceableGestureDrag(layer,null,null),false);
});
