// One-time occupational training. Deferred XP never unlocks a profession or occupies a slot.
export const BACKGROUND_TRAINING={
 "mining-corps-worker":{profession:"mining",xp:30,unlock:true},
 "farmer":{profession:"harvesting",xp:30},
 "artisan":{kit:true},
 "royal-scout":{profession:"harvesting",xp:15},
 "tower-guard":{profession:"blacksmithing",xp:10},
 "guild-retainer":{profession:"tailoring",xp:10},
 "acolyte":{profession:"alchemy",xp:10},
 "merchant":{profession:"enchanting",xp:10},
 "noble":{profession:"enchanting",xp:15},
 "scholar":{profession:"archaeology",xp:15},
 "criminal":{profession:"alchemy",xp:10},
 "street-urchin":{profession:"harvesting",xp:15},
 "entertainer":{profession:"tailoring",xp:10},
 "laborer":{profession:"mining",xp:15},
 "extraplanar-immigrant":{profession:"archaeology",xp:10},
 "ordinary-upbringing":{profession:"cooking",xp:10},
 "orphan":{profession:"harvesting",xp:10},
 "apprentice":{profession:"blacksmithing",xp:15},
 "wanderer":{profession:"fishing",xp:15},
 "student":{profession:"alchemy",xp:15}
};
export function backgroundTrainingText(id,names={}){
 const rule=BACKGROUND_TRAINING[id];if(!rule)return "";
 if(rule.kit)return "Start with one Artisan's Kit of your choice. No profession is unlocked.";
 const name=names[rule.profession]??rule.profession.charAt(0).toUpperCase()+rule.profession.slice(1);
 if(rule.unlock)return "Start with "+name+" unlocked at Rank 2. Does not count toward the crafting profession limit.";
 if(rule.profession==="harvesting"&&rule.xp===30)return "Start with Harvesting at Rank 2.";
 if(rule.profession==="harvesting")return "Start with "+rule.xp+" additional Harvesting PXP.";
 return "Receive "+rule.xp+" bonus "+name+" PXP when you unlock that profession.";
}
export function applyStartingTraining(s,id,kit,entry){
 if(s.backgroundTraining?.id)return false;
 const rule=BACKGROUND_TRAINING[id];if(!rule)throw Error("Unknown background training.");
 s.learned??={};
 s.backgroundTraining={id,...(rule.kit?{kit}: {})};
 if(rule.unlock||rule.profession==="harvesting"){
  s.learned[rule.profession]??=entry();
  s.learned[rule.profession].xp=Math.max(0,Number(s.learned[rule.profession].xp)||0)+rule.xp;
  s.backgroundTraining.applied=true;
 }else if(rule.profession){
  if(s.learned[rule.profession]){s.learned[rule.profession].xp=Math.max(0,Number(s.learned[rule.profession].xp)||0)+rule.xp;s.backgroundTraining.applied=true;}
  else s.backgroundTraining.pending={profession:rule.profession,xp:rule.xp};
 }
 return true;
}
export function redeemStartingTraining(s,k){
 const pending=s.backgroundTraining?.pending;if(!pending||pending.profession!==k||!s.learned[k])return 0;
 s.learned[k].xp=Math.max(0,Number(s.learned[k].xp)||0)+pending.xp;
 delete s.backgroundTraining.pending;s.backgroundTraining.applied=true;return pending.xp;
}
