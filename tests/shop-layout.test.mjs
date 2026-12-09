import test from "node:test";
import assert from "node:assert/strict";
import {SHOP_PANELS,shopLayout,dragShopPanel} from "../scripts/shop-layout.mjs";
test("old shops get complete, bounded default panel layout",()=>{const layout=shopLayout();assert.deepEqual(Object.keys(layout),Object.keys(SHOP_PANELS));for(const r of Object.values(layout)){assert.ok(r.x>=0&&r.y>=0&&r.x+r.w<=100&&r.y+r.h<=100);}});
test("individual layout elements move without resizing and resize without moving",()=>{const r={x:20,y:20,w:30,h:30};assert.deepEqual(dragShopPanel("categories",r,15,-10),{x:35,y:10,w:30,h:30});assert.deepEqual(dragShopPanel("categories",r,10,20,true),{x:20,y:20,w:40,h:50});});
test("panel bounds and minimum sizes prevent lost controls",()=>{const r={x:20,y:20,w:30,h:30};assert.deepEqual(dragShopPanel("categories",r,100,100),{x:70,y:70,w:30,h:30});assert.deepEqual(dragShopPanel("categories",r,-100,-100,true),{x:20,y:20,w:18,h:15});assert.deepEqual(dragShopPanel("categories",r,100,100,true),{x:20,y:20,w:80,h:80});});
