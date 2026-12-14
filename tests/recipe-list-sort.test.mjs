import test from "node:test";
import assert from "node:assert/strict";
import {recipeListRows,accessibleRecipeItems} from "../scripts/recipe-list-sort.mjs";
test("craftable recipes sort first and retain catalog order within groups",()=>{
 const rows=[["a",{}],["b",{}],["c",{}],["d",{}]],calls=[];
 const result=recipeListRows(rows,id=>{calls.push(id);return {blocked:id==="a"||id==="c"};},true);
 assert.deepEqual(result.map(r=>r.id),["b","d","a","c"]);
 assert.deepEqual(calls,["a","b","c","d"]);
 assert.equal(result[0].availability.blocked,false);
 assert.equal(result[2].availability.blocked,true);
});
test("default order preserves the original recipe order",()=>{
 assert.deepEqual(recipeListRows([["a",{}],["b",{}]],id=>({blocked:id==="a"})).map(r=>r.id),["a","b"]);
});
test("craftable supplies exclude overflow and closed packed bags",()=>{
 const items=[{id:"a"},{id:"b"},{id:"c"},{id:"d"}],locations=new Map([["a","prepared"],["b","packed"],["c","overflow"],["d","special-bag"]]);
 assert.deepEqual(accessibleRecipeItems(items,locations,"packed",false).map(i=>i.id),["a","d"]);
 assert.deepEqual(accessibleRecipeItems(items,locations,"packed",true).map(i=>i.id),["a","b","d"]);
});
test("readiness is recomputed after material or station access changes",()=>{
 let allowed=false;const rows=[["a",{}],["b",{}]],ready=id=>({blocked:id==="a"?!allowed:allowed});
 assert.deepEqual(recipeListRows(rows,ready,true).map(r=>r.id),["b","a"]);
 allowed=true;
 assert.deepEqual(recipeListRows(rows,ready,true).map(r=>r.id),["a","b"]);
});
