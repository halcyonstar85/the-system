import test from "node:test";
import assert from "node:assert/strict";
import {craftingAccess,sameCraftingAccess} from "../scripts/crafting-stations.mjs";
const recipe={profession:"cooking"},station={id:"fire",scene:"a",type:"campfire",name:"Campfire"},ctx={sceneId:"a",safe:true,combat:false,stations:[station]};
test("safe campfire and kitchen permit immediate cooking",()=>{assert.equal(craftingAccess(recipe,ctx).mode,"station");assert.equal(craftingAccess(recipe,{...ctx,stations:[{...station,type:"cooking"}]}).allowed,true);});
test("safe area, no combat and appropriate equipment are mandatory",()=>{for(const patch of [{safe:false},{combat:true},{stations:[]},{stations:[{...station,type:"alchemy"}]}])assert.equal(craftingAccess(recipe,{...ctx,...patch}).allowed,false);assert.equal(craftingAccess({profession:"alchemy"},{...ctx,stations:[]}).allowed,false);});
test("matching equipped kit works without a fixed station or rest",()=>{const c={...ctx,stations:[],kit:"cooking",kitId:"kit"};const a=craftingAccess(recipe,c);assert.equal(a.mode,"kit");assert.equal(sameCraftingAccess(a,recipe,c),true);assert.equal(sameCraftingAccess(a,recipe,{...c,kitId:"other"}),false);assert.equal(craftingAccess(recipe,{...c,kit:"alchemy"}).allowed,false);});
test("location and original station rechecked after challenge",()=>{const a=craftingAccess(recipe,ctx);assert.equal(sameCraftingAccess(a,recipe,ctx),true);for(const patch of [{safe:false},{combat:true},{sceneId:"b"},{stations:[]}])assert.equal(sameCraftingAccess(a,recipe,{...ctx,...patch}),false);});
