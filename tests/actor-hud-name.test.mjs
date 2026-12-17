import test from "node:test";
import assert from "node:assert/strict";
globalThis.Hooks??={once(){},on(){}};
globalThis.window??={addEventListener(){}};
const {actorNameWords,actorNameFontSize,actorNameHTML}=await import("../scripts/actor-action-hud.mjs");
test("name wraps only between complete words",()=>{
 assert.deepEqual(actorNameWords("Belinda Veldrova"),["Belinda","Veldrova"]);
 assert.deepEqual(actorNameWords("  Sir   Jean-Luc  "),["Sir","Jean-Luc"]);
 assert.equal(actorNameHTML("Belinda Veldrova"),"<span>Belinda</span> <span>Veldrova</span>");
 assert.equal(actorNameHTML("<&"),"<span>&lt;&amp;</span>");
});
test("name fitting preserves normal size and shrinks long words within safe limits",()=>{
 assert.equal(actorNameFontSize(21,120,105),21);
 assert.equal(actorNameFontSize(21,102,112),19.1);
 assert.equal(actorNameFontSize(21,70,500),10);
 assert.equal(actorNameFontSize(12,0,90),12);
 assert.equal(actorNameFontSize(9,40,100),9);
});
