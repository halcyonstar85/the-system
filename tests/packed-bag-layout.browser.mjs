import {chromium} from "playwright";
import {readFile} from "node:fs/promises";
import assert from "node:assert/strict";
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage({viewport:{width:1200,height:1000}});
 const css=await readFile("styles/character-sheet.css","utf8");
 const slots=Array.from({length:80},(_,i)=>i%5===0?'<div class="ts-inv-card"><button><img alt=""><span class="ts-inv-item-name">Item</span></button></div>':'<div class="ts-inv-empty-slot"></div>').join("");
 await page.setContent('<style>'+css+'</style><section class="ccs-cs ccs-bag ts-inventory-window ts-packed-window" style="position:fixed;left:0;top:0;width:500px;height:360px"><header>Packed Bag</header><div class="ccs-cs-main"><div class="ts-inv-navigation">Pack status</div><div class="ccs-bag-tools">Search</div><small class="ccs-bag-count">80 slots</small><div class="ccs-bag-grid">'+slots+'</div></div></section>');
 for(const width of [300,360,480,640,900])for(const height of [240,360,650]){
  await page.locator(".ts-packed-window").evaluate((root,[w,h])=>{root.style.width=w+"px";root.style.height=h+"px";},[width,height]);
  const result=await page.locator(".ccs-bag-grid").evaluate(grid=>{
   const cells=[...grid.children].map(e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};});
   const overlap=cells.some((a,i)=>cells.slice(i+1).some(b=>a.x<b.x+b.w-.5&&a.x+a.w>b.x+.5&&a.y<b.y+b.h-.5&&a.y+a.h>b.y+.5));
   return {overlap,small:cells.some(c=>c.w<77||c.h<77),horizontal:grid.scrollWidth>grid.clientWidth+1,vertical:grid.scrollHeight>grid.clientHeight};
  });
  assert.equal(result.overlap,false,JSON.stringify({width,height,result}));
  assert.equal(result.small,false);assert.equal(result.horizontal,false);
  console.log("Packed Bag",width,height,"no overlap; vertical scroll:",result.vertical);
 }
}finally{await browser.close();}
