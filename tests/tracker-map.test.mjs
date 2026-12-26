import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {campTiles,syncCamps} from "../scripts/camp-tiles.mjs";
import {roomTargets} from "../scripts/tracker-chart.mjs";
import {tokenData,tokenRefresh} from "../scripts/ascension-token.mjs";
function scenario(){
 const room={id:2,name:"Entry",safe:true,secured:true};
 const plan={rooms:[room],layout:{rooms:[{id:2,x:2,y:1,w:6,h:5,elevation:20}]},grid:{x:100,y:200,size:80}};
 let n=0;
 const scene={grid:{size:80,distance:5},tokens:[],tiles:[{id:"custom",getFlag(){}}],async createEmbeddedDocuments(type,docs){
  for(const d of docs)this.tiles.push({...d,id:String(++n),getFlag:(id,k)=>d.flags[id][k]});
 },async deleteEmbeddedDocuments(type,ids){this.tiles=this.tiles.filter(t=>!ids.includes(t.id));}};
 return {scene,plan,room};
}
test("Camp uses the room's elevation, a cooking station and four separate bedrolls",()=>{
 const {scene,plan,room}=scenario(),tiles=campTiles(scene,plan,room,"j",0);
 assert.equal(tiles.length,5);assert.equal(tiles[0].flags["the-system"].craftingStation.type,"campfire");
 for(const t of tiles){assert.equal(t.elevation,20);assert(t.x>=260&&t.x+t.width<=740&&t.y>=280&&t.y+t.height<=680)}
});
test("Securing twice is idempotent and breaking leaves unrelated tiles",async()=>{
 const {scene,plan}=scenario();
 await syncCamps(scene,plan,"j",0);await syncCamps(scene,plan,"j",0);
 assert.equal(scene.tiles.length,6);
 await syncCamps(scene,plan,"another",0);assert.equal(scene.tiles.length,11);
 plan.camps={2:false};await syncCamps(scene,plan,"j",0);
 assert.equal(scene.tiles.length,6);assert.equal(scene.tiles[0].id,"custom");
});
test("Manual campsite fits inside an L-shaped region",()=>{
 const {scene,plan,room}=scenario();plan.manualMap=true;room.regionId="r";
 scene.regions=new Map([["r",{area:90000,bounds:{x:0,y:0,width:500,height:500},levels:new Set(),testPoint:({x,y})=>x<190||y<190}]]);
 const tiles=campTiles(scene,plan,room,"j",0);assert(tiles.length>1);
 assert(tiles.every(t=>t.x+t.width<190||t.y+t.height<190));
});
test("Room hits carry the selected ID and escape names",()=>{
 const html=roomTargets([{id:3,name:"A&B",x:0,y:0,w:6,h:6,unit:1}],3,2,()=>false);
 assert.match(html,/data-zone="3"/);assert.match(html,/aria-pressed="true"/);assert(!html.includes("A&B"));
});
test("Standard token redemption has no level gate and retains token checks",()=>{
 const src=readFileSync(new URL("../scripts/shops.mjs",import.meta.url),"utf8");
 assert.doesNotMatch(src,/level 3|level\)\s*>=\s*3/i);assert.match(src,/total>tokenCount/);assert.match(src,/spendTokens\(/);
 const i=tokenData();assert.match(i.img,/ascension-token.png/);assert.doesNotMatch(i.system.description.value,/level/i);
 assert.equal(tokenRefresh(i),null);
 assert.equal(tokenRefresh({...i,img:"icons/commodities/currency/coin-engraved-octopus-gold.webp"}).img,i.img);
});
