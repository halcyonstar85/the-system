import test from "node:test";
import assert from "node:assert/strict";
import {ingredientMatches,ingredientLabel} from "../scripts/material-origins.mjs";
import {qualityEligible} from "../scripts/harvesting-foundation.mjs";
import {RECIPES,MATERIALS} from "../scripts/profession-data.mjs";
test("meat aliases share one ingredient family and display name",()=>{const crab={baseId:"meat",tags:["meat","food"],rarity:"common",cr:.125};const wolf={tags:["meat"],rarity:"common",cr:1};for(const m of [crab,wolf])for(const key of ["meat","tag:meat"])assert.equal(ingredientMatches(key,"custom",m),true);assert.equal(ingredientLabel("meat",MATERIALS),"Meat");assert.equal(ingredientLabel("tag:meat",MATERIALS),"Meat");assert.equal(ingredientMatches("tag:meat","fish",{tags:["food","fish"]}),false);assert.equal(qualityEligible(RECIPES.meal,"tag:meat",crab),true);assert.equal(qualityEligible(RECIPES["monster-skewer"],"tag:meat",crab),false);assert.equal(qualityEligible(RECIPES["monster-skewer"],"tag:meat",wolf),true);assert.equal(ingredientMatches("tag:meat:rare","custom",wolf),false);});
