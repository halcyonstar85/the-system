// Permanent occupational perks. Starting grants are applied only once.
export const BACKGROUND_TRAINING={
 "fresh-start":{text:"Unwritten Potential replaces occupational training: select one permitted additional feat."},
 "mining-corps-worker":{profession:"mining",xp:30,unlock:true,text:"Mining starts at Rank 2 and does not count toward the crafting profession limit."},
 "royal-scout":{text:"+5 ft. gathering node detection range."},
 "tower-guard":{text:"10% chance to preserve one supporting blacksmithing material per craft."},
 "guild-retainer":{text:"5% discount at guild-affiliated vendors."},
 "acolyte":{text:"Healing consumables crafted through Alchemy restore 10% more HP (manual until healing activity support is added)."},
 "artisan":{kit:true,text:"Start with an Artisan’s Kit of your choice; +5 percentage points of quality upgrade chance in its associated profession."},
 "merchant":{text:"5% better buying and selling prices."},
 "noble":{text:"Start with 100 gp instead of 50 gp."},
 "scholar":{text:"15% additional PXP from first-time discoveries."},
 "criminal":{text:"15% higher sale prices at fences."},
 "street-urchin":{text:"5% chance to obtain one additional common material from a defeated creature."},
 "farmer":{profession:"harvesting",xp:30,text:"Harvesting starts at Rank 2; 10% chance for an additional botanical material."},
 "entertainer":{text:"+1 to Persuasion checks when negotiating shop prices."},
 "laborer":{text:"10% shorter timed crafting and gathering durations (timed bulk crafting supported)."},
 "extraplanar-immigrant":{text:"5% additional artifact discovery chance in Archaeology (pending artifact discovery support)."},
 "ordinary-upbringing":{text:"Meals granting temporary HP grant 2 additional temporary HP."},
 "orphan":{text:"5% chance to preserve one supporting crafting ingredient."},
 "apprentice":{choice:true,text:"10% additional PXP in one chosen crafting profession."},
 "wanderer":{text:"10% chance to retain bait after a fish is hooked."},
 "student":{text:"5% additional PXP in all learned professions."}
};
export const backgroundId=s=>s?.backgroundTraining?.id;
export function backgroundTrainingText(id){return BACKGROUND_TRAINING[id]?.text??"";}
export function backgroundXP(s,k,n,discovery=false){
 const id=backgroundId(s),rate=id==="student"?.05:id==="apprentice"&&s.backgroundTraining.kit===k?.1:id==="scholar"&&discovery?.15:0;
 return Math.max(0,Math.round(n*(1+rate)));
}
export function backgroundQuality(s,k){return backgroundId(s)==="artisan"&&s.backgroundTraining.kit===k?5:0;}
export function applyStartingTraining(s,id,kit,entry){
 if(s.backgroundTraining?.id)return false;
 const rule=BACKGROUND_TRAINING[id];if(!rule)throw Error("Unknown background training.");
 s.learned??={};s.backgroundTraining={id,...(rule.kit||rule.choice?{kit}:{}),applied:true};
 if(rule.xp){s.learned[rule.profession]??=entry();s.learned[rule.profession].xp=Math.max(0,Number(s.learned[rule.profession].xp)||0)+rule.xp;}
 return true;
}
// Old deferred one-time bonuses are retired; earned XP is never removed.
export function redeemStartingTraining(s,k){if(s.backgroundTraining?.pending)delete s.backgroundTraining.pending;return 0;}
