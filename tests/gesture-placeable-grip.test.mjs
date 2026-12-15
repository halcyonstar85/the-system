import test from "node:test";
import assert from "node:assert/strict";
globalThis.Hooks??={once(){},on(){}};
const {placeableAtGesturePress,nativePlaceableGestureDrag,gmHandInput,renderedGesturePose}=await import("../scripts/side-gestures.mjs");
test("active layer placeables use the same pinch pose as tokens",()=>{
 for(const type of ["Token","Tile","Drawing","Wall","AmbientLight","AmbientSound","Note","Region","MeasuredTemplate"]){
  const object={document:{documentName:type},bounds:{x:0,y:0,width:100,height:100}};
  assert.equal(placeableAtGesturePress({active:true,hover:object},{x:50,y:50}),object);
  assert.equal(nativePlaceableGestureDrag({preview:{children:[{_original:object}]}},null,null),true);
  assert.equal(renderedGesturePose(true,gmHandInput({leftDown:true,token:object}),0,1000),"pinch");
 }
});
test("creation previews, inactive layers and empty region bounds are not grabs",()=>{
 const region={document:{documentName:"Region"},bounds:{x:0,y:0,width:100,height:100}};
 assert.equal(placeableAtGesturePress({placeables:[region]},{x:50,y:50}),null);
 assert.equal(placeableAtGesturePress({active:false,hover:region},{x:50,y:50}),null);
 assert.equal(nativePlaceableGestureDrag({preview:{children:[{document:{documentName:"Tile"}}]}},null,null),false);
 assert.equal(gmHandInput({leftDown:true,elapsed:600}),1);
 assert.equal(gmHandInput({leftDown:false}),0);
});
