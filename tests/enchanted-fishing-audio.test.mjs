import test from "node:test";
import assert from "node:assert/strict";
import {enchantedFishingCue,playEnchantedFishingCue} from "../scripts/enchanted-fishing-audio.mjs";
test("all enchanted stages map to spell cues instead of physical fishing audio",()=>{
 for(const style of ["sorcerer","bard","warlock"]){
  for(const [action,phase] of Object.entries({cast:"cast",bite:"bite",reel:"focus",splash:"success",empty:"fade",miss:"fade"}))assert.equal(enchantedFishingCue(style,action),"enchanted-fishing-"+style+"-"+phase);
  assert.equal(enchantedFishingCue(style,"ready"),null);
  assert.equal(enchantedFishingCue(style,"end"),null);
 }
});
test("every style has distinct success, casting and failure sound sequences within cleanup duration",()=>{
 const successes=[];
 for(const style of ["sorcerer","bard","warlock"]){
  const sounds=[];
  for(const phase of ["cast","bite","focus","success","fade"]){
   const events=[],tone=(...args)=>events.push(["tone",...args]),noise=(...args)=>events.push(["noise",...args]);
   const duration=playEnchantedFishingCue("enchanted-fishing-"+style+"-"+phase,0,tone,noise);
   assert.ok(events.length>0);for(const event of events){assert.ok(event[1]>=0&&event[2]>0);assert.ok((event[1]+event[2])*1000<=duration+1);}
   sounds.push(JSON.stringify(events));if(phase==="success")successes.push(JSON.stringify(events));
  }
  assert.equal(new Set(sounds).size,5);
 }
 assert.equal(new Set(successes).size,3);
 assert.equal(playEnchantedFishingCue("unknown",0,()=>{},()=>{}),0);
});
