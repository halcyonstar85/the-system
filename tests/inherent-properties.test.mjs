import assert from "node:assert/strict";
import {compileProperties,defaultProperties,existingProperties,applyInherentGear} from "../scripts/inherent-properties.mjs";
const c=compileProperties("rare",["edible","hide-fiber"],[{id:"food.resist.fire",minutes:30},{id:"armor.ac",value:2},{id:"food.advantage.con"}]);
assert.equal(c.foodBonuses[0].kind,"resist:fire");assert.equal(c.foodBonuses[0].minutes,30);assert.equal(c.craftProperties[0].value,2);assert.equal(c.foodBonuses[1].kind,"advantage:con");
assert.equal(compileProperties("common",["edible"],[{id:"food.hp",value:4}]).foodBonuses.length,0);
assert.throws(()=>compileProperties("rare",["botanical"],[{id:"food.hp"}]));
assert.throws(()=>compileProperties("rare",["edible"],[{id:"food.hp"},{id:"food.hp"}]));
assert.equal(defaultProperties("rare",["edible"],"berry","dex")[0].value,2);
const old=existingProperties({definition:{foodBonuses:[{kind:"hp",value:3}],craftProperties:[{use:"alchemy",kind:"potency",value:2,label:"Reagent potency +2"}]}});assert.equal(old.rows[0].id,"food.hp");assert.equal(old.legacy.length,1);
const data={type:"equipment",system:{armor:{magicalBonus:"1"},properties:[]}};const mats=[{craftProperties:[{use:"armor",kind:"armorBonus",value:2},{use:"armor",kind:"resistance",value:"fire"}]}];applyInherentGear(data,"armor",[...mats,...mats]);assert.equal(data.system.armor.magicalBonus,"2");assert.equal(data.effects.length,1);assert.equal(data.flags["the-system"].inheritedProperties.length,2);

{const p=compileProperties("uncommon",["hide-fiber"],[{id:"armor.save.dex",value:1}]);assert.equal(p.craftProperties[0].label,"+1 to Dexterity saving throws");assert.equal(existingProperties({definition:p}).rows[0].id,"armor.save.dex");
const d={system:{armor:{},properties:[]}};applyInherentGear(d,"armor",[p,p]);assert.equal(d.effects.length,1);assert.equal(d.effects[0].changes[0].key,"system.abilities.dex.save.roll.bonus");assert.equal(d.effects[0].changes[0].value,"1");const w={system:{properties:[]}};applyInherentGear(w,"weapon",[p]);assert.equal(w.effects,undefined);}
