// Keep display names and bestiary override keys separate from loot identity.
const words=value=>String(value??"").toLowerCase().replace(/[-_()]+/g," ").trim();
const familyText=value=>words(value).replace(/\b(?:arachnids?|spiders?)\b/g,"spider");

export function creatureMetadata(actor,base,type) {
 const records=[actor,base].filter(Boolean);
 const details=records.flatMap(a=>[a.system?.details?.type,a._source?.system?.details?.type]);
 const subtype=details.map(t=>typeof t==="string"?t.match(/\(([^)]+)\)/)?.[1]:
   t?.subtype||t?.custom||t?.value?.match?.(/\(([^)]+)\)/)?.[1]).find(Boolean);
 const identifier=records.map(a=>a.system?.identifier||a._source?.system?.identifier).find(Boolean);
 const spider=records.some(a=>a.flags?.["the-system"]?.raidBossId==="loomback"||
   a._stats?.compendiumSource?.endsWith?.(".v99wOosUJjUgcUNF"));
 let family=spider?"spider":"";
 if(!family&&!subtype&&["beast","monstrosity"].includes(type)){
  for(const a of records){
   const traits=Array.from(a.items??[],i=>words(i.system?.identifier)+" "+words(i.name)).join(" ");
   if(/\bweb sense\b/.test(traits)&&/\bweb walker\b/.test(traits)){family="spider";break;}
  }
 }
 return {...(subtype?{subtype}:{}),...(identifier?{identifier}:{}),...(family?{family}:{})};
}

export function lootIdentity(info){
 const type=words(info?.type);
 let key=familyText(info?.family||info?.subtype||info?.identifier||info?.name);
 if(type&&type!=="beast"&&type!=="monstrosity"){
  key=key.replace(/\b(?:spider|drider|ettercap|scorpion)\b/g,"");
 }
 return key;
}
