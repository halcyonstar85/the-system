import test from "node:test";
import assert from "node:assert/strict";
import {progressionOdds,rollProgressionKind,progressionRewardEligible,chooseProgressionReward,encounterRole,encounterRoleMode,hasLegendaryActions,bossHarvestCrystalChance,rollHarvestCrystal} from "../scripts/progression-loot.mjs";
const info={name:"Adult Red Dragon",type:"dragon",cr:17};
const reward=(kind,name,tier,cls="")=>({name,type:"consumable",system:{rarity:tier},flags:{"the-system":{consumable:{kind,key:kind+":"+name,name,tier,cls,feature:kind==="book"?{name}:undefined}}}});
test("ordinary CR floor, minion exclusion and boss boost",()=>{assert.equal(progressionOdds({cr:.5}).any,0);assert.equal(progressionOdds(info,"minion").any,0);assert.equal(progressionOdds({cr:1}).any,.2);assert.ok(progressionOdds({cr:10}).any>progressionOdds({cr:1}).any);assert.ok(progressionOdds(info,"boss").any>20*progressionOdds(info).any);assert.equal(rollProgressionKind(info,"minion",()=>0),null);});
test("one bonus roll, split between books and crystals",()=>{assert.equal(rollProgressionKind(info,"boss",()=>.99),null);assert.equal(rollProgressionKind(info,"boss",()=>0),"ascension");const values=[0,.9];assert.equal(rollProgressionKind(info,"boss",()=>values.shift()),"book");});
test("theme and rarity restrictions",()=>{assert.equal(progressionRewardEligible(info,"normal","book",reward("book","Dragon Fear","common")),true);assert.equal(progressionRewardEligible(info,"normal","book",reward("book","Silver Tongue","common")),false);assert.equal(progressionRewardEligible(info,"normal","ascension",reward("ascension","Draconic Bloodline","uncommon","sorcerer")),true);assert.equal(progressionRewardEligible(info,"normal","ascension",reward("ascension","Fiend","uncommon","warlock")),false);assert.equal(progressionRewardEligible({name:"Wolf",type:"beast",cr:1},"normal","book",reward("book","Primal Knowledge","legendary","barbarian")),false);});
test("actual pack rewards selected without substituting unrelated items",async()=>{const good=reward("book","Dragon Fear","common"),bad=reward("book","Silver Tongue","common");const pack={getDocuments:async()=>[good,bad].map(x=>({toObject:()=>x}))};const packs=new Map([["world.ts-general-books",pack]]);assert.deepEqual(await chooseProgressionReward(info,"normal","book",{packs,rng:()=>0}),good);assert.equal(await chooseProgressionReward(info,"normal","ascension",{packs,rng:()=>0}),null);});
test("roles are token-specific",()=>{assert.equal(encounterRole({getFlag:()=>undefined}),"normal");assert.equal(encounterRole({getFlag:()=>"boss"}),"boss");assert.equal(encounterRole({getFlag:()=>"minion"}),"minion");});

test("legendary capacity designates bosses even after all actions are spent",()=>{
 const actor={type:"npc",system:{resources:{legact:{max:3,value:0,spent:3}}},items:[]};
 const token={actor,getFlag:()=>undefined};
 assert.equal(hasLegendaryActions(actor),true);
 assert.equal(encounterRole(token),"boss");
 assert.equal(encounterRoleMode(token),"auto");
 assert.equal(encounterRole({...token,getFlag:()=>"auto"}),"boss");
 assert.equal(encounterRole({...token,getFlag:()=>"minion"}),"minion");
 assert.equal(encounterRole({...token,getFlag:()=>"normal"}),"normal");
});
test("legendary activities are detected without an action counter",()=>{
 for(const activities of [new Map([["a",{activation:{type:"legendary"}}]]),{a:{activation:{type:"legendary"}}}]){
  const actor={type:"npc",system:{resources:{legact:{max:0}}},items:[{system:{activities}}]};
  assert.equal(hasLegendaryActions(actor),true);
 }
 assert.equal(hasLegendaryActions({type:"npc",items:[{system:{activation:{type:"legendary"}}}]}),true);
});
test("resistances and lair actions alone do not qualify",()=>{
 const actor={type:"npc",system:{resources:{legact:{max:0},legres:{max:3},lair:{value:true}}},items:[{system:{activities:{a:{activation:{type:"lair"}}}}}]};
 assert.equal(hasLegendaryActions(actor),false);
 assert.equal(encounterRole({actor}),"normal");
 assert.equal(encounterRole({actor,getFlag:()=>"boss"}),"boss");
});

test("boss harvest crystal odds scale gently with CR and cap at 5%",()=>{
 assert.equal(bossHarvestCrystalChance({cr:0},"boss"),2);
 assert.equal(bossHarvestCrystalChance({cr:10},"boss"),3);
 assert.equal(bossHarvestCrystalChance({cr:30},"boss"),5);
 assert.equal(bossHarvestCrystalChance({cr:50},"boss"),5);
 assert.equal(bossHarvestCrystalChance({cr:20},"normal"),0);
 assert.equal(bossHarvestCrystalChance({cr:20},"minion"),0);
});
test("only the first boss harvest can roll a crystal",()=>{
 assert.equal(rollHarvestCrystal({cr:10},"boss",[],()=>.029),true);
 assert.equal(rollHarvestCrystal({cr:10},"boss",[],()=>.03),false);
 assert.equal(rollHarvestCrystal({cr:10},"boss",[{status:"complete"}],()=>0),false);
 assert.equal(rollHarvestCrystal({cr:10},"boss",[{status:"pending"}],()=>0),false);
 assert.equal(rollHarvestCrystal({cr:30},"normal",[],()=>0),false);
 assert.equal(rollHarvestCrystal({cr:30},"minion",[],()=>0),false);
});
