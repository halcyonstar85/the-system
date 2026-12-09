import test from "node:test";
import assert from "node:assert/strict";
import {bindAncestryTooltips,clearAncestryTooltips} from "../scripts/ancestry-tooltip.mjs";
function fixture(){
 let full=false;const listeners=[];
 const button={dataset:{ancestryTip:"Race.1"},getAttribute:()=>null,addEventListener:(type,fn,options)=>listeners.push({type,fn,options})};
 const root={querySelector:sel=>sel===".ts-ancestry-full-panel"?(full?{}:null):{},querySelectorAll:sel=>sel==="button[data-ancestry-tip]"?[button]:[]};
 return {root,listeners,setFull:()=>{full=true;}};
}
test("full details suppress tooltip binding and cancel prior listeners",()=>{
 const {root,listeners,setFull}=fixture();
 bindAncestryTooltips(root,[{uuid:"Race.1"}]);
 assert.ok(listeners.length>0);const signal=listeners[0].options.signal;
 assert.equal(signal.aborted,false);setFull();const count=listeners.length;
 bindAncestryTooltips(root,[{uuid:"Race.1"}]);assert.equal(signal.aborted,true);assert.equal(listeners.length,count);
});
test("rebinding or clearing cancels the previous tooltip lifecycle",()=>{
 const {root,listeners}=fixture();
 bindAncestryTooltips(root,[]);const signal=listeners[0].options.signal;
 bindAncestryTooltips(root,[]);assert.equal(signal.aborted,true);const current=listeners.at(-1).options.signal;
 clearAncestryTooltips(root);assert.equal(current.aborted,true);clearAncestryTooltips(root);
});
