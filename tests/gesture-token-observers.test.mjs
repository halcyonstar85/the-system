import test from "node:test";
import assert from "node:assert/strict";
globalThis.Hooks??={once(){},on(){}};
const {installTokenGestureObservers}=await import("../scripts/side-gestures.mjs");
test("token observers preserve native return values, receiver, arguments and do not wrap twice",()=>{
 class Token{_onDragLeftStart(value){this.value=value;return false;}_onDragLeftMove(value){return value;}_onClickLeft2(){return "native-sheet";}}
 const token=new Token();
 assert.equal(installTokenGestureObservers(Token.prototype),true);
 assert.equal(installTokenGestureObservers(Token.prototype),false);
 assert.equal(token._onDragLeftStart("original"),false);
 assert.equal(token.value,"original");
 assert.equal(token._onDragLeftMove(42),42);
 assert.equal(token._onClickLeft2(),"native-sheet");
});
