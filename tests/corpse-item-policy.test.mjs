import test from "node:test";
import assert from "node:assert/strict";
import {physicalCorpseItem,validCorpseLootRow,sanitizeCorpseLoot} from "../scripts/corpse-item-policy.mjs";
import {guaranteedCorpseItems} from "../scripts/corpse-loot.mjs";
const weapon=(name,type={value:"simpleM"},flags={},extra={})=>({name,type:"weapon",system:{quantity:1,type,...extra},flags});
const drop=i=>physicalCorpseItem(i,{guaranteed:true});
test("Aboleth Tail Swipe mislabeled as simple melee is never treasure",()=>{
 const tail=weapon("Tail Swipe",{value:"simpleM"},{monsterMunch:{type:"legendary",actionCopy:true}},{description:{value:"<p>The aboleth makes one tail attack.</p>"}});
 assert.equal(drop(tail),false);assert.equal(physicalCorpseItem(tail),false);
 for(const name of ["Tail Swipe","Tentacle","Mucous Cloud"])assert.equal(drop(weapon(name)),false);
 assert.equal(drop(weapon("Psychic Lash",{value:"simpleM"},{monsterMunch:{type:"action",actionData:{}}})),false);
 assert.equal(drop(weapon("Unknown Action",{value:"simpleR"},{},{description:{value:"The creature makes one ranged attack."}})),false);
});
test("real gear, materials and crafted weapons remain eligible",()=>{
 assert.equal(drop(weapon("Longsword",{value:"martialM",baseItem:"longsword"},{monsterMunch:{type:"action"}})),true);
 assert.equal(drop(weapon("Dagger",{value:"simpleM",baseItem:"dagger"})),true);
 assert.equal(drop(weapon("Fang Dagger",{value:"simpleM",baseItem:"dagger"})),true);
 assert.equal(drop(weapon("Custom Blade",{value:"martialM"},{"the-system":{craftedRecipe:"blade"}})),true);
 for(const type of ["equipment","consumable","loot","tool","container","backpack"])assert.equal(drop({name:"Supplies",type,system:{quantity:3}}),true);
 assert.equal(physicalCorpseItem(weapon("Custom Treasure")),true);
});
test("features, spells, natural attacks and resource actions rejected",()=>{
 for(const type of ["feat","spell","class","race","background"])assert.equal(drop({type,name:"Ability"}),false);
 for(const value of ["natural","unarmed","monster"])assert.equal(drop(weapon("Attack",{value,baseItem:"club"})),false);
 for(const type of ["legendary","lair","mythic"])assert.equal(drop(weapon("Longsword",{value:"martialM",baseItem:"longsword"},{},{activities:{a:{activation:{type}}}})),false);
 assert.equal(drop(weapon("Longsword",{value:"martialM",baseItem:"longsword"},{monsterMunch:{actionCopy:true}})),false);
});
test("legacy corpse chests remove invalid rows but keep valid loot and receipts",()=>{
 const bad={id:"tail",kind:"item",guaranteed:true,item:weapon("Tail Swipe")};
 const good={id:"sword",kind:"item",guaranteed:true,item:weapon("Longsword",{value:"martialM",baseItem:"longsword"})};
 const coin={id:"coin",kind:"currency",currency:"gp",quantity:4};
 const data={rows:[bad,good,coin],pending:null};
 assert.equal(validCorpseLootRow(bad),false);assert.deepEqual(sanitizeCorpseLoot(data).rows,[good,coin]);assert.equal(data.rows.length,3);
 const pending={...data,pending:{row:"tail"}};assert.equal(sanitizeCorpseLoot(pending),pending);
 const ground={...data,ground:true};assert.equal(sanitizeCorpseLoot(ground),ground);
 const clean={rows:[good,coin]};assert.equal(sanitizeCorpseLoot(clean),clean);
});
test("actual guaranteed inventory serialization excludes fake weapons and preserves gear",()=>{
 let id=0;const sword=weapon("Longsword",{value:"martialM",baseItem:"longsword"},{},{quantity:2,equipped:true});
 const rows=guaranteedCorpseItems({items:[sword,weapon("Tail Swipe"),{name:"Tail Attack",type:"feat",system:{quantity:1}},{name:"Gem",type:"loot",system:{quantity:3}}]},()=>String(++id));
 assert.deepEqual(rows.map(r=>r.item.name),["Longsword","Gem"]);assert.equal(rows[0].quantity,2);assert.equal(rows[0].item.system.equipped,false);assert.equal(sword.system.equipped,true);
});
