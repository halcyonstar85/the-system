import test from "node:test";
import assert from "node:assert/strict";
import {creatorCue,bindCreatorSounds} from "../scripts/creator-ui-audio.mjs";
const btn=(dataset={},options={})=>({dataset,disabled:!!options.disabled,classList:{contains:x=>x==="ts-fingerprint"&&!!options.scan},getAttribute:key=>key==="aria-disabled"&&options.ariaDisabled?"true":null});
test("creation actions select the correct tactile cue",()=>{assert.equal(creatorCue(btn({action:"next"})),"confirm");assert.equal(creatorCue(btn({act:"next"})),"confirm");assert.equal(creatorCue(btn({alloc:"next"})),"confirm");assert.equal(creatorCue(btn({final:"create"})),"confirm");assert.equal(creatorCue(btn({act:"back"})),"back");assert.equal(creatorCue(btn({attuneCancel:""})),"back");assert.equal(creatorCue(btn({choice:"2"})),"select");assert.equal(creatorCue(btn({},{scan:true})),"scan");});
test("disabled controls are silent",()=>{assert.equal(creatorCue(btn({action:"next"},{disabled:true})),null);assert.equal(creatorCue(btn({},{ariaDisabled:true})),null);assert.equal(creatorCue(null),null);});
test("bindings install once per persistent creator root",()=>{const listeners=[];const root={addEventListener:(event,callback,capture)=>listeners.push([event,capture])};bindCreatorSounds(root);bindCreatorSounds(root);assert.deepEqual(listeners,[["click",true],["pointerdown",true],["keydown",true]]);});
