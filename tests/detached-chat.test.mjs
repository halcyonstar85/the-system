import test from "node:test";
import assert from "node:assert/strict";
import {setTimeout as wait} from "node:timers/promises";
import {watchDetachedChat} from "../scripts/detached-chat.mjs";

function fixture(){
 const children=[];
 const contents=["attack","damage"].map(id=>({id,visible:true,rolls:[{}]}));
 const log={children,closest:()=>null,insertBefore(row,next){children.splice(next?children.indexOf(next):children.length,0,row);}};
 function card(id,textContent=id){
  return {dataset:{messageId:id},textContent,style:{},querySelector:()=>null,
   remove(){children.splice(children.indexOf(this),1);},
   replaceWith(row){children.splice(children.indexOf(this),1,row);}};
 }
 let root={querySelector:()=>log,contains:l=>l===log};
 const sync=watchDetachedChat({root:()=>root,messages:()=>({contents,get:id=>contents.find(m=>m.id===id)}),
  render:async m=>{if(m.id==="attack")await wait(5);return card(m.id);},delay:2});
 return {...sync,children,card,contents,dock:()=>root=null,results:()=>children.map(c=>c.textContent)};
}
test("damage arrives before missing attack",async()=>{
 const f=fixture();
 f.contents.forEach(m=>f.queue(m));
 await wait(60);
 assert.deepEqual(f.results(),["attack","damage"]);
});
test("late duplicate preserves original attack position",async()=>{
 const f=fixture();
 f.children.push(f.card("attack"),f.card("damage"));
 f.children.push(f.card("attack"));
 f.queue(f.contents[0]);
 await wait(45);
 assert.deepEqual(f.results(),["attack","damage"]);
});
test("rolling placeholder replaced from final message",async()=>{
 const f=fixture();
 f.children.push(f.card("attack","Rolling"));
 f.queue(f.contents[0],true);
 await wait(40);
 assert.deepEqual(f.results(),["attack"]);
});
test("invisible and deleted messages stay out",async()=>{
 const f=fixture();
 f.contents[1].visible=false;
 f.contents.forEach(m=>f.queue(m));
 await wait(4);
 f.remove(f.contents[0]);
 await wait(40);
 assert.deepEqual(f.results(),[]);
});
test("redocking cancels in-flight repairs",async()=>{
 const f=fixture();
 f.queue(f.contents[0]);
 await wait(4);
 f.dock();
 await wait(30);
 assert.deepEqual(f.results(),[]);
});
