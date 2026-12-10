import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("character UI no longer reads or registers legacy compact UI toggles",()=>{
 const s=read("scripts/character-sheet.mjs");
 assert.doesNotMatch(s,/"compact(?:Sheet|Inventory|Spellbook)"/);
 assert.match(s,/makeDefault:true,label:"The System"/);
});
test("HUD replacements default on and are disabled through settings, not toolbar controls",()=>{
 const h=read("scripts/floating-hud.mjs"),b=read("scripts/floating-sidebar.mjs"),c=read("scripts/floating-chat.mjs");
 assert.match(h,/\["floatingControls","System scene controls \/ toolbar"\],\["themedHotbar","System hotbar"\]/);
 for(const src of [h,b,c])assert.match(src,/scope:"client",config:true,type:Boolean,default:true/);
 assert.doesNotMatch(h,/game\.settings\.set\(ID,key==="hotbar"\?"themedHotbar":"floatingControls",false\)/);
 assert.doesNotMatch(b,/game\.keybindings\.register\(ID,"sidebar"/);
 assert.match(read("styles/character-sheet.css"),/body\[data-ccs-skin="holographic"\]\.ccs-controls-enabled :is\(#scene-controls,#controls\)/);
 assert.doesNotMatch(read("styles/character-sheet.css"),/body\[data-ccs-skin="holographic"\]:not\(\.ccs-sidebar-replaced\) #sidebar/);
});
