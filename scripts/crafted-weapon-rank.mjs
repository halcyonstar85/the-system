// Recipe rank changes weapon construction, independently of runes or masterwork.
const ID="the-system",DICE=[4,6,8,10,12];
export function weaponRankDamage(rank,denom){
 const n=Number(rank)||1,base=Number(denom),i=DICE.indexOf(base),steps=n>=10?2:n>=6?1:0;
 const target=i<0?base:DICE[Math.min(DICE.length-1,i+steps)];
 const overflow=i<0?steps:Math.max(0,i+steps-DICE.length+1);
 return {denomination:target,bonus:(n>=8?2:n>=4?1:0)+overflow};
}
export function applyWeaponRank(data,recipe,{legacy=false}={}){
 if(data?.type!=="weapon"||recipe?.output?.type!=="weapon")return false;
 const rank=Number(recipe.constructionRank??recipe.rank)||1;if(rank<4)return false;
 const f=data.flags?.[ID]??{};if(f.weaponRankDamage===1)return false;
 let changed=false;
 for(const key of ["base","versatile"]){
  const part=data.system?.damage?.[key],denom=Number(part?.denomination??part?.denom);
  if(!part||part.custom?.enabled||!part.number||!DICE.includes(denom))continue;
  const expected=recipe.output.system?.damage?.[key];
  if(legacy&&(!expected||expected.custom?.enabled||Number(expected.denomination??expected.denom)!==denom||Number(expected.number)!==Number(part.number)))continue;
  const scale=weaponRankDamage(rank,denom);
  if("denom" in part&&!("denomination" in part))part.denom=scale.denomination;else part.denomination=scale.denomination;
  if(scale.bonus)part.bonus=[part.bonus, String(scale.bonus)].filter(x=>x&&String(x)!=="0").join(" + ");
  changed=true;
 }
 if(changed){data.flags??={};data.flags[ID]??={};data.flags[ID].weaponRankDamage=1;}
 return changed;
}
// Remove our old implementation-facing prose without destroying appended
// enchantment, identification, or player-authored descriptions.
export function immersiveItemDescription(value){
 if(typeof value!=="string")return value;
 return value
 .replace(/Crafted from monster anatomy\. Uses standard 2014 [^.<>]+ statistics\. Material quality determines rarity and rune capacity; magical properties come from incorporated runes\./gi,"Carved from formidable creature remains and shaped into a balanced weapon. Its material and workmanship determine the runes it can hold.")
 .replace(/Uses? (?:the )?standard 2014 [^.<>]+ statistics\.\s*/gi,"")
 .replace(/Use spear statistics; the tether uses the Harpooner subclass rules\./gi,"Its barbed head and tether are designed to hold a struck creature.")
 .replace(/Crafted from monster anatomy\. Material quality determines rarity and rune capacity; magical properties come from incorporated runes\./gi,"Crafted from resilient creature remains. Its material determines the runes it can hold.")
 .replace(/\s*GM applies effect\./gi,"")
 .replace(/The GM determines its provenance and value\./gi,"Its provenance and value remain to be established.")
 .replace(/The GM may reveal one fact about its provenance or purpose\./gi,"Examination may reveal a clue to its provenance or purpose.")
 .replace(/The GM determines its identity and sale value\./gi,"Its identity and sale value remain to be established.")
 .replace(/\s*GM adjudicates unsuitable surfaces\./gi," The resin may fail to bond unsuitable surfaces.")
 .replace(/\s*\((?:see |from )?(?:the )?(?:Player['’]s Handbook|Dungeon Master['’]s Guide|Monster Manual|PHB|DMG|SRD)(?:\s*[,;:]?\s*(?:p\.?|page)\s*\d+)?\)/gi,"")
 .replace(/\s*(?:See|Refer to) (?:the )?(?:Player['’]s Handbook|Dungeon Master['’]s Guide|Monster Manual|PHB|DMG|SRD)(?:\s*[,;:]?\s*(?:p\.?|page)\s*\d+)?\./gi,"");
}
