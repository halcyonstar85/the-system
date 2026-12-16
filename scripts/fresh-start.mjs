// Voluntary memory erasure is a background entitlement, independent of class/ancestry.
export const FRESH_START="fresh-start";
export const FRESH_START_FEATS=Object.freeze(["Actor","Dungeon Delver","Keen Mind","Linguist","Observant","Skilled"]);
const key=name=>String(name??"").replace(/\s*\((?:PHB|SRD|2014|Legacy)\)\s*$/i,"").toLowerCase().replace(/[^a-z0-9]/g,"");
export const isFreshStart=id=>id===FRESH_START;
export const freshStartEligible=s=>s?.group==="Extraplanar"&&s.bornOnOrenthis===false;
export const eligibleBackground=(entry,s)=>!isFreshStart(entry?.id)||freshStartEligible(s);
export const randomBackgroundPool=entries=>entries.filter(e=>!isFreshStart(e.id));
export function clearIneligibleFreshStart(s){
 if(!isFreshStart(s.background?.id)||freshStartEligible(s))return false;
 s.background=null;s.backgroundChoices={};s.kit=null;s.freshStartConsent=false;return true;
}
export function freshStartRequirements(s){
 if(!isFreshStart(s.background?.id))return [];
 const missing=[];
 if(!freshStartEligible(s))missing.push("Fresh Start requires birth outside Orenthis.");
 if(s.freshStartConsent!==true)missing.push("Authorize voluntary memory erasure.");
 return missing;
}
export function eligibleFreshStartFeat(doc,items=[]){
 const n=key(doc?.name);
 return doc?.type==="feat"&&String(doc.system?.source?.rules??"")!=="2024"&&FRESH_START_FEATS.some(name=>key(name)===n)&&!Array.from(items).some(i=>i.type==="feat"&&key(i.name)===n);
}
export function freshStartAdvancement(id,docs){
 const pool=Array.from(docs).filter(d=>d.uuid&&eligibleFreshStartFeat(d)).map((d,sort)=>({uuid:d.uuid,sort}));
 if(!pool.length)throw Error("No eligible Fresh Start feats found in the installed 2014 compendiums.");
 return {_id:id,type:"ItemChoice",title:"Unwritten Potential — Choose a Feat",level:0,configuration:{type:"feat",allowDrops:false,choices:{"0":{count:1,replacement:false}},pool,restriction:{}},value:{}};
}
export function auditFreshStart(actor,s){
 if(!isFreshStart(s.background?.id))return [];
 const issues=freshStartRequirements(s);
 if(actor.getFlag("the-system","voluntaryMemoryErasure")!==true)issues.push("Voluntary memory erasure authorization was not recorded.");
 const bg=actor.items.find(i=>i.type==="background"&&i.system?.identifier===FRESH_START);
 const rows=Object.values(bg?.toObject?.().system?.advancement??bg?.system?.advancement??{});
 const grants=rows.filter(a=>a.type==="ItemChoice").flatMap(a=>Object.entries(a.value?.added??{}).flatMap(([id,v])=>typeof v==="string"?[id]:v&&typeof v==="object"?Object.keys(v):[]));
 const feats=Array.from(actor.items).filter(i=>grants.includes(i.id));
 if(feats.length!==1||!eligibleFreshStartFeat(feats[0],Array.from(actor.items).filter(i=>i.id!==feats[0]?.id)))issues.push("Unwritten Potential requires exactly one distinct permitted feat.");
 return issues;
}
