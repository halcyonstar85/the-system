// Match only reviewed names and explicit aliases. Never import 2024 mechanics as 2014.
const norm=s=>String(s??"").toLowerCase().replace(/[^a-z0-9]/g,"");
const tags=/\s*\((?:PHB|SRD|2014|2024|XGtE|TCoE|SCAG|MPMM|DMG|Legacy|EGtW|BPGotG|SCC|DSotDQ|SotDQ|FToD|VRGtR|Optional(?: Class Feature)?|Optional Feature|Tasha(?:'s|’s) Cauldron of Everything)\)\s*$/i;
export function sourceName(name){
 let value=String(name??"").trim(),prev;
 do{prev=value;value=value.replace(tags,"").trim();}while(value!==prev);
 return value;
}
export function featureKeys(name){
 const n=sourceName(name),values=[n,n.replace(/^(?:Fighting Style|Metamagic|Channel Divinity|Optional Class Feature|Optional Feature|Class Feature)\s*[:–—-]\s*/i,"")];
 // DDB can append a class or subclass name to an otherwise identical feature.
 const suffix=n.replace(/\s*\((?:Barbarian|Bard|Cleric|Druid|Fighter|Monk|Paladin|Ranger|Rogue|Sorcerer|Warlock|Wizard|Artificer)\)\s*$/i,"");
 values.push(suffix,suffix.replace(/^(?:Fighting Style|Metamagic|Channel Divinity)\s*[:–—-]\s*/i,""));
 const keys=new Set(values.map(norm).filter(Boolean));
 // Published Way of Mercy uses singular Hand; retain existing plural book keys.
 for(const [a,b] of [["handofhealing","handsofhealing"],["handofharm","handsofharm"]])if(keys.has(a)||keys.has(b)){keys.add(a);keys.add(b);}
 return [...keys];
}
export function subclassKey(cls,name){
 let n=norm(sourceName(name).replace(/^(?:the\s+)?(?:path of(?: the)? |college of(?: the)? |circle of(?: the)? |way of(?: the)? |oath of(?: the)? |school of(?: the)? )/i,"").replace(/^(?:the )/i,"").replace(/ (?:domain|patron|origin)$/i,"").trim());
 if(cls==="fighter"&&["banneret","purpledragonknight"].includes(n))return "purpledragonknight";
 if(cls==="wizard"&&["bladesinger","bladesinging"].includes(n))return "bladesinging";
 if(cls==="wizard"&&["chronurgy","chronurgymagic"].includes(n))return "chronurgymagic";
 if(cls==="wizard"&&["graviturgy","graviturgymagic"].includes(n))return "graviturgymagic";
 return n;
}
export function sourceRules(doc,pack,allowUntagged=false){
 const source=doc?.system?.source??{},rules=String(source.rules??doc?.["system.source.rules"]??"").trim(),name=String(doc?.name??"");
 if(rules==="2024"||/\b2024\b/.test(name))return "2024 rules";
 if(rules==="2014")return null;
 if(rules)return "unsupported rules tag: "+rules;
 if(allowUntagged||/^dnd5e\.(classes|subclasses|classfeatures|feats|races|spells)$/.test(pack??doc?.pack??""))return null;
 return "no 2014 rules tag";
}
export function matchingSubclass(doc,cls,name){
 return doc?.type==="subclass"&&norm(doc.system?.classIdentifier??doc["system.classIdentifier"])===cls&&subclassKey(cls,doc.name)===subclassKey(cls,name);
}
export function matchingFeature(doc,name){
 if(doc?.type!=="feat"&&!isAstralArmsWeapon(doc))return false;
 if(norm(name)==="lucky"&&doc.system?.type?.value&&doc.system.type.value!=="feat")return false;
 return featureKeys(doc.name).includes(norm(name));
}
export function explainMissing(candidates,errors=[]){
 if(!candidates.length)return errors.length?"Not found in readable indexes; some packs could not be read":"Not found in installed Item compendium indexes";
 return candidates.map(c=>c.name+" ["+c.pack+"] — "+c.reason).join("; ");
}

export const HIGH_SORCERY="Initiate of High Sorcery";
export const HIGH_SORCERY_VARIANTS=["Nuitari","Lunitari","Solinari"].map(x=>HIGH_SORCERY+" ("+x+")");
export function isHighSorcery(name){return [HIGH_SORCERY,...HIGH_SORCERY_VARIANTS].some(x=>norm(x)===norm(sourceName(name)));}
export function reviewedBookRequests(books){
 return books.flatMap(b=>b.name===HIGH_SORCERY?[b,...HIGH_SORCERY_VARIANTS.map(name=>({...b,name}))]:[b]);
}
export function includeBookRequest(b,features){
 if(!isHighSorcery(b.name))return true;
 const variants=HIGH_SORCERY_VARIANTS.some(n=>features.has(norm(n)));
 return variants?b.name!==HIGH_SORCERY:b.name===HIGH_SORCERY;
}
export function conflictingHighSorcery(name,books,items=[]){
 if(!isHighSorcery(name))return false;
 return books.some(b=>isHighSorcery(b.name))||items.some(i=>i.type==="feat"&&isHighSorcery(i.name)&&norm(sourceName(i.name))!==norm(name));
}

export function isAstralArmsWeapon(doc){return doc?.type==="weapon"&&norm(sourceName(doc.name))==="armsoftheastralself";}
