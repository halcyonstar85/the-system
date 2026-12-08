// The 2014 spell-granting PHB feats have independent spell entitlements.
export const FEAT_SPELL_CLASSES={bard:"cha",cleric:"wis",druid:"wis",sorcerer:"cha",warlock:"cha",wizard:"int"};
export const featSpellKey=name=>String(name??"").toLowerCase().replace(/\s*\([^)]*\)\s*$/,"").replace(/[^a-z0-9]/g,"");
export const SPELL_FEATS={
 spellsniper:[{level:0,count:1,kind:"ranged",title:"Choose a Ranged Attack Cantrip"}],
 magicinitiate:[{level:0,count:2,kind:"cantrip",title:"Choose Two Cantrips"},{level:1,count:1,kind:"daily",title:"Choose a 1st-Level Spell"}],
 ritualcaster:[{level:1,count:2,kind:"ritual",title:"Choose Two 1st-Level Ritual Spells"}]
};
function activities(doc){const list=doc.system?.activities;if(!list)return [];if(typeof list.values==="function")return [...list.values()];return Object.values(list);}
export function rangedAttackCantrip(doc){
 if(doc?.type!=="spell"||Number(doc.system?.level)!==0)return false;
 const attacks=activities(doc).filter(a=>a.type==="attack");
 if(attacks.length)return attacks.some(a=>(a.attack?.type?.value??a.attack?.type)==="ranged");
 if(doc.system?.actionType)return ["rsak","rwak"].includes(doc.system.actionType);
 return /\b(?:make|making|makes) (?:a |an )?ranged (?:spell |weapon )?attack\b/i.test(String(doc.system?.description?.value??"").replace(/<[^>]*>/g," "));
}
export function eligibleFeatSpell(doc,group){
 if(doc?.type!=="spell"||Number(doc.system?.level)!==group.level||String(doc.system?.source?.rules??"")==="2024")return false;
 if(group.kind==="ranged")return rangedAttackCantrip(doc);
 if(group.kind==="ritual"){const props=doc.system?.properties;return !!(props?.has?.("ritual")||props?.includes?.("ritual")||doc.system?.components?.ritual);}
 return true;
}
export function spellAdvancement(row,docs,ability,index){
 const id="tsFeatSpell"+String(index+1).padStart(5,"0");
 return {_id:id,type:"ItemChoice",title:row.title,configuration:{type:"spell",allowDrops:false,choices:{"0":{count:row.count,replacement:false}},pool:docs.map((d,sort)=>({uuid:d.uuid,sort})),restriction:{level:String(row.level)},spell:{ability:[ability],method:row.kind==="ritual"?"ritual":row.kind==="daily"?"innate":"spell",prepared:2,...(row.kind==="daily"?{uses:{max:"1",per:"lr",requireSlot:false}}:{})}},value:{}};
}
export function featGrantLevel(level,characterLevel){return Math.max(1,Number(level)||0,Number(characterLevel)||0);}
export function linkedSpellIds(feat,items){
 const ids=new Set(),byId=new Map(Array.from(items??[]).map(i=>[i.id??i._id,i]));
 const adv=feat?.toObject?.().system?.advancement??feat?.system?.advancement??{};
 for(const v of Object.values(adv)){const added=v.value?.added??{};for(const [key,group] of Object.entries(added)){if(typeof group==="string"&&byId.get(key)?.type==="spell")ids.add(key);else if(group&&typeof group==="object")for(const id of Object.keys(group))if(byId.get(id)?.type==="spell")ids.add(id);}}
 for(const [id,i] of byId)if(i.type==="spell"&&(i.getFlag?.("the-system","featSpellSource")??i.flags?.["the-system"]?.featSpellSource)===(feat.id??feat._id))ids.add(id);
 return ids;
}
export function missingSpellFeatChoices(feat,items){
 const rule=SPELL_FEATS[featSpellKey(feat?.name)];if(!rule||feat?.type!=="feat")return false;
 // Only automatically repair completely missing choices. Partial legacy grants need review.
 return linkedSpellIds(feat,items).size===0;
}
