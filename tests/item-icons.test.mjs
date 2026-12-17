import assert from "node:assert/strict";
import {existsSync} from "node:fs";
import {CLASSES,BOOK_THEMES,MATERIAL_THEMES,materialTheme,materialIcon,bookIcon,crystalIcon,professionBookIcon,runeIcon,recipeIcon,kitIcon,craftedIcon} from "../scripts/item-icons.mjs";
import {MATERIALS,RECIPES} from "../scripts/profession-data.mjs";
const check=path=>assert.ok(existsSync(new URL("../"+path.replace("modules/the-system/",""),import.meta.url)),path);
for(const [id,m] of Object.entries(MATERIALS)){
 const path=materialIcon(id,m);
 check(path);
 if(["armor-straps","armor-underpadding"].includes(id))assert.ok(path.endsWith("/profession-icons/"+id+".webp"),path);
 else assert.notEqual(materialTheme(id,m),"other",id);
}
for(const k of CLASSES){check(crystalIcon(k,"uncommon"));check(crystalIcon(k,"rare"));check(bookIcon({cls:k}));}
for(const k of MATERIAL_THEMES)check(materialIcon("custom",{tags:[],baseId:k})); 
for(const k of BOOK_THEMES)check("modules/the-system/assets/illustrated/book-"+k+".svg");
for(const k of ["blacksmithing","alchemy","enchanting","leatherworking","tailoring","harvesting","mining","fishing","cooking","archaeology"])check(professionBookIcon(k));
assert.equal(materialTheme("harvest~adult-red-dragon~dragon~epic~tooth",{tags:["bone","organic"]}),"fang");
assert.equal(materialTheme("plant~moss",{plantType:"moss",tags:["food","herb"]}),"herb");
assert.equal(materialTheme("plant~shroom",{plantType:"edibleFungus",tags:["food"]}),"fungus");
assert.equal(materialTheme("custom",{tags:["fish","food"]}),"fish");
assert.equal(materialTheme("custom",{tags:["scale","hide"]}),"scale");
assert.notEqual(crystalIcon("fighter","uncommon"),crystalIcon("fighter","rare"));
check(crystalIcon("fighter","epic","Harpooner"));check(crystalIcon("warlock","legendary","The Worldfish"));check(runeIcon());

for(const r of Object.values(RECIPES)){check(recipeIcon(r.profession));if(!r.output.material)check(craftedIcon(r,r.output));else check(materialIcon(r.output.material,MATERIALS[r.output.material]));}
for(const k of ["blacksmithing","alchemy","enchanting","leatherworking","tailoring","cooking","archaeology"])check(kitIcon(k));
for(const k of ["weapon","armor","accessory","consumable"])check(runeIcon(k));
assert.match(craftedIcon({name:"Fang Dagger",output:{type:"weapon",name:"Fang Dagger"}}),/fang-dagger\.webp$/);
assert.match(craftedIcon({name:"Hearth Bread",profession:"cooking",output:{type:"consumable"}}),/hearth-bread\.webp$/);
assert.match(craftedIcon({name:"Healing Potion",profession:"alchemy",output:{type:"consumable"}}),/crafted-potion-red\.svg$/);
assert.match(recipeIcon("enchanting"),/recipe-enchanting\.svg$/);

assert.match(craftedIcon(RECIPES.meal,RECIPES.meal.output),/roast-meal\.webp$/);
assert.match(craftedIcon(RECIPES["mushroom-broth"],RECIPES["mushroom-broth"].output),/mushroom-soup\.webp$/);
