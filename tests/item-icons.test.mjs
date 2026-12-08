import assert from "node:assert/strict";
import {existsSync} from "node:fs";
import {CLASSES,BOOK_THEMES,MATERIAL_THEMES,materialTheme,materialIcon,bookIcon,crystalIcon,professionBookIcon,runeIcon} from "../scripts/item-icons.mjs";
import {MATERIALS} from "../scripts/profession-data.mjs";
const check=path=>assert.ok(existsSync(new URL("../"+path.replace("modules/the-system/",""),import.meta.url)),path);
for(const [id,m] of Object.entries(MATERIALS)){check(materialIcon(id,m));assert.notEqual(materialTheme(id,m),"other",id);}
for(const k of CLASSES){check(crystalIcon(k,"uncommon"));check(crystalIcon(k,"rare"));check(bookIcon({cls:k}));}
for(const k of MATERIAL_THEMES)check(materialIcon("custom",{tags:[],baseId:k})); 
for(const k of BOOK_THEMES)check("modules/the-system/assets/items/book-"+k+".svg");
for(const k of ["blacksmithing","alchemy","enchanting","leatherworking","tailoring","harvesting","mining","fishing","cooking","archaeology"])check(professionBookIcon(k));
assert.equal(materialTheme("harvest~adult-red-dragon~dragon~epic~tooth",{tags:["bone","organic"]}),"fang");
assert.equal(materialTheme("plant~moss",{plantType:"moss",tags:["food","herb"]}),"herb");
assert.equal(materialTheme("plant~shroom",{plantType:"edibleFungus",tags:["food"]}),"fungus");
assert.equal(materialTheme("custom",{tags:["fish","food"]}),"fish");
assert.equal(materialTheme("custom",{tags:["scale","hide"]}),"scale");
assert.notEqual(crystalIcon("fighter","uncommon"),crystalIcon("fighter","rare"));
check(crystalIcon("fighter","epic","Harpooner"));check(crystalIcon("warlock","legendary","The Worldfish"));check(runeIcon());
